import { Client } from '@notionhq/client';

if (!process.env.NOTION_API_KEY) {
  console.warn("⚠️ NOTION_API_KEY가 설정되지 않았습니다.");
}

export const notion = new Client({
  auth: process.env.NOTION_API_KEY,
});

export const BOOK_DB_ID = process.env.NOTION_BOOK_DB_ID || '';
export const LOG_DB_ID = process.env.NOTION_LOG_DB_ID || '';
export const INSIGHT_DB_ID = process.env.NOTION_INSIGHT_DB_ID || '';
export const USER_DB_ID = process.env.NOTION_USER_DB_ID || '';
export const CLASS_DB_ID = process.env.NOTION_CLASS_DB_ID || '';

/**
 * 초대코드를 기반으로 학급 DB에서 학급(Classroom) 정보를 조회하는 헬퍼 함수
 * (하이픈 유무 무관: BT-7821, BT7821 등 모두 지원)
 */
export async function findClassByCode(code: string): Promise<{ id: string; name: string; code: string; teacherId?: string } | null> {
  if (!CLASS_DB_ID || !code) return null;
  try {
    const rawCode = code.trim().toUpperCase();
    const stripped = rawCode.replace(/[^A-Z0-9]/g, '');
    const hyphenated = stripped.length === 6 ? `${stripped.slice(0, 2)}-${stripped.slice(2)}` : rawCode;

    // 원본, 하이픈 제거, 하이픈 추가된 후보 목록 구성
    const candidates = Array.from(new Set([rawCode, stripped, hyphenated])).filter(Boolean);
    const orFilters = candidates.map((c) => ({
      property: '초대코드',
      rich_text: {
        equals: c,
      },
    }));

    const res = await notion.databases.query({
      database_id: CLASS_DB_ID,
      filter: orFilters.length === 1 ? orFilters[0] : ({ or: orFilters } as any),
      page_size: 5,
    });
    if (res.results && res.results.length > 0) {
      const page: any = res.results[0];
      const name = page.properties['학급명']?.title?.[0]?.plain_text || '학급';
      const cCode = page.properties['초대코드']?.rich_text?.[0]?.plain_text || hyphenated;
      const teacherId = page.properties['담당교사']?.relation?.[0]?.id;
      return { id: page.id, name, code: cCode, teacherId };
    }
  } catch (err: any) {
    console.warn(`학급(코드: ${code}) 조회 실패:`, err.message);
  }
  return null;
}

/**
 * 학급 ID로 학급 정보 조회
 */
export async function findClassById(classId: string): Promise<{ id: string; name: string; code: string; teacherId?: string } | null> {
  if (!classId) return null;
  try {
    const page: any = await notion.pages.retrieve({ page_id: classId });
    if (page && !page.archived) {
      const name = page.properties['학급명']?.title?.[0]?.plain_text || '학급';
      const code = page.properties['초대코드']?.rich_text?.[0]?.plain_text || '';
      const teacherId = page.properties['담당교사']?.relation?.[0]?.id;
      return { id: page.id, name, code, teacherId };
    }
  } catch (err: any) {
    console.warn(`학급(ID: ${classId}) 조회 실패:`, err.message);
  }
  return null;
}

/**
 * 닉네임을 기반으로 사용자 DB에서 Notion Page ID를 조회하는 헬퍼 함수
 */
export async function findUserIdByNickname(nickname: string): Promise<string | null> {
  if (!USER_DB_ID || !nickname) return null;
  try {
    const res = await notion.databases.query({
      database_id: USER_DB_ID,
      filter: {
        property: '닉네임',
        title: {
          equals: nickname.trim(),
        },
      },
      page_size: 1,
    });
    if (res.results && res.results.length > 0) {
      return res.results[0].id;
    }
  } catch (err: any) {
    console.warn(`사용자(${nickname}) ID 조회 실패:`, err.message);
  }
  return null;
}

