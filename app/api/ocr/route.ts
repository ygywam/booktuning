import { NextResponse } from 'next/server';
import { extractOcrWithAI, getAiDisplayName } from '../../../lib/ai';
import { getSessionFromRequest } from '../../../lib/session';

export async function POST(request: Request) {
  const session = getSessionFromRequest();
  if (!session) {
    return NextResponse.json({ ok: false, error: '로그인이 필요합니다.' }, { status: 401 });
  }

  try {
    const { base64Data, mimeType = 'image/jpeg', aiProvider } = await request.json();

    if (!base64Data) {
      return NextResponse.json({ ok: false, error: '분석할 이미지 데이터가 없습니다.' }, { status: 400 });
    }

    // base64 헤더 제거 (data:image/jpeg;base64, 부분)
    const rawBase64 = base64Data.includes('base64,')
      ? base64Data.split('base64,')[1]
      : base64Data;

    const detectedMime = base64Data.includes('data:')
      ? base64Data.substring(5, base64Data.indexOf(';'))
      : mimeType;

    const prompt = `너는 정밀한 한국어 및 다국어 텍스트 인식(OCR) 전문가야.
제공된 이미지(책 본문 페이지 또는 손글씨 메모)에 담긴 글을 그대로 정확하게 추출해줘.
지침:
1. 불필요한 설명, 인사말, 서두, 마크다운 코드블록(\`\`\`) 등은 일체 포함하지 말고 오직 추출된 본문 글자만 출력할 것.
2. 오타나 오인식이 없도록 한 글자 한 글자 정확히 판독할 것.
3. 문단 줄바꿈은 원래 이미지의 구조를 최대한 반영할 것.`;

    const { ocrText, usedProvider, fallbackUsed } = await extractOcrWithAI({
      provider: aiProvider,
      prompt,
      mimeType: detectedMime,
      rawBase64,
    });

    return NextResponse.json({
      ok: true,
      ocrText: ocrText.trim(),
      usedProvider,
      usedProviderName: getAiDisplayName(usedProvider),
      fallbackUsed,
    });
  } catch (error: any) {
    console.error('AI OCR 오류:', error);
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }
}
