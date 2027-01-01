import { NextResponse } from 'next/server';
import { USER_DB_ID, queryAllNotionDatabase } from '@/lib/notion';
import { getSessionFromRequest, isTeacherOfClass } from '@/lib/session';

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
      return NextResponse.json({ ok: false, error: '담당 학급의 학생 명단만 조회할 수 있습니다.' }, { status: 403 });
    }

    if (!USER_DB_ID) {
      return NextResponse.json({ ok: true, students: [] });
    }

    const studentResults = await queryAllNotionDatabase({
      database_id: USER_DB_ID,
      filter: {
        property: '소속학급',
        relation: {
          contains: classId,
        },
      },
    });

    const students = studentResults.map((page: any) => {
      const props = page.properties;
      const rawNick = props['닉네임']?.title?.[0]?.plain_text || '이름 없음';
      const studentNum = props['학번']?.rich_text?.[0]?.plain_text || '';
      const role = props['역할']?.select?.name || 'student';
      const joinedAt = props['가입일']?.date?.start || page.created_time?.split('T')[0] || '';

      // 닉네임에서 (학번) 부분 파싱
      let cleanName = rawNick;
      if (cleanName.includes('(')) {
        cleanName = cleanName.split('(')[0].trim();
      }

      return {
        id: page.id,
        name: cleanName,
        studentNumber: studentNum,
        rawNick,
        role,
        joinedAt,
      };
    }).filter((s) => s.role !== 'teacher'); // 학생만 목록에 노출

    return NextResponse.json({ ok: true, students });
  } catch (error: any) {
    console.error('학급 학생 목록 조회 오류:', error);
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }
}
