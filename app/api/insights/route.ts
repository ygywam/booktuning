import { NextResponse } from 'next/server';
import { notion, INSIGHT_DB_ID, findUserIdByNickname, uploadImageToNotion, ensureVisibilityProperty } from '../../../lib/notion';
import { getSessionFromRequest, isOwnerOfPage } from '../../../lib/session';
import { VISIBILITY_LABELS, normalizeVisibilityInput } from '../../../lib/visibility';

// 1. 문장수집 등록 (POST)
export async function POST(request: Request) {
  const session = getSessionFromRequest();
  if (!session) {
    return NextResponse.json({ ok: false, error: '로그인이 필요합니다.' }, { status: 401 });
  }

  try {
    const { bookNotionPageId, page, notes, imageUrl, readDate, visibility } = await request.json();
    const nickname = session.nickname;
    const userId = session.id;

    if (!INSIGHT_DB_ID || !bookNotionPageId) {
      return NextResponse.json({ ok: false, error: 'INSIGHT_DB_ID 또는 책 ID가 누락되었습니다.' }, { status: 400 });
    }

    let resolvedClassId = '';

    // 보안 검증: 본인이 등록한 도서에만 문장 수집 가능 & 도서의 소속학급 계승
    let bookPage: any;
    try {
      bookPage = await notion.pages.retrieve({ page_id: bookNotionPageId });
    } catch {
      return NextResponse.json({ ok: false, error: '대상 도서를 찾을 수 없습니다.' }, { status: 404 });
    }
    if (!isOwnerOfPage(bookPage.properties, session)) {
      return NextResponse.json({
        ok: false,
        error: '본인이 등록한 도서에만 문장을 수집할 수 있습니다.',
      }, { status: 403 });
    }
    const bookClassRel = bookPage.properties['소속학급']?.relation || bookPage.properties['학급']?.relation || [];
    // 기록의 소속학급은 반드시 원본 도서의 소속학급을 따름 (교사 개인 책에 학급 ID가 오염되지 않도록)
    resolvedClassId = bookClassRel.length > 0 ? bookClassRel[0].id : '';

    const targetDate = readDate || new Date().toISOString().split('T')[0];

    const payload: any = {
      parent: { database_id: INSIGHT_DB_ID },
      properties: {
        '내용': { title: [{ text: { content: (notes || '').substring(0, 1999) } }] },
        '관련 책': { relation: [{ id: bookNotionPageId }] },
        '페이지': { rich_text: [{ text: { content: String(page || '') } }] },
        '읽은날짜': { date: { start: targetDate } },
      },
    };

    if (nickname) {
      payload.properties['기록자'] = { rich_text: [{ text: { content: nickname } }] };
    }

    if (resolvedClassId) {
      payload.properties['소속학급'] = { relation: [{ id: resolvedClassId }] };
    }

    const normalizedVisibility = normalizeVisibilityInput(visibility, resolvedClassId ? 'teacher' : 'class');
    payload.properties['공개범위'] = { select: { name: VISIBILITY_LABELS[normalizedVisibility] } };

    // 사용자 DB relation 연결: userId가 없으면 nickname으로 자동 조회
    let targetUserId = userId;
    if (!targetUserId && nickname) {
      targetUserId = await findUserIdByNickname(nickname);
    }

    if (targetUserId) {
      payload.properties['[북튜닝] 사용자 DB'] = { relation: [{ id: targetUserId }] };
    }

    // 사진 첨부 시 노션 본문에 이미지 블록 생성 (Base64는 노션 공식 file_uploads 사용, HTTP URL은 external 사용)
    if (imageUrl) {
      try {
        if (String(imageUrl).startsWith('data:')) {
          const fileUploadId = await uploadImageToNotion(imageUrl);
          payload.children = [
            {
              object: 'block',
              type: 'image',
              image: {
                type: 'file_upload',
                file_upload: { id: fileUploadId },
              },
            },
          ];
        } else if (String(imageUrl).startsWith('http')) {
          payload.children = [
            {
              object: 'block',
              type: 'image',
              image: {
                type: 'external',
                external: { url: imageUrl },
              },
            },
          ];
        }
      } catch (imgErr: any) {
        console.warn('문장 수집 사진 노션 업로드 실패 (텍스트 저장은 계속 진행):', imgErr.message);
      }
    }

    let response;
    try {
      response = await notion.pages.create(payload);
    } catch (createErr: any) {
      // 0) '공개범위' 속성이 아직 노션 DB에 없으면 자동 추가 후 재시도
      if (payload.properties['공개범위'] && INSIGHT_DB_ID) {
        await ensureVisibilityProperty(INSIGHT_DB_ID);
        try {
          response = await notion.pages.create(payload);
          return NextResponse.json({ ok: true, pageLogId: response.id, visibility: normalizedVisibility });
        } catch {
          delete payload.properties['공개범위'];
        }
      }

      // 1) '소속학급' 속성이 아직 노션 DB에 없는 경우 제거 후 재시도
      if (payload.properties['소속학급']) {
        delete payload.properties['소속학급'];
        try {
          response = await notion.pages.create(payload);
          return NextResponse.json({ ok: true, pageLogId: response.id, visibility: normalizedVisibility });
        } catch (retryErr: any) {
          // 2) 사용자 DB 속성명 폴백으로 이어짐
        }
      }

      // 2) '[북튜닝] 사용자 DB' 속성명이 아닌 '사용자' 속성명일 경우 폴백
      if (payload.properties['[북튜닝] 사용자 DB']) {
        delete payload.properties['[북튜닝] 사용자 DB'];
        payload.properties['사용자'] = { relation: [{ id: targetUserId }] };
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

    return NextResponse.json({ ok: true, pageLogId: response.id, visibility: normalizedVisibility });
  } catch (error: any) {
    console.error('문장 수집 저장 오류:', error);
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }
}

// 2. 문장수집 수정 (PUT)
export async function PUT(request: Request) {
  const session = getSessionFromRequest();
  if (!session) {
    return NextResponse.json({ ok: false, error: '로그인이 필요합니다.' }, { status: 401 });
  }

  try {
    const { pageLogId, page, notes, visibility } = await request.json();

    if (!pageLogId) {
      return NextResponse.json({ ok: false, error: '수정할 pageLogId가 필요합니다.' }, { status: 400 });
    }

    // 소유자 검증
    let existingIns: any;
    try {
      existingIns = await notion.pages.retrieve({ page_id: pageLogId });
    } catch {
      return NextResponse.json({ ok: false, error: '대상 기록을 찾을 수 없습니다.' }, { status: 404 });
    }
    if (!isOwnerOfPage(existingIns.properties, session)) {
      return NextResponse.json({ ok: false, error: '본인이 작성한 문장 수집만 수정할 수 있습니다.' }, { status: 403 });
    }

    const properties: any = {};
    if (notes !== undefined) properties['내용'] = { title: [{ text: { content: String(notes).substring(0, 1999) } }] };
    if (page !== undefined) properties['페이지'] = { rich_text: [{ text: { content: String(page) } }] };
    if (visibility !== undefined) {
      const normalized = normalizeVisibilityInput(visibility, 'teacher');
      properties['공개범위'] = { select: { name: VISIBILITY_LABELS[normalized] } };
    }

    try {
      await notion.pages.update({
        page_id: pageLogId,
        properties,
      });
    } catch (updateErr: any) {
      if (properties['공개범위'] && INSIGHT_DB_ID) {
        await ensureVisibilityProperty(INSIGHT_DB_ID);
        await notion.pages.update({ page_id: pageLogId, properties });
      } else {
        throw updateErr;
      }
    }

    return NextResponse.json({ ok: true, message: '문장 수집이 수정되었습니다.' });
  } catch (error: any) {
    console.error('문장 수집 수정 오류:', error);
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }
}

// 3. 문장수집 삭제 (DELETE)
export async function DELETE(request: Request) {
  const session = getSessionFromRequest();
  if (!session) {
    return NextResponse.json({ ok: false, error: '로그인이 필요합니다.' }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const pageLogId = searchParams.get('pageLogId');

    if (!pageLogId) {
      return NextResponse.json({ ok: false, error: '삭제할 pageLogId가 필요합니다.' }, { status: 400 });
    }

    // 소유자 검증
    let existingIns: any;
    try {
      existingIns = await notion.pages.retrieve({ page_id: pageLogId });
    } catch {
      return NextResponse.json({ ok: false, error: '대상 기록을 찾을 수 없습니다.' }, { status: 404 });
    }
    if (!isOwnerOfPage(existingIns.properties, session)) {
      return NextResponse.json({ ok: false, error: '본인이 작성한 문장 수집만 삭제할 수 있습니다.' }, { status: 403 });
    }

    await notion.pages.update({
      page_id: pageLogId,
      archived: true,
    });

    return NextResponse.json({ ok: true, message: '문장 수집이 삭제(아카이브)되었습니다.' });
  } catch (error: any) {
    console.error('문장 수집 삭제 오류:', error);
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }
}
