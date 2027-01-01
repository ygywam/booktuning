import { NextResponse } from 'next/server';
import { notion } from '../../../lib/notion';
import { getSessionFromRequest, isOwnerOfPage } from '../../../lib/session';
import { formatReportVisibilityMarker, normalizeVisibilityInput } from '../../../lib/visibility';

export async function POST(request: Request) {
  const session = getSessionFromRequest();
  if (!session) {
    return NextResponse.json({ ok: false, error: '로그인이 필요합니다.' }, { status: 401 });
  }

  try {
    const { bookId, text, visibility } = await request.json();
    const nickname = session.nickname;

    if (!bookId || !text) {
      return NextResponse.json({ ok: false, error: '도서 ID와 감상문 내용이 필요합니다.' }, { status: 400 });
    }

    // 소유자 검증 (본인이 등록한 도서에만 감상문 저장 가능)
    let bookPage: any;
    try {
      bookPage = await notion.pages.retrieve({ page_id: bookId });
    } catch {
      return NextResponse.json({ ok: false, error: '대상 도서를 찾을 수 없습니다.' }, { status: 404 });
    }
    if (!isOwnerOfPage(bookPage.properties, session)) {
      return NextResponse.json({
        ok: false,
        error: '본인이 등록한 도서에만 감상문을 저장할 수 있습니다.',
      }, { status: 403 });
    }

    const isClassScoped = (bookPage.properties?.['소속학급']?.relation || bookPage.properties?.['학급']?.relation || []).length > 0;
    const normalizedVisibility = normalizeVisibilityInput(visibility, isClassScoped ? 'teacher' : 'class');
    const visMarker = formatReportVisibilityMarker(normalizedVisibility);

    const cleanText = String(text).trim();
    const now = new Date();
    const timeStr = `${now.getFullYear()}.${String(now.getMonth() + 1).padStart(2, '0')}.${String(now.getDate()).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const authorStr = nickname ? ` - ${nickname}` : '';

    // 노션 글자수 제한(2000자) 대응 청크 분할
    const richTextChunks: any[] = [];
    for (let i = 0; i < cleanText.length; i += 1990) {
      richTextChunks.push({
        type: 'text',
        text: { content: cleanText.substring(i, i + 1990) },
      });
    }

    const blocks: any[] = [
      {
        object: 'block',
        type: 'heading_3',
        heading_3: {
          rich_text: [{ type: 'text', text: { content: `✍️ 나의 독서 감상문 (${timeStr}) ${visMarker}${authorStr}` } }],
          color: 'brown_background',
        },
      },
      {
        object: 'block',
        type: 'callout',
        callout: {
          rich_text: richTextChunks,
          icon: { emoji: '💡' },
          color: 'orange_background',
        },
      },
    ];

    await notion.blocks.children.append({
      block_id: bookId,
      children: blocks,
    });

    return NextResponse.json({
      ok: true,
      message: '나의 감상문이 저장되었습니다.',
      text: cleanText,
      visibility: normalizedVisibility,
    });
  } catch (error: any) {
    console.error('나의 감상문 저장 오류:', error);
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }
}