/**
 * Base64 이미지 데이터를 노션 공식 file_uploads API를 통해 업로드하고 file_upload id를 반환하는 함수
 */
export async function uploadImageToNotion(base64Data: string, customFilename?: string): Promise<string> {
  const match = base64Data.match(/^data:([a-zA-Z0-9]+\/[a-zA-Z0-9-.+]+);base64,(.+)$/);
  let mimeType = 'image/jpeg';
  let rawBase64 = base64Data;
  if (match) {
    mimeType = match[1];
    rawBase64 = match[2];
  }
  const ext = mimeType.split('/')[1] || 'jpg';
  const filename = customFilename || `ocr_photo_${Date.now()}.${ext}`;
  const buffer = Buffer.from(rawBase64, 'base64');

  // Step 1: Notion file_upload 세션 생성
  const createRes = await fetch('https://api.notion.com/v1/file_uploads', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.NOTION_API_KEY}`,
      'Content-Type': 'application/json',
      'Notion-Version': '2022-06-28',
    },
    body: JSON.stringify({
      filename,
      content_type: mimeType,
    }),
  });

  if (!createRes.ok) {
    const errText = await createRes.text();
    throw new Error(`노션 파일 업로드 세션 생성 실패 (${createRes.status}): ${errText}`);
  }

  const uploadObj = await createRes.json();
  if (!uploadObj.upload_url || !uploadObj.id) {
    throw new Error(`노션 파일 업로드 URL 또는 ID 누락: ${JSON.stringify(uploadObj)}`);
  }

  // Step 2: 바이너리 전송 (multipart/form-data)
  const formData = new FormData();
  const blob = new Blob([buffer], { type: mimeType });
  formData.append('file', blob, filename);

  const sendRes = await fetch(uploadObj.upload_url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.NOTION_API_KEY}`,
      'Notion-Version': '2022-06-28',
    },
    body: formData,
  });

  if (!sendRes.ok) {
    const errText = await sendRes.text();
    throw new Error(`노션 파일 바이너리 전송 실패 (${sendRes.status}): ${errText}`);
  }

  return uploadObj.id;
}

/**
 * 노션 데이터베이스 전체 페이지를 안전하게 순회 조회하는 공용 헬퍼 (100건 제한 해제, 최대 20페이지 상한)
 */
export async function queryAllNotionDatabase(
  params: Parameters<typeof notion.databases.query>[0],
  maxPages = 20
): Promise<any[]> {
  const results: any[] = [];
  let cursor: string | undefined = undefined;
  let pageCount = 0;

  while (pageCount < maxPages) {
    const res: any = await notion.databases.query({
      ...params,
      page_size: params.page_size || 100,
      ...(cursor ? { start_cursor: cursor } : {}),
    });
    if (Array.isArray(res.results)) {
      results.push(...res.results);
    }
    if (!res.has_more || !res.next_cursor) {
      break;
    }
    cursor = res.next_cursor;
    pageCount += 1;
  }

  return results;
}

/**
 * 특정 학급 소속 도서만 노션 필터로 전체 페이지네이션 조회 (속성명 차이 시 전체 조회 후 안전 필터링 폴백)
 */
export async function queryBooksByClassFilter(classId: string): Promise<any[]> {
  if (!BOOK_DB_ID || !classId) return [];
  const sorts: any[] = [{ timestamp: 'created_time', direction: 'descending' }];

  try {
    return await queryAllNotionDatabase({
      database_id: BOOK_DB_ID,
      filter: {
        property: '소속학급',
        relation: { contains: classId },
      },
      sorts,
    });
  } catch (err: any) {
    console.warn('학급 도서 필터 조회 폴백(전체 조회 후 학급 필터):', err?.message || err);
    const allBooks = await queryAllNotionDatabase({
      database_id: BOOK_DB_ID,
      sorts,
    });
    return allBooks.filter((page: any) => {
      const rel = page?.properties?.['소속학급']?.relation || page?.properties?.['학급']?.relation || [];
      return rel.some((r: any) => r?.id === classId);
    });
  }
}

