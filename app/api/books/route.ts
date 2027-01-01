import { NextResponse } from 'next/server';
import {
  notion,
  BOOK_DB_ID,
  LOG_DB_ID,
  INSIGHT_DB_ID,
  USER_DB_ID,
  queryAllNotionDatabase,
  queryBooksByClassFilter,
  queryNotionByRelatedBookIds,
} from '../../../lib/notion';
import { getSessionFromRequest, isTeacherOfClass, canManageBookPage } from '../../../lib/session';

export const dynamic = 'force-dynamic';

// 1. 도서 목록 조회 (GET) - 진도율, 최근 쪽수, 좋아요 집계 롤업 포함
export async function GET(request: Request) {
  try {
    if (!BOOK_DB_ID) {
      return NextResponse.json({ ok: false, error: 'NOTION_BOOK_DB_ID가 설정되지 않았습니다.' }, { status: 400 });
    }

    const session = getSessionFromRequest();
    const { searchParams } = new URL(request.url);
    const targetClassId = searchParams.get('classId');

    // 1. 서버 세션 기반 조회 범위 확정 (타 학급 차단 + 불필요한 전체 조회 방지)
    let scopedClassId = '';
    if (!session) {
      scopedClassId = '';
    } else if (session.role === 'student') {
      if (!session.classId) {
        return NextResponse.json({ ok: true, books: [] });
      }
      scopedClassId = session.classId;
    } else if (session.role === 'teacher') {
      if (targetClassId && targetClassId !== 'all' && targetClassId !== 'teachers') {
        const allowed = await isTeacherOfClass(session.id, targetClassId);
        if (!allowed) {
          return NextResponse.json({ ok: false, error: '담당 학급의 서재만 열람할 수 있습니다.' }, { status: 403 });
        }
        scopedClassId = targetClassId;
      }
    }

    // 2. 범위 내 도서 조회 (학급별 필터 + 전체 페이지네이션)
    let scopedBookResults: any[] = [];
    if (scopedClassId) {
      scopedBookResults = await queryBooksByClassFilter(scopedClassId);
    } else {
      // 교사 모임 / 비로그인 공개 도서: 사용자 DB 전체 페이지네이션으로 학생 계정 집합 확보
      const studentUserIds = new Set<string>();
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
          console.warn('사용자 DB 학생 목록 조회 건너뜀:', err);
        }
      }

      const allBookResults = await queryAllNotionDatabase({
        database_id: BOOK_DB_ID,
        sorts: [{ timestamp: 'created_time', direction: 'descending' }],
      });

      scopedBookResults = allBookResults.filter((page: any) => {
        const props = page.properties || {};
        const userRel = props['사용자']?.relation || props['[북튜닝] 사용자 DB']?.relation || [];
        const bUserId = userRel[0]?.id || '';
        const bNick = props['기록자']?.rich_text?.[0]?.plain_text || '';
        const isStudent = (bUserId && studentUserIds.has(bUserId)) || (bNick && /\(\d{4,6}\)/.test(bNick));
        return !isStudent;
      });
    }

    if (scopedBookResults.length === 0) {
      return NextResponse.json({ ok: true, books: [] });
    }

    const scopedBookIds = scopedBookResults.map((page: any) => page.id).filter(Boolean);

    // 3. 범위 도서 ID 기준 독서일지·문장수집 전체 페이지네이션 병렬 롤업 (100건 제한 해제)
    const maxLogPageByBookId: { [bookId: string]: number } = {};
    const maxInsightPageByBookId: { [bookId: string]: number } = {};

    const [logResults, insightResults] = await Promise.all([
      LOG_DB_ID
        ? queryNotionByRelatedBookIds(LOG_DB_ID, scopedBookIds, [
            { timestamp: 'created_time', direction: 'descending' },
          ]).catch((err) => {
            console.warn('독서일지 롤업 계산 건너뜀:', err);
            return [];
          })
        : Promise.resolve([]),
      INSIGHT_DB_ID
        ? queryNotionByRelatedBookIds(INSIGHT_DB_ID, scopedBookIds, [
            { timestamp: 'created_time', direction: 'descending' },
          ]).catch((err) => {
            console.warn('문장수집 롤업 계산 건너뜀:', err);
            return [];
          })
        : Promise.resolve([]),
    ]);

    logResults.forEach((page: any) => {
      const props = page.properties;
      const relatedBook = props['관련 책']?.relation?.[0]?.id;
      const readPages = props['이번에 읽은 페이지(숫자)']?.number || 0;
      if (relatedBook && readPages > (maxLogPageByBookId[relatedBook] || 0)) {
        maxLogPageByBookId[relatedBook] = readPages;
      }
    });

    insightResults.forEach((page: any) => {
      const props = page.properties;
      const relatedBook = props['관련 책']?.relation?.[0]?.id;
      const pageStr = props['페이지']?.rich_text?.[0]?.plain_text || '';
      const match = pageStr.match(/\d+/g);
      if (relatedBook && match && match.length > 0) {
        const pNum = Math.max(...match.map(Number));
        if (!maxInsightPageByBookId[relatedBook] || pNum > maxInsightPageByBookId[relatedBook]) {
          maxInsightPageByBookId[relatedBook] = pNum;
        }
      }
    });

    const filteredBooks = scopedBookResults.map((page: any) => {
      const props = page.properties;
      const totalPages = props['*전체 페이지수']?.number || 0;
      const readingLogPages = maxLogPageByBookId[page.id] || 0;
      const insightPage = maxInsightPageByBookId[page.id] || 0;

      // 진도기록 최대 쪽수와 문장수집 최대 쪽수 중 더 큰 값을 기준으로 진도율 산출
      const readPages = Math.max(readingLogPages, insightPage);
      const progressPercent = totalPages > 0 ? Math.min(100, Math.round((readPages / totalPages) * 100)) : 0;

      const rawLikesStr = props['공감한 사람']?.rich_text?.[0]?.plain_text || '';
      const likedUsers = rawLikesStr
        ? rawLikesStr.split(',').map((s: string) => s.trim()).filter(Boolean)
        : [];
      const likesCount = props['공감수']?.number ?? likedUsers.length;

      // 사용자 relation 유연 조회 (사용자 또는 [북튜닝] 사용자 DB)
      const userRel = props['사용자']?.relation || props['[북튜닝] 사용자 DB']?.relation || [];
      const classRel = props['소속학급']?.relation || props['학급']?.relation || [];
      const bookClassId = classRel[0]?.id || '';

      return {
        bookId: page.id,
        notionPageId: page.id,
        title: props['*책 제목']?.title?.[0]?.plain_text || props['책 제목']?.title?.[0]?.plain_text || '제목 없음',
        author: props['저자']?.rich_text?.[0]?.plain_text || '미상',
        publisher: props['출판사']?.rich_text?.[0]?.plain_text || '',
        totalPages,
        description: props['책소개']?.rich_text?.[0]?.plain_text || '',
        nickname: props['기록자']?.rich_text?.[0]?.plain_text || '익명',
        userId: userRel[0]?.id || '',
        classId: bookClassId,
        coverUrl: page.cover?.external?.url || props['표지']?.files?.[0]?.external?.url || '',
        likes: likesCount,
        likedUsers,
        checkbox: props['체크박스']?.checkbox || progressPercent >= 100,
        readPages,
        progressPercent,
        createdAt: page.created_time,
        updatedAt: page.last_edited_time,
      };
    });

    return NextResponse.json({ ok: true, books: filteredBooks });
  } catch (error: any) {
    console.error('도서 목록 로딩 실패:', error);
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }
}

