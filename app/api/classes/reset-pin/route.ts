import { NextResponse } from 'next/server';
import { notion, USER_DB_ID } from '@/lib/notion';
import { getSessionFromRequest, isTeacherOfClass } from '@/lib/session';
import { hashPin } from '@/lib/pin';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const session = getSessionFromRequest();
  if (!session) {
    return NextResponse.json({ ok: false, error: '로그인이 필요합니다.' }, { status: 401 });
  }
  if (session.role !== 'teacher') {
    return NextResponse.json({ ok: false, error: '교사 권한이 필요합니다.' }, { status: 403 });
  }

  try {
    const body = await request.json();
    const { studentId, newPin = '0000' } = body;

    if (!studentId) {
      return NextResponse.json({ ok: false, error: '학생 ID가 누락되었습니다.' }, { status: 400 });
    }

    if (!USER_DB_ID) {
      return NextResponse.json({
        ok: true,
        message: '개발 모드: 학생 비밀번호가 0000으로 초기화되었습니다.',
      });
    }

    // 대상 계정 조회 및 담당 학급 소속 학생 검증
    let targetPage: any;
    try {
      targetPage = await notion.pages.retrieve({ page_id: studentId });
    } catch {
      return NextResponse.json({ ok: false, error: '대상 학생 계정을 찾을 수 없습니다.' }, { status: 404 });
    }

    const targetProps = targetPage?.properties || {};
    const rawRole =
      targetProps['역할']?.select?.name ||
      targetProps['역할']?.status?.name ||
      targetProps['역할']?.rich_text?.[0]?.plain_text ||
      '';
    const roleLower = rawRole.trim().toLowerCase();
    if (roleLower === 'teacher' || roleLower === '교사') {
      return NextResponse.json({ ok: false, error: '교사 계정의 PIN은 초기화할 수 없습니다.' }, { status: 403 });
    }

    const classRel = targetProps['소속학급']?.relation || [];
    let isManaged = false;
    for (const rel of classRel) {
      if (rel?.id && (await isTeacherOfClass(session.id, rel.id))) {
        isManaged = true;
        break;
      }
    }
    if (!isManaged) {
      return NextResponse.json({ ok: false, error: '담당 학급에 속한 학생의 PIN만 초기화할 수 있습니다.' }, { status: 403 });
    }

    // 학생 페이지 PIN 단방향 해시 업데이트
    await notion.pages.update({
      page_id: studentId,
      properties: {
        'PIN': { rich_text: [{ text: { content: hashPin(String(newPin).trim()) } }] },
      },
    });

    return NextResponse.json({
      ok: true,
      message: `학생 비밀번호(PIN)가 '${newPin}'으로 성공적으로 초기화되었습니다. 학생에게 안내해 주세요!`,
    });
  } catch (error: any) {
    console.error('학생 PIN 초기화 오류:', error);
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }
}