/**
 * 관련 책 ID 배열 기준으로 일지/문장수집 DB를 80개 청크 단위 + 전체 페이지네이션으로 누락 없이 조회
 */
export async function queryNotionByRelatedBookIds(
  databaseId: string,
  bookIds: string[],
  sorts?: any[]
): Promise<any[]> {
  if (!databaseId) return [];
  const uniqueIds = Array.from(new Set(bookIds.map((id) => String(id || '').trim()).filter(Boolean)));
  if (uniqueIds.length === 0) return [];

  const CHUNK_SIZE = 80;
  const dedupMap = new Map<string, any>();

  for (let i = 0; i < uniqueIds.length; i += CHUNK_SIZE) {
    const chunk = uniqueIds.slice(i, i + CHUNK_SIZE);
    const filter: any =
      chunk.length === 1
        ? { property: '관련 책', relation: { contains: chunk[0] } }
        : {
            or: chunk.map((id) => ({
              property: '관련 책',
              relation: { contains: id },
            })),
          };

    const chunkResults = await queryAllNotionDatabase({
      database_id: databaseId,
      filter,
      ...(sorts && sorts.length > 0 ? { sorts } : {}),
    });

    chunkResults.forEach((page: any) => {
      if (page?.id && !dedupMap.has(page.id)) {
        dedupMap.set(page.id, page);
      }
    });
  }

  return Array.from(dedupMap.values());
}

/**
 * 노션 페이지 본문 블록을 끝까지(100개 제한 해제) 순회 조회하는 공용 헬퍼
 */
export async function listAllNotionBlocks(blockId: string, maxPages = 10): Promise<any[]> {
  if (!blockId) return [];
  const results: any[] = [];
  let cursor: string | undefined = undefined;
  let pageCount = 0;

  while (pageCount < maxPages) {
    const res: any = await notion.blocks.children.list({
      block_id: blockId,
      page_size: 100,
      ...(cursor ? { start_cursor: cursor } : {}),
    });
    if (Array.isArray(res.results)) {
      results.push(...res.results);
    }
    if (!res.has_more || !res.next_cursor) {
      break;
    }
    cursor = res.next_cursor;
    pageCount += 1;
  }

  return results;
}

const ensuredVisibilityDbs = new Set<string>();

/**
 * 지정한 노션 DB(독서일지/문장수집)에 '공개범위' Select 속성이 없으면 1회 안전하게 추가
 */
export async function ensureVisibilityProperty(databaseId: string): Promise<void> {
  if (!databaseId || ensuredVisibilityDbs.has(databaseId)) return;
  try {
    await notion.databases.update({
      database_id: databaseId,
      properties: {
        '공개범위': {
          select: {
            options: [
              { name: '나만 보기', color: 'gray' },
              { name: '담당 교사와 공유', color: 'orange' },
              { name: '학급 공유', color: 'green' },
            ],
          },
        },
      },
    });
    ensuredVisibilityDbs.add(databaseId);
  } catch (err: any) {
    console.warn(`공개범위 속성 자동 추가 건너뜀(${databaseId}):`, err?.message || err);
  }
}

const ensuredFeedbackDbs = new Set<string>();

/**
 * 지정한 노션 DB(독서일지/문장수집)에 '교사피드백', '독서질문', '학생답변' 텍스트 속성이 없으면 1회 안전하게 추가
 */
export async function ensureFeedbackProperties(databaseId: string): Promise<void> {
  if (!databaseId || ensuredFeedbackDbs.has(databaseId)) return;
  try {
    await notion.databases.update({
      database_id: databaseId,
      properties: {
        '교사피드백': { rich_text: {} },
        '독서질문': { rich_text: {} },
        '학생답변': { rich_text: {} },
      },
    });
    ensuredFeedbackDbs.add(databaseId);
  } catch (err: any) {
    console.warn(`피드백 속성 자동 추가 건너뜀(${databaseId}):`, err?.message || err);
  }
}