// 2. 도서 등록 (POST)
export async function POST(request: Request) {
  const session = getSessionFromRequest();
  if (!session) {
    return NextResponse.json({ ok: false, error: '로그인이 필요합니다.' }, { status: 401 });
  }

  try {
    const book = await request.json();

    if (!book.title) {
      return NextResponse.json({ ok: false, error: '도서명을 입력해 주세요.' }, { status: 400 });
    }

    // 학급 귀속 검증 (학생은 본인 학급 고정, 교사는 담당 학급만 허용)
    let resolvedClassId = '';
    if (session.role === 'student') {
      resolvedClassId = session.classId || '';
    } else if (session.role === 'teacher' && book.classId) {
      const allowed = await isTeacherOfClass(session.id, book.classId);
      if (!allowed) {
        return NextResponse.json({ ok: false, error: '담당 학급에만 도서를 등록할 수 있습니다.' }, { status: 403 });
      }
      resolvedClassId = book.classId;
    }

    const payload: any = {
      parent: { database_id: BOOK_DB_ID },
      properties: {
        '*책 제목': { title: [{ text: { content: book.title.substring(0, 200) } }] },
        '저자': { rich_text: [{ text: { content: (book.author || '미상').substring(0, 200) } }] },
        '출판사': { rich_text: [{ text: { content: (book.publisher || '미상').substring(0, 200) } }] },
        '*전체 페이지수': { number: Number(book.totalPages) || 0 },
        '책소개': { rich_text: [{ text: { content: (book.description || '책 소개가 없습니다.').substring(0, 1999) } }] },
        '공감수': { number: 0 },
        '체크박스': { checkbox: false },
      },
    };

    if (session.nickname) {
      payload.properties['기록자'] = { rich_text: [{ text: { content: session.nickname } }] };
    }

    if (session.id) {
      payload.properties['[북튜닝] 사용자 DB'] = { relation: [{ id: session.id }] };
    }

    if (resolvedClassId) {
      payload.properties['소속학급'] = { relation: [{ id: resolvedClassId }] };
    }

    if (book.coverUrl && String(book.coverUrl).startsWith('http')) {
      payload.properties['표지'] = { files: [{ name: 'cover.jpg', type: 'external', external: { url: book.coverUrl } }] };
      payload.cover = { type: 'external', external: { url: book.coverUrl } };
    }

    let response;
    try {
      response = await notion.pages.create(payload);
    } catch (createErr: any) {
      // '소속학급' 프로퍼티가 아직 없을 경우 제외 후 재시도
      if (payload.properties['소속학급']) {
        delete payload.properties['소속학급'];
        try {
          response = await notion.pages.create(payload);
        } catch {}
      }

      if (!response) {
        // '[북튜닝] 사용자 DB'가 아니라 '사용자'일 경우 재시도
        if (payload.properties['[북튜닝] 사용자 DB']) {
          delete payload.properties['[북튜닝] 사용자 DB'];
          payload.properties['사용자'] = { relation: [{ id: book.userId }] };
          try {
            response = await notion.pages.create(payload);
          } catch (e) {
            delete payload.properties['사용자'];
            response = await notion.pages.create(payload);
          }
        } else {
          throw createErr;
        }
      }
    }

    return NextResponse.json({ ok: true, bookId: response.id, notionPageId: response.id });
  } catch (error: any) {
    console.error('도서 등록 실패:', error);
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }
}

