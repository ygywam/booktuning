import { NextResponse } from 'next/server';
import {
  USER_DB_ID,
  LOG_DB_ID,
  INSIGHT_DB_ID,
  queryAllNotionDatabase,
  queryBooksByClassFilter,
  queryNotionByRelatedBookIds,
} from '@/lib/notion';
import { getSessionFromRequest, isTeacherOfClass } from '@/lib/session';
import { resolveRecordVisibility } from '@/lib/visibility';
import {
  buildTeacherDashboard,
  DashboardBookInput,
  DashboardRecordInput,
  DashboardStudentInput,
} from '@/lib/teacherDashboard';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const session = getSessionFromRequest();
  if (!session) {
    return NextResponse.json({ ok: false, error: '로그인이 필요합니다.' }, { status: 401 });
  }
  if (session.role !== 'teacher') {
    return NextResponse.json({ ok: false, error: '교사 권한이 필요합니다.' }, { status: 403 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const classId = searchParams.get('classId');
    if (!classId) {
      return NextResponse.json({ ok: false, error: '학급 ID가 필요합니다.' }, { status: 400 });
    }

    const allowed = await isTeacherOfClass(session.id, classId);
    if (!allowed) {
      return NextResponse.json({ ok: false, error: '담당 학급의 대시보드만 조회할 수 있습니다.' }, { status: 403 });
    }

    if (!USER_DB_ID) {
      return NextResponse.json({
        ok: true,
        classId,
        ...buildTeacherDashboard({
          students: [],
          books: [],
          logs: [],
          insights: [],
          teacherNickname: session.nickname,
        }),
      });
    }

    // 1. 소속 학생 & 학급 도서 병렬 전체 조회
    const [studentPages, bookPages] = await Promise.all([
      queryAllNotionDatabase({
        database_id: USER_DB_ID,
        filter: { property: '소속학급', relation: { contains: classId } },
      }),
      queryBooksByClassFilter(classId),
    ]);

    const students: DashboardStudentInput[] = studentPages
      .filter((page: any) => {
        const role =
          page.properties?.['역할']?.select?.name ||
          page.properties?.['역할']?.status?.name ||
          page.properties?.['역할']?.rich_text?.[0]?.plain_text ||
          'student';
        const roleLower = role.trim().toLowerCase();
        return roleLower !== 'teacher' && roleLower !== '교사';
      })
      .map((page: any) => {
        const props = page.properties || {};
        const rawNick = props['닉네임']?.title?.[0]?.plain_text || '이름 없음';
        const studentNumber = props['학번']?.rich_text?.[0]?.plain_text || '';
        const name = rawNick.includes('(') ? rawNick.split('(')[0].trim() : rawNick.trim();
        return {
          id: page.id,
          name,
          studentNumber,
          rawNick,
        };
      });

    const books: DashboardBookInput[] = bookPages.map((page: any) => {
      const props = page.properties || {};
      const userRel = props['사용자']?.relation || props['[북튜닝] 사용자 DB']?.relation || [];
      return {
        id: page.id,
        title:
          props['*책 제목']?.title?.[0]?.plain_text ||
          props['책 제목']?.title?.[0]?.plain_text ||
          '제목 없음',
        userId: userRel[0]?.id || '',
        nickname: props['기록자']?.rich_text?.[0]?.plain_text || '',
      };
    });

    const bookIds = books.map((b) => b.id).filter(Boolean);

    // 2. 학급 도서 기준 일지·문장 전체 페이지네이션 병렬 조회
    const [logPages, insightPages] = await Promise.all([
      LOG_DB_ID && bookIds.length > 0
        ? queryNotionByRelatedBookIds(LOG_DB_ID, bookIds)
        : Promise.resolve([]),
      INSIGHT_DB_ID && bookIds.length > 0
        ? queryNotionByRelatedBookIds(INSIGHT_DB_ID, bookIds)
        : Promise.resolve([]),
    ]);

    const logs: DashboardRecordInput[] = logPages.map((page: any) => {
      const props = page.properties || {};
      const userRel = props['사용자']?.relation || props['[북튜닝] 사용자 DB']?.relation || [];
      const relBook = props['관련 책']?.relation || [];
      const rawLikes = props['공감한 사람']?.rich_text?.[0]?.plain_text || '';
      const likedUsers = rawLikes
        ? rawLikes.split(',').map((s: string) => s.trim()).filter(Boolean)
        : [];
      const teacherFeedback = (props['교사피드백']?.rich_text || [])
        .map((t: any) => t.plain_text)
        .join('');

      return {
        id: page.id,
        type: 'log',
        bookId: relBook[0]?.id || '',
        userId: userRel[0]?.id || '',
        nickname: (props['기록자']?.rich_text || []).map((t: any) => t.plain_text).join(''),
        date:
          (props['읽은 날짜']?.title || []).map((t: any) => t.plain_text).join('') ||
          page.created_time?.split('T')[0] ||
          '',
        visibility: resolveRecordVisibility(props['공개범위']?.select?.name || '', true),
        likedUsers,
        teacherFeedback,
      };
    });

    const insights: DashboardRecordInput[] = insightPages.map((page: any) => {
      const props = page.properties || {};
      const userRel = props['사용자']?.relation || props['[북튜닝] 사용자 DB']?.relation || [];
      const relBook = props['관련 책']?.relation || [];
      const rawLikes = props['공감한 사람']?.rich_text?.[0]?.plain_text || '';
      const likedUsers = rawLikes
        ? rawLikes.split(',').map((s: string) => s.trim()).filter(Boolean)
        : [];
      const teacherFeedback = (props['교사피드백']?.rich_text || [])
        .map((t: any) => t.plain_text)
        .join('');

      return {
        id: page.id,
        type: 'insight',
        bookId: relBook[0]?.id || '',
        userId: userRel[0]?.id || '',
        nickname: (props['기록자']?.rich_text || []).map((t: any) => t.plain_text).join(''),
        date: props['읽은날짜']?.date?.start || page.created_time?.split('T')[0] || '',
        visibility: resolveRecordVisibility(props['공개범위']?.select?.name || '', true),
        likedUsers,
        teacherFeedback,
      };
    });

    const dashboard = buildTeacherDashboard({
      students,
      books,
      logs,
      insights,
      teacherNickname: session.nickname,
    });

    return NextResponse.json({ ok: true, classId, ...dashboard });
  } catch (error: any) {
    console.error('교사용 대시보드 조회 오류:', error);
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }
}
