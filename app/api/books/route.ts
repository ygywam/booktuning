import { NextResponse } from 'next/server';
import { notion, BOOK_DB_ID, LOG_DB_ID, INSIGHT_DB_ID, USER_DB_ID, queryAllNotionDatabase } from '../../../lib/notion';

export const dynamic = 'force-dynamic';

// 1. 도서 목록 조회 (GET) - 진도율, 최근 쪽수, 좋아요 집계 롤업 포함
export async function GET(request: Request) {
  try {
    if (!BOOK_DB_ID) {
      return NextResponse.json({ ok: false, error: 'NOTION_BOOK_DB_ID가 설정되지 않았습니다.' }, { status: 400 });
    }

    const { searchParams } = new URL(request.url);
    const targetClassId = searchParams.get('classId');
    const role = searchParams.get('role'); // 'student' | 'teacher'

    // 도서 목록 가져오기 (아카이브되지 않은 전체 도서 페이지네이션 조회)
    const bookResults = await queryAllNotionDatabase({
      database_id: BOOK_DB_ID,
      sorts: [{ timestamp: 'created_time', direction: 'descending' }],
    });

    // 도서별 진도 및 문장수집 계산용 맵
    const latestLogByBookId: { [bookId: string]: number } = {};
    const maxInsightPageByBookId: { [bookId: string]: number } = {};

    // 독서일지 DB가 설정되어 있으면 전체 일지를 가져와서 도서별 최신 쪽수 파악
    if (LOG_DB_ID) {
      try {
        const logResponse = await notion.databases.query({
          database_id: LOG_DB_ID,
          sorts: [{ timestamp: 'created_time', direction: 'descending' }],
          page_size: 100,
        });

        logResponse.results.forEach((page: any) => {
          const props = page.properties;
          const relatedBook = props['관련 책']?.relation?.[0]?.id;
          const readPages = props['이번에 읽은 페이지(숫자)']?.number || 0;
          if (relatedBook && !latestLogByBookId[relatedBook]) {
            latestLogByBookId[relatedBook] = readPages;
          }
        });
      } catch (err) {
        console.warn('독서일지 롤업 계산 건너뜀:', err);
      }
    }

    // 문장수집 DB가 설정되어 있으면 전체 인사이트를 가져와서 도서별 최대 쪽수 파악
    if (INSIGHT_DB_ID) {
      try {
        const insightResponse = await notion.databases.query({
          database_id: INSIGHT_DB_ID,
          sorts: [{ timestamp: 'created_time', direction: 'descending' }],
          page_size: 100,
        });

        insightResponse.results.forEach((page: any) => {
          const props = page.properties;
          const relatedBook = props['관련 책']?.relation?.[0]?.id;
          const pageStr = props['페이지']?.rich_text[0]?.plain_text || '';
          const match = pageStr.match(/\d+/g);
          if (relatedBook && match && match.length > 0) {
            const pNum = Math.max(...match.map(Number));
            if (!maxInsightPageByBookId[relatedBook] || pNum > maxInsightPageByBookId[relatedBook]) {
              maxInsightPageByBookId[relatedBook] = pNum;
            }
          }
        });
      } catch (err) {
        console.warn('문장수집 롤업 계산 건너뜀:', err);
      }
    }

    const books = bookResults.map((page: any) => {
      const props = page.properties;
      const totalPages = props['*전체 페이지수']?.number || 0;
      const readingLogPages = latestLogByBookId[page.id] || 0;
      const insightPage = maxInsightPageByBookId[page.id] || 0;

      // 진도기록과 문장수집 중 더 큰 쪽수를 기준으로 진도율 산출
      const readPages = Math.max(readingLogPages, insightPage);
      const progressPercent = totalPages > 0 ? Math.min(100, Math.round((readPages / totalPages) * 100)) : 0;

      const rawLikesStr = props['공감한 사람']?.rich_text[0]?.plain_text || '';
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
        title: props['*책 제목']?.title[0]?.plain_text || props['책 제목']?.title[0]?.plain_text || '제목 없음',
        author: props['저자']?.rich_text[0]?.plain_text || '미상',
        publisher: props['출판사']?.rich_text[0]?.plain_text || '',
        totalPages,
        description: props['책소개']?.rich_text[0]?.plain_text || '',
        nickname: props['기록자']?.rich_text[0]?.plain_text || '익명',
        userId: userRel[0]?.id || '',
        classId: bookClassId,
        coverUrl: page.cover?.external?.url || props['표지']?.files[0]?.external?.url || '',
        likes: likesCount,
        likedUsers,
        checkbox: props['체크박스']?.checkbox || progressPercent >= 100,
        readPages,
        progressPercent,
        createdAt: page.created_time,
        updatedAt: page.last_edited_time,
      };
    });

    // 사용자 DB에서 학생 계정 ID 집합 조회 (교사/학생 도서 완벽 분리용)
    const studentUserIds = new Set<string>();
    if (USER_DB_ID) {
      try {
        const userRes = await notion.databases.query({
          database_id: USER_DB_ID,
          page_size: 100,
        });
        userRes.results.forEach((page: any) => {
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

    // 도서가 학생 도서인지 판별 (학생이 등록한 도서)
    const isStudentBook = (b: any) => {
      if (b.userId && studentUserIds.has(b.userId)) return true;
      if (b.nickname && /\(\d{4,6}\)/.test(b.nickname)) return true;
      return false;
    };

    // 도서가 교사 도서인지 판별 (교사가 등록한 도서)
    const isTeacherBook = (b: any) => !isStudentBook(b);

    // 권한 및 학급별 도서 가시성 완전 격리 정책:
    // 1) 특정 학급 서재 조회(학생 또는 교사의 학급 서재 열람):
    //    - 해당 학급으로 등록된 학생 도서 + 교사가 해당 학급에서 학생들과 함께 읽으려고 등록한 도서 모두 표시
    //    - (교사가 교사모임에서 개인적으로 등록한 도서나 다른 학급 도서는 절대 비노출)
    // 2) 교사 독서모임 서재 조회:
    //    - 교사가 교사모임에서 등록한 도서 + 교사가 학급에서 등록한 도서 모두 표시 (교사가 읽는 책이므로 동료 교사 공유)
    //    - 학생이 등록한 도서는 100% 완전 제외!
    let filteredBooks = books;

    if (targetClassId && targetClassId !== 'all' && targetClassId !== 'teachers') {
      // 특정 학급 서재: 해당 학급 ID로 등록된 도서들(학생 도서 + 교사의 학급 도서)만 반환
      filteredBooks = books.filter((b) => b.classId === targetClassId);
    } else if (targetClassId === 'teachers' || (role === 'teacher' && !targetClassId)) {
      // 교사 독서모임 서재: 교사가 등록한 모든 도서만 반환 (학생 도서 100% 차단)
      filteredBooks = books.filter((b) => isTeacherBook(b));
    } else if (role === 'student' && !targetClassId) {
      // 학생인데 학급 ID가 없는 경우 빈 목록
      filteredBooks = [];
    }

    return NextResponse.json({ ok: true, books: filteredBooks });
  } catch (error: any) {
    console.error('도서 목록 로딩 실패:', error);
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }
}

// 2. 도서 등록 (POST)
export async function POST(request: Request) {
  try {
    const book = await request.json();

    if (!book.title) {
      return NextResponse.json({ ok: false, error: '도서명을 입력해 주세요.' }, { status: 400 });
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

    if (book.nickname) {
      payload.properties['기록자'] = { rich_text: [{ text: { content: book.nickname } }] };
    }

    if (book.userId) {
      payload.properties['[북튜닝] 사용자 DB'] = { relation: [{ id: book.userId }] };
    }

    if (book.classId) {
      payload.properties['소속학급'] = { relation: [{ id: book.classId }] };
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
  try {
    const { bookId, nickname, title, author, publisher, totalPages, description, coverUrl, checkbox } = await request.json();

    if (!bookId) {
      return NextResponse.json({ ok: false, error: '수정할 도서 ID가 필요합니다.' }, { status: 400 });
    }

    // 소유자 검증 (본인이 등록한 책만 수정 가능)
    try {
      const existingPage: any = await notion.pages.retrieve({ page_id: bookId });
      const bookOwner = existingPage.properties['기록자']?.rich_text[0]?.plain_text || '';
      if (bookOwner && nickname && bookOwner.trim() !== nickname.trim()) {
        return NextResponse.json({ ok: false, error: `본인이 등록한 도서만 수정할 수 있습니다. (등록자: ${bookOwner})` }, { status: 403 });
      }
    } catch (e: any) {
      console.warn('도서 소유자 확인 오류:', e.message);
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
  try {
    const { searchParams } = new URL(request.url);
    const bookId = searchParams.get('bookId');
    const nickname = searchParams.get('nickname');

    if (!bookId) {
      return NextResponse.json({ ok: false, error: '삭제할 도서 ID가 필요합니다.' }, { status: 400 });
    }

    // 소유자 검증 (본인이 등록한 책만 삭제 가능)
    try {
      const existingPage: any = await notion.pages.retrieve({ page_id: bookId });
      const bookOwner = existingPage.properties['기록자']?.rich_text[0]?.plain_text || '';
      if (bookOwner && nickname && bookOwner.trim() !== nickname.trim()) {
        return NextResponse.json({ ok: false, error: `본인이 등록한 도서만 삭제할 수 있습니다. (등록자: ${bookOwner})` }, { status: 403 });
      }
    } catch (e: any) {
      console.warn('도서 소유자 확인 오류:', e.message);
    }

    // 1) 연관된 독서일지와 문장수집 함께 노션에서 아카이브 (휴지통 이동)
    if (LOG_DB_ID) {
      try {
        const relatedLogs = await notion.databases.query({
          database_id: LOG_DB_ID,
          filter: { property: '관련 책', relation: { contains: bookId } },
        });
        for (const log of relatedLogs.results) {
          await notion.pages.update({ page_id: log.id, archived: true });
        }
      } catch (e) {
        console.warn('연관 독서일지 아카이브 오류:', e);
      }
    }

    if (INSIGHT_DB_ID) {
      try {
        const relatedInsights = await notion.databases.query({
          database_id: INSIGHT_DB_ID,
          filter: { property: '관련 책', relation: { contains: bookId } },
        });
        for (const ins of relatedInsights.results) {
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