// 3. 도서 수정 (PUT)
export async function PUT(request: Request) {
  const session = getSessionFromRequest();
  if (!session) {
    return NextResponse.json({ ok: false, error: '로그인이 필요합니다.' }, { status: 401 });
  }

  try {
    const { bookId, title, author, publisher, totalPages, description, coverUrl, checkbox } = await request.json();

    if (!bookId) {
      return NextResponse.json({ ok: false, error: '수정할 도서 ID가 필요합니다.' }, { status: 400 });
    }

    // 소유자 또는 해당 학급 담당 교사 권한 검증
    let existingPage: any;
    try {
      existingPage = await notion.pages.retrieve({ page_id: bookId });
    } catch {
      return NextResponse.json({ ok: false, error: '대상 도서를 찾을 수 없습니다.' }, { status: 404 });
    }
    const allowed = await canManageBookPage(existingPage.properties, session);
    if (!allowed) {
      return NextResponse.json({ ok: false, error: '본인이 등록한 도서 또는 담당 학급 교사만 수정할 수 있습니다.' }, { status: 403 });
    }

    const properties: any = {};
    if (title !== undefined) properties['*책 제목'] = { title: [{ text: { content: title.substring(0, 200) } }] };
    if (author !== undefined) properties['저자'] = { rich_text: [{ text: { content: author.substring(0, 200) } }] };
    if (publisher !== undefined) properties['출판사'] = { rich_text: [{ text: { content: publisher.substring(0, 200) } }] };
    if (totalPages !== undefined) properties['*전체 페이지수'] = { number: Number(totalPages) || 0 };
    if (description !== undefined) properties['책소개'] = { rich_text: [{ text: { content: description.substring(0, 1999) } }] };
    if (checkbox !== undefined) properties['체크박스'] = { checkbox: Boolean(checkbox) };

    const updatePayload: any = {
      page_id: bookId,
      properties,
    };

    if (coverUrl && String(coverUrl).startsWith('http')) {
      properties['표지'] = { files: [{ name: 'cover.jpg', type: 'external', external: { url: coverUrl } }] };
      updatePayload.cover = { type: 'external', external: { url: coverUrl } };
    }

    await notion.pages.update(updatePayload);

    return NextResponse.json({ ok: true, message: '도서 정보가 성공적으로 수정되었습니다.' });
  } catch (error: any) {
    console.error('도서 수정 실패:', error);
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }
}

