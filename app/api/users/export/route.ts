import { NextResponse } from 'next/server';
import {
  BOOK_DB_ID,
  LOG_DB_ID,
  INSIGHT_DB_ID,
  queryAllNotionDatabase,
} from '@/lib/notion';
import { getSessionFromRequest, isOwnerOfPage } from '@/lib/session';
import { VISIBILITY_LABELS, resolveRecordVisibility } from '@/lib/visibility';

export const dynamic = 'force-dynamic';

// 본인 독서기록(도서·독서일지·문장수집) JSON 내보내기
export async function GET() {
  const session = getSessionFromRequest();
  if (!session) {
    return NextResponse.json({ ok: false, error: '로그인이 필요합니다.' }, { status: 401 });
  }

  try {
    const books: any[] = [];
    const readingLogs: any[] = [];
    const insights: any[] = [];

    if (BOOK_DB_ID) {
      const bookResults = await queryAllNotionDatabase({
        database_id: BOOK_DB_ID,
        sorts: [{ timestamp: 'created_time', direction: 'descending' }],
      });

      bookResults.forEach((page: any) => {
        const props = page.properties || {};
        if (!isOwnerOfPage(props, session)) return;
        books.push({
          bookId: page.id,
          title: props['*책 제목']?.title?.[0]?.plain_text || props['책 제목']?.title?.[0]?.plain_text || '제목 없음',
          author: props['저자']?.rich_text?.[0]?.plain_text || '',
          publisher: props['출판사']?.rich_text?.[0]?.plain_text || '',
          totalPages: props['*전체 페이지수']?.number || 0,
          description: props['책소개']?.rich_text?.[0]?.plain_text || '',
          completed: Boolean(props['체크박스']?.checkbox),
          createdAt: page.created_time,
        });
      });
    }

    if (LOG_DB_ID) {
      const logResults = await queryAllNotionDatabase({
        database_id: LOG_DB_ID,
        sorts: [{ timestamp: 'created_time', direction: 'descending' }],
      });

      logResults.forEach((page: any) => {
        const props = page.properties || {};
        if (!isOwnerOfPage(props, session)) return;
        const relBook = props['관련 책']?.relation || [];
        const hasClass = (props['소속학급']?.relation || props['학급']?.relation || []).length > 0;
        const vis = resolveRecordVisibility(props['공개범위']?.select?.name || '', hasClass);
        readingLogs.push({
          logId: page.id,
          bookId: relBook[0]?.id || '',
          readDate: (props['읽은 날짜']?.title || []).map((t: any) => t.plain_text).join(''),
          readPages: props['이번에 읽은 페이지(숫자)']?.number || 0,
          note: (props['독서 감상록']?.rich_text || []).map((t: any) => t.plain_text).join(''),
          visibility: VISIBILITY_LABELS[vis],
          teacherFeedback: (props['교사피드백']?.rich_text || []).map((t: any) => t.plain_text).join(''),
          readingQuestion: (props['독서질문']?.rich_text || []).map((t: any) => t.plain_text).join(''),
          studentReply: (props['학생답변']?.rich_text || []).map((t: any) => t.plain_text).join(''),
          createdAt: page.created_time,
        });
      });
    }

    if (INSIGHT_DB_ID) {
      const insightResults = await queryAllNotionDatabase({
        database_id: INSIGHT_DB_ID,
        sorts: [{ timestamp: 'created_time', direction: 'descending' }],
      });

      insightResults.forEach((page: any) => {
        const props = page.properties || {};
        if (!isOwnerOfPage(props, session)) return;
        const relBook = props['관련 책']?.relation || [];
        const hasClass = (props['소속학급']?.relation || props['학급']?.relation || []).length > 0;
        const vis = resolveRecordVisibility(props['공개범위']?.select?.name || '', hasClass);
        insights.push({
          pageLogId: page.id,
          bookId: relBook[0]?.id || '',
          readDate: props['읽은날짜']?.date?.start || page.created_time?.split('T')[0] || '',
          page: (props['페이지']?.rich_text || []).map((t: any) => t.plain_text).join(''),
          notes: (props['내용']?.title || []).map((t: any) => t.plain_text).join(''),
          visibility: VISIBILITY_LABELS[vis],
          teacherFeedback: (props['교사피드백']?.rich_text || []).map((t: any) => t.plain_text).join(''),
          readingQuestion: (props['독서질문']?.rich_text || []).map((t: any) => t.plain_text).join(''),
          studentReply: (props['학생답변']?.rich_text || []).map((t: any) => t.plain_text).join(''),
          createdAt: page.created_time,
        });
      });
    }

    const today = new Date().toISOString().split('T')[0];
    const exportPayload = {
      ok: true,
      exportedAt: new Date().toISOString(),
      account: {
        nickname: session.nickname,
        role: session.role,
        ...(session.studentNumber ? { studentNumber: session.studentNumber } : {}),
        ...(session.className ? { className: session.className } : {}),
      },
      summary: {
        booksCount: books.length,
        logsCount: readingLogs.length,
        insightsCount: insights.length,
      },
      books,
      readingLogs,
      insights,
    };

    return new NextResponse(JSON.stringify(exportPayload, null, 2), {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Disposition': `attachment; filename="booktuning-export-${today}.json"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (error: any) {
    console.error('독서기록 내보내기 오류:', error);
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }
}
