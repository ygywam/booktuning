import { NextResponse } from 'next/server';
import { notion, LOG_DB_ID, INSIGHT_DB_ID, ensureFeedbackProperties } from '@/lib/notion';
import { getSessionFromRequest, isOwnerOfPage, isTeacherOfClass } from '@/lib/session';
import { resolveRecordVisibility } from '@/lib/visibility';

export const dynamic = 'force-dynamic';

function readRichText(prop: any): string {
  return (prop?.rich_text || []).map((t: any) => t.plain_text).join('');
}

export async function POST(request: Request) {
  const session = getSessionFromRequest();
  if (!session) {
    return NextResponse.json({ ok: false, error: '로그인이 필요합니다.' }, { status: 401 });
  }

  try {
    const body = await request.json();
    const targetId = String(body.targetId || '').trim();
    const targetType = body.targetType === 'insight' ? 'insight' : 'log';
    const mode = body.mode;

    if (!targetId || (mode !== 'teacher' && mode !== 'student_reply')) {
      return NextResponse.json({ ok: false, error: '대상 ID와 유효한 작업 유형(mode)이 필요합니다.' }, { status: 400 });
    }

    if (mode === 'teacher' && session.role !== 'teacher') {
      return NextResponse.json({ ok: false, error: '교사 권한이 필요합니다.' }, { status: 403 });
    }

    let targetPage: any;
    try {
      targetPage = await notion.pages.retrieve({ page_id: targetId });
    } catch {
      return NextResponse.json({ ok: false, error: '대상 기록을 찾을 수 없습니다.' }, { status: 404 });
    }

    const props = targetPage?.properties || {};
    const dbId = targetType === 'insight' ? INSIGHT_DB_ID : LOG_DB_ID;

    let nextFeedback = readRichText(props['교사피드백']);
    let nextQuestion = readRichText(props['독서질문']);
    let nextReply = readRichText(props['학생답변']);
    const updateProperties: any = {};

    if (mode === 'teacher') {
      // 소속 학급 확인 (기록에 없으면 관련 책에서 조회)
      let resolvedClassId = (props['소속학급']?.relation || props['학급']?.relation || [])[0]?.id || '';
      if (!resolvedClassId) {
        const bookRelId = props['관련 책']?.relation?.[0]?.id || '';
        if (bookRelId) {
          try {
            const bookPage: any = await notion.pages.retrieve({ page_id: bookRelId });
            resolvedClassId =
              (bookPage?.properties?.['소속학급']?.relation || bookPage?.properties?.['학급']?.relation || [])[0]?.id || '';
          } catch {
            resolvedClassId = '';
          }
        }
      }

      if (!resolvedClassId || !(await isTeacherOfClass(session.id, resolvedClassId))) {
        return NextResponse.json({ ok: false, error: '담당 학급의 학생 기록에만 피드백을 남길 수 있습니다.' }, { status: 403 });
      }

      const rawVis = props['공개범위']?.select?.name || '';
      const visibility = resolveRecordVisibility(rawVis, true);
      if (visibility === 'private') {
        return NextResponse.json({ ok: false, error: '학생이 나만 보기로 설정한 비공개 기록입니다.' }, { status: 403 });
      }

      if (body.teacherFeedback !== undefined) {
        nextFeedback = String(body.teacherFeedback || '').trim().slice(0, 1000);
        updateProperties['교사피드백'] = {
          rich_text: nextFeedback ? [{ text: { content: nextFeedback } }] : [],
        };
      }
      if (body.readingQuestion !== undefined) {
        nextQuestion = String(body.readingQuestion || '').trim().slice(0, 1000);
        updateProperties['독서질문'] = {
          rich_text: nextQuestion ? [{ text: { content: nextQuestion } }] : [],
        };
      }
    } else {
      // 학생 본인 기록에만 이어 쓰기 허용
      if (!isOwnerOfPage(props, session)) {
        return NextResponse.json({ ok: false, error: '본인이 작성한 기록에만 생각을 이어 쓸 수 있습니다.' }, { status: 403 });
      }
      nextReply = String(body.studentReply || '').trim().slice(0, 1500);
      updateProperties['학생답변'] = {
        rich_text: nextReply ? [{ text: { content: nextReply } }] : [],
      };
    }

    if (Object.keys(updateProperties).length === 0) {
      return NextResponse.json({ ok: false, error: '저장할 내용이 없습니다.' }, { status: 400 });
    }

    try {
      await notion.pages.update({ page_id: targetId, properties: updateProperties });
    } catch (updateErr: any) {
      if (dbId) {
        await ensureFeedbackProperties(dbId);
        await notion.pages.update({ page_id: targetId, properties: updateProperties });
      } else {
        throw updateErr;
      }
    }

    return NextResponse.json({
      ok: true,
      teacherFeedback: nextFeedback,
      readingQuestion: nextQuestion,
      studentReply: nextReply,
    });
  } catch (error: any) {
    console.error('피드백 저장 오류:', error);
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }
}