// 4. 도서 삭제 (DELETE)
export async function DELETE(request: Request) {
  const session = getSessionFromRequest();
  if (!session) {
    return NextResponse.json({ ok: false, error: '로그인이 필요합니다.' }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const bookId = searchParams.get('bookId');

    if (!bookId) {
      return NextResponse.json({ ok: false, error: '삭제할 도서 ID가 필요합니다.' }, { status: 400 });
    }

    // 소유자 또는 해당 학급 담당 교사 권한 검증
    let existingPage: any;
    try {
      existingPage = await notion.pages.retrieve({ page_id: bookId });
    } catch {
      return NextResponse.json({ ok: false, error: '대상 도서를 찾을 수 없습니다.' }, { status: 404 });
    }
    const allowed = await canManageBookPage(existingPage.properties, session);
    if (!allowed) {
      return NextResponse.json({ ok: false, error: '본인이 등록한 도서 또는 담당 학급 교사만 삭제할 수 있습니다.' }, { status: 403 });
    }

    // 1) 연관된 독서일지와 문장수집 함께 노션에서 아카이브 (100건 이상 전체 페이지네이션)
    if (LOG_DB_ID) {
      try {
        const relatedLogs = await queryAllNotionDatabase({
          database_id: LOG_DB_ID,
          filter: { property: '관련 책', relation: { contains: bookId } },
        });
        for (const log of relatedLogs) {
          await notion.pages.update({ page_id: log.id, archived: true });
        }
      } catch (e) {
        console.warn('연관 독서일지 아카이브 오류:', e);
      }
    }

    if (INSIGHT_DB_ID) {
      try {
        const relatedInsights = await queryAllNotionDatabase({
          database_id: INSIGHT_DB_ID,
          filter: { property: '관련 책', relation: { contains: bookId } },
        });
        for (const ins of relatedInsights) {
          await notion.pages.update({ page_id: ins.id, archived: true });
        }
      } catch (e) {
        console.warn('연관 문장수집 아카이브 오류:', e);
      }
    }

    // 2) 노션 도서 페이지 아카이브 처리 (노션 휴지통으로 이동되어 뷰에서 완전 삭제)
    await notion.pages.update({
      page_id: bookId,
      archived: true,
    });

    return NextResponse.json({ ok: true, message: '도서와 연관 기록이 노션에서 안전하게 삭제(아카이브)되었습니다.' });
  } catch (error: any) {
    console.error('도서 삭제 실패:', error);
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }
}
