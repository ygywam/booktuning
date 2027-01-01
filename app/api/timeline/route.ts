import { NextResponse } from 'next/server';
import {
  notion,
  LOG_DB_ID,
  INSIGHT_DB_ID,
  BOOK_DB_ID,
  USER_DB_ID,
  queryAllNotionDatabase,
  queryBooksByClassFilter,
  queryNotionByRelatedBookIds,
  listAllNotionBlocks,
} from '../../../lib/notion';
import { getSessionFromRequest, isTeacherOfClass, canReadBookPage, isOwnerOfPage } from '../../../lib/session';
import {
  resolveRecordVisibility,
  canViewRecordByVisibility,
  parseReportVisibilityMarker,
} from '../../../lib/visibility';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const session = getSessionFromRequest();
    const { searchParams } = new URL(request.url);
    const bookId = searchParams.get('bookId');
    const classId = searchParams.get('classId');
    const isGlobal = !bookId || bookId === 'all';

    let targetBookClassId = '';
    let isTargetBookOwner = false;

    // 개별 도서 타임라인 조회 시 서버 열람 권한 검증
    if (!isGlobal && bookId) {
      let bookPage: any;
      try {
        bookPage = await notion.pages.retrieve({ page_id: bookId });
      } catch {
        return NextResponse.json({ ok: false, error: '대상 도서를 찾을 수 없습니다.' }, { status: 404 });
      }
      const allowed = await canReadBookPage(bookPage.properties, session);
      if (!allowed) {
        return NextResponse.json(
          { ok: false, error: session ? '이 도서의 기록을 열람할 권한이 없습니다.' : '로그인이 필요합니다.' },
          { status: session ? 403 : 401 }
        );
      }
      const bClassRel = bookPage.properties?.['소속학급']?.relation || bookPage.properties?.['학급']?.relation || [];
      targetBookClassId = bClassRel[0]?.id || '';
      isTargetBookOwner = session ? isOwnerOfPage(bookPage.properties, session) : false;
    }

    // 교사가 특정 학급 피드를 요청한 경우 담당 학급 여부 사전 검증
    if (isGlobal && session?.role === 'teacher' && classId && classId !== 'all' && classId !== 'teachers') {
      const allowed = await isTeacherOfClass(session.id, classId);
      if (!allowed) {
        return NextResponse.json({ ok: false, error: '담당 학급의 피드만 열람할 수 있습니다.' }, { status: 403 });
      }
    }

    // 0. 전체 피드(글로벌 타임라인)인 경우, 학급/역할 범위 확정 후 해당 범위 도서 ID만 선별
    const bookClassMap = new Map<string, string>(); // bookPageId -> classId
    const bookIsStudentMap = new Map<string, boolean>(); // bookPageId -> isStudentBook
    const studentUserIds = new Set<string>();
    let scopedClassId = '';
    let scopedBookIds: string[] = [];

    if (isGlobal) {
      if (session?.role === 'student') {
        if (!session.classId) {
          return NextResponse.json({ ok: true, timeline: [], readingLogs: [], pageLogs: [], aiReport: '', myReport: '' });
        }
        scopedClassId = session.classId;
      } else if (session?.role === 'teacher' && classId && classId !== 'all' && classId !== 'teachers') {
        scopedClassId = classId;
      }

      if (scopedClassId) {
        // 특정 학급 범위: 소속학급 필터 + 전체 페이지네이션으로 해당 학급 도서만 확보
        if (BOOK_DB_ID) {
          try {
            const scopedBooks = await queryBooksByClassFilter(scopedClassId);
            scopedBooks.forEach((page: any) => {
              const props = page.properties || {};
              const bookClassRel = props['소속학급']?.relation || props['학급']?.relation || [];
              const bClassId = bookClassRel[0]?.id || scopedClassId;
              const bookNickname = (props['기록자']?.rich_text || []).map((t: any) => t.plain_text).join('');
              const isStudent = Boolean(bookNickname && /\(\d{4,6}\)/.test(bookNickname));
              bookClassMap.set(page.id, bClassId);
              bookIsStudentMap.set(page.id, isStudent);
              scopedBookIds.push(page.id);
            });
          } catch (err) {
            console.warn('타임라인 학급 도서 조회 건너뜀:', err);
          }
        }
      } else {
        // 교사 모임 / 비로그인 공개 피드: 사용자 DB + 도서 DB 전체 페이지네이션 후 교사 도서만 선별
        if (USER_DB_ID) {
          try {
            const userResults = await queryAllNotionDatabase({
              database_id: USER_DB_ID,
            });
            userResults.forEach((page: any) => {
              const props = page.properties;
              const roleName = props['역할']?.select?.name || props['역할']?.status?.name || props['역할']?.rich_text?.[0]?.plain_text || '';
              const studentNum = props['학번']?.rich_text?.[0]?.plain_text || '';
              if (roleName.toLowerCase() === 'student' || roleName === '학생' || studentNum.trim() !== '') {
                studentUserIds.add(page.id);
              }
            });
          } catch (err) {
            console.warn('타임라인 사용자 DB 학생 목록 조회 건너뜀:', err);
          }
        }

        if (BOOK_DB_ID) {
          try {
            const bookResults = await queryAllNotionDatabase({
              database_id: BOOK_DB_ID,
            });
            bookResults.forEach((page: any) => {
              const props = page.properties;
              const bookClassRel = props['소속학급']?.relation || props['학급']?.relation || [];
              const bookUserRel = props['사용자']?.relation || props['[북튜닝] 사용자 DB']?.relation || [];
              const bookNickname = (props['기록자']?.rich_text || []).map((t: any) => t.plain_text).join('');
              const bUserId = bookUserRel[0]?.id || '';
              const bClassId = bookClassRel[0]?.id || '';

              const isStudent = (bUserId && studentUserIds.has(bUserId)) || (bookNickname && /\(\d{4,6}\)/.test(bookNickname));
              bookClassMap.set(page.id, bClassId);
              bookIsStudentMap.set(page.id, !!isStudent);
              if (!isStudent) {
                scopedBookIds.push(page.id);
              }
            });
          } catch (err) {
            console.warn('타임라인 도서 DB 조회 건너뜀:', err);
          }
        }
      }

      // 범위 내 도서가 0권이면 일지/문장 조회 없이 즉시 빈 결과 반환
      if (scopedBookIds.length === 0) {
        return NextResponse.json({ ok: true, timeline: [], readingLogs: [], pageLogs: [], aiReport: '', myReport: '' });
      }
    }

    let readingLogs: any[] = [];
    let pageLogs: any[] = [];

    // 1. 독서일지 & 문장수집 병렬 조회 (범위 청크 필터 + 전체 페이지네이션, 100건 제한 완전 해제)
    const [rawLogResults, rawInsightResults] = await Promise.all([
      LOG_DB_ID
        ? (isGlobal
            ? queryNotionByRelatedBookIds(LOG_DB_ID, scopedBookIds, [{ property: '읽은 날짜', direction: 'descending' }])
            : queryAllNotionDatabase({
                database_id: LOG_DB_ID,
                filter: { property: '관련 책', relation: { contains: bookId! } },
                sorts: [{ property: '읽은 날짜', direction: 'descending' }],
              })
          ).catch((e) => {
            console.warn('독서일지 타임라인 조회 오류:', e);
            return [];
          })
        : Promise.resolve([]),
      INSIGHT_DB_ID
        ? (isGlobal
            ? queryNotionByRelatedBookIds(INSIGHT_DB_ID, scopedBookIds, [{ timestamp: 'created_time', direction: 'descending' }])
            : queryAllNotionDatabase({
                database_id: INSIGHT_DB_ID,
                filter: { property: '관련 책', relation: { contains: bookId! } },
                sorts: [{ timestamp: 'created_time', direction: 'descending' }],
              })
          ).catch((e) => {
            console.warn('문장수집 타임라인 조회 오류:', e);
            return [];
          })
        : Promise.resolve([]),
    ]);

    rawLogResults.forEach((page: any) => {
      const props = page.properties;
      const userRel = props['사용자']?.relation || props['[북튜닝] 사용자 DB']?.relation || [];
      const relBook = props['관련 책']?.relation || [];
      const relBookId = relBook[0]?.id || '';
      const logClassRel = props['소속학급']?.relation || [];
      const bookExists = isGlobal ? bookClassMap.has(relBookId) : true;
      const resolvedClassId = isGlobal
        ? (bookExists ? (bookClassMap.get(relBookId) || '') : '')
        : (targetBookClassId || logClassRel[0]?.id || '');
      const logNickname = (props['기록자']?.rich_text || []).map((t: any) => t.plain_text).join('');
      const isStudent = (userRel[0]?.id && studentUserIds.has(userRel[0]?.id)) ||
        (logNickname && /\(\d{4,6}\)/.test(logNickname)) ||
        bookIsStudentMap.get(relBookId) || false;

      const rawVisibility = props['공개범위']?.select?.name || '';
      const isClassScopedRecord = Boolean(resolvedClassId) || isStudent;
      const visibility = resolveRecordVisibility(rawVisibility, isClassScopedRecord);
      const isOwner = session ? isOwnerOfPage(props, session) : false;
      const isManagingTeacher = session?.role === 'teacher' && Boolean(resolvedClassId);
      const isSameClassPeer =
        session?.role === 'student' && Boolean(resolvedClassId && session.classId === resolvedClassId);
      const isTeacherLoungeViewer = !isClassScopedRecord && (!session || session.role === 'teacher');

      if (
        !canViewRecordByVisibility({
          visibility,
          isOwner,
          isManagingTeacher,
          isSameClassPeer,
          isTeacherLoungeViewer,
        })
      ) {
        return;
      }

      const logRawLikes = props['공감한 사람']?.rich_text?.[0]?.plain_text || '';
      const logLikedUsers = logRawLikes
        ? logRawLikes.split(',').map((s: string) => s.trim()).filter(Boolean)
        : [];
      const logLikesCount = props['공감수']?.number ?? logLikedUsers.length;
      const teacherFeedback = (props['교사피드백']?.rich_text || []).map((t: any) => t.plain_text).join('');
      const readingQuestion = (props['독서질문']?.rich_text || []).map((t: any) => t.plain_text).join('');
      const studentReply = (props['학생답변']?.rich_text || []).map((t: any) => t.plain_text).join('');

      readingLogs.push({
        logId: page.id,
        bookNotionPageId: (!isGlobal && bookId) ? bookId : relBookId,
        bookExists,
        classId: resolvedClassId,
        isStudent: !!isStudent,
        visibility,
        teacherFeedback,
        readingQuestion,
        studentReply,
        likes: logLikesCount,
        likedUsers: logLikedUsers,
        readDate: (props['읽은 날짜']?.title || []).map((t: any) => t.plain_text).join(''),
        readPages: props['이번에 읽은 페이지(숫자)']?.number || 0,
        note: (props['독서 감상록']?.rich_text || []).map((t: any) => t.plain_text).join(''),
        nickname: logNickname,
        userId: userRel[0]?.id || '',
        createdAt: page.created_time,
      });
    });

    rawInsightResults.forEach((page: any) => {
      const props = page.properties;
      const readDate = props['읽은날짜']?.date?.start || page.created_time.split('T')[0];
      const userRel = props['사용자']?.relation || props['[북튜닝] 사용자 DB']?.relation || [];
      const relBook = props['관련 책']?.relation || [];
      const relBookId = relBook[0]?.id || '';
      const logClassRel = props['소속학급']?.relation || [];
      const bookExists = isGlobal ? bookClassMap.has(relBookId) : true;
      const resolvedClassId = isGlobal
        ? (bookExists ? (bookClassMap.get(relBookId) || '') : '')
        : (targetBookClassId || logClassRel[0]?.id || '');
      const logNickname = (props['기록자']?.rich_text || []).map((t: any) => t.plain_text).join('');
      const isStudent = (userRel[0]?.id && studentUserIds.has(userRel[0]?.id)) ||
        (logNickname && /\(\d{4,6}\)/.test(logNickname)) ||
        bookIsStudentMap.get(relBookId) || false;

      const rawVisibility = props['공개범위']?.select?.name || '';
      const isClassScopedRecord = Boolean(resolvedClassId) || isStudent;
      const visibility = resolveRecordVisibility(rawVisibility, isClassScopedRecord);
      const isOwner = session ? isOwnerOfPage(props, session) : false;
      const isManagingTeacher = session?.role === 'teacher' && Boolean(resolvedClassId);
      const isSameClassPeer =
        session?.role === 'student' && Boolean(resolvedClassId && session.classId === resolvedClassId);
      const isTeacherLoungeViewer = !isClassScopedRecord && (!session || session.role === 'teacher');

      if (
        !canViewRecordByVisibility({
          visibility,
          isOwner,
          isManagingTeacher,
          isSameClassPeer,
          isTeacherLoungeViewer,
        })
      ) {
        return;
      }

      const fileProp = props['사진']?.files?.[0];
      const imageUrl = fileProp?.file?.url || fileProp?.external?.url || '';

      const insightRawLikes = props['공감한 사람']?.rich_text?.[0]?.plain_text || '';
      const insightLikedUsers = insightRawLikes
        ? insightRawLikes.split(',').map((s: string) => s.trim()).filter(Boolean)
        : [];
      const insightLikesCount = props['공감수']?.number ?? insightLikedUsers.length;
      const teacherFeedback = (props['교사피드백']?.rich_text || []).map((t: any) => t.plain_text).join('');
      const readingQuestion = (props['독서질문']?.rich_text || []).map((t: any) => t.plain_text).join('');
      const studentReply = (props['학생답변']?.rich_text || []).map((t: any) => t.plain_text).join('');

      pageLogs.push({
        pageLogId: page.id,
        bookNotionPageId: (!isGlobal && bookId) ? bookId : relBookId,
        bookExists,
        classId: resolvedClassId,
        isStudent: !!isStudent,
        visibility,
        teacherFeedback,
        readingQuestion,
        studentReply,
        likes: insightLikesCount,
        likedUsers: insightLikedUsers,
        page: (props['페이지']?.rich_text || []).map((t: any) => t.plain_text).join(''),
        notes: (props['내용']?.title || []).map((t: any) => t.plain_text).join(''),
        nickname: logNickname,
        userId: userRel[0]?.id || '',
        readDate,
        imageUrl,
        createdAt: page.created_time,
      });
    });

    // 2-1. 글로벌 피드인 경우 서버 세션 기준 학급 및 역할 격리 정책 적용
    if (isGlobal) {
      readingLogs = readingLogs.filter((l) => l.bookExists);
      pageLogs = pageLogs.filter((p) => p.bookExists);

      if (!session) {
        // 비로그인(둘러보기): 교사 모임 공개 기록만 허용
        readingLogs = readingLogs.filter((l) => !l.isStudent);
        pageLogs = pageLogs.filter((p) => !p.isStudent);
      } else if (session.role === 'student') {
        // 학생: 요청 파라미터 무시, 서버 세션 소속 학급 기록만 허용
        if (!session.classId) {
          readingLogs = [];
          pageLogs = [];
        } else {
          readingLogs = readingLogs.filter((l) => l.classId === session.classId);
          pageLogs = pageLogs.filter((p) => p.classId === session.classId);
        }
      } else if (session.role === 'teacher') {
        if (classId && classId !== 'all' && classId !== 'teachers') {
          readingLogs = readingLogs.filter((l) => l.classId === classId);
          pageLogs = pageLogs.filter((p) => p.classId === classId);
        } else {
          readingLogs = readingLogs.filter((l) => !l.isStudent);
          pageLogs = pageLogs.filter((p) => !p.isStudent);
        }
      }
    }

    // 3. 도서 페이지 본문 블록 파싱 (나의 감상문 추출 + 공개 범위 적용 - 개별 도서 조회 시에만 실행)
    let aiReport = '';
    let myReport = '';
    let myReportVisibility = resolveRecordVisibility(null, Boolean(targetBookClassId));
    let myReportRestricted = false;

    if (bookId && !isGlobal) {
      try {
        const blocks = await listAllNotionBlocks(bookId);
        let currentSection: 'ai' | 'my' | null = null;
        const aiLines: string[] = [];
        let latestMyHeading = '';
        let latestMyLines: string[] = [];
        let currentMyLines: string[] = [];

        blocks.forEach((block: any) => {
          const type = block.type;
          const textContent = (block[type]?.rich_text || [])
            .map((t: any) => t.plain_text)
            .join('');

          if (textContent.includes('AI 감상문')) {
            currentSection = 'ai';
            return;
          }
          if (textContent.includes('나의 독서 감상문') || textContent.includes('나의 감상문')) {
            currentSection = 'my';
            latestMyHeading = textContent;
            currentMyLines = [];
            latestMyLines = currentMyLines;
            return;
          }

          if (currentSection === 'ai') {
            if (type.startsWith('heading_')) {
              currentSection = null;
            } else if (textContent) {
              aiLines.push(textContent);
            }
          } else if (currentSection === 'my') {
            if (type.startsWith('heading_')) {
              currentSection = null;
            } else if (textContent) {
              currentMyLines.push(textContent);
            }
          }
        });

        aiReport = aiLines.join('\n\n');
        const rawMyReport = latestMyLines.join('\n\n');
        myReportVisibility = parseReportVisibilityMarker(latestMyHeading, Boolean(targetBookClassId));

        if (rawMyReport) {
          const canViewReport = canViewRecordByVisibility({
            visibility: myReportVisibility,
            isOwner: isTargetBookOwner,
            isManagingTeacher: session?.role === 'teacher' && Boolean(targetBookClassId),
            isSameClassPeer:
              session?.role === 'student' && Boolean(targetBookClassId && session.classId === targetBookClassId),
            isTeacherLoungeViewer: !targetBookClassId && (!session || session.role === 'teacher'),
          });
          if (canViewReport) {
            myReport = rawMyReport;
          } else {
            myReport = '';
            myReportRestricted = true;
          }
        }
      } catch (e) {
        console.warn('도서 본문 블록 조회 건너뜀:', e);
      }
    }

    // 4. 통합 타임라인 리스트 생성 (최신순 정렬)
    const timeline = [
      ...readingLogs.map((l) => ({
        type: 'log',
        id: l.logId,
        date: l.readDate || l.createdAt?.split('T')[0] || '',
        page: l.readPages,
        content: l.note,
        nickname: l.nickname,
        userId: l.userId,
        classId: l.classId,
        visibility: l.visibility,
        teacherFeedback: l.teacherFeedback || '',
        readingQuestion: l.readingQuestion || '',
        studentReply: l.studentReply || '',
        likes: l.likes || 0,
        likedUsers: l.likedUsers || [],
        createdAt: l.createdAt || '',
      })),
      ...pageLogs.map((p) => ({
        type: 'insight',
        id: p.pageLogId,
        date: p.readDate || p.createdAt?.split('T')[0] || '',
        page: p.page,
        content: p.notes,
        imageUrl: p.imageUrl,
        nickname: p.nickname,
        userId: p.userId,
        classId: p.classId,
        visibility: p.visibility,
        teacherFeedback: p.teacherFeedback || '',
        readingQuestion: p.readingQuestion || '',
        studentReply: p.studentReply || '',
        likes: p.likes || 0,
        likedUsers: p.likedUsers || [],
        createdAt: p.createdAt || '',
      })),
    ].sort((a, b) => {
      const dateA = a.date || '0000-00-00';
      const dateB = b.date || '0000-00-00';
      const dateCmp = dateB.localeCompare(dateA);
      if (dateCmp !== 0) return dateCmp;
      return (b.createdAt || '').localeCompare(a.createdAt || '');
    });

    return NextResponse.json({
      ok: true,
      timeline,
      readingLogs,
      pageLogs,
      aiReport,
      myReport,
      myReportVisibility,
      myReportRestricted,
    });
  } catch (error: any) {
    console.error('타임라인 로딩 오류:', error);
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }
}
