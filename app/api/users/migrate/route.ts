import { NextResponse } from 'next/server';
import { notion, USER_DB_ID, BOOK_DB_ID, LOG_DB_ID, INSIGHT_DB_ID, queryAllNotionDatabase } from '../../../../lib/notion';
import { getSessionFromRequest } from '../../../../lib/session';

export const dynamic = 'force-dynamic';

// 기존 노션 데이터의 '기록자' 텍스트를 읽어 사용자 DB에 생성하고 관계형으로 연결하는 원클릭 마이그레이션
export async function POST() {
  const session = getSessionFromRequest();
  if (!session) {
    return NextResponse.json({ ok: false, error: '로그인이 필요합니다.' }, { status: 401 });
  }
  if (session.role !== 'teacher') {
    return NextResponse.json({ ok: false, error: '교사 권한이 필요합니다.' }, { status: 403 });
  }

  try {
    if (!USER_DB_ID) {
      return NextResponse.json({
        ok: false,
        error: 'NOTION_USER_DB_ID가 설정되어 있지 않습니다.',
      }, { status: 400 });
    }

    const report = {
      usersCreated: 0,
      booksLinked: 0,
      logsLinked: 0,
      insightsLinked: 0,
    };

    // 1. 기존 등록된 사용자 목록 확보 (전체 페이지네이션)
    const userResults = await queryAllNotionDatabase({ database_id: USER_DB_ID });
    const userMap: { [nick: string]: string } = {}; // 닉네임 -> 사용자 페이지 ID

    userResults.forEach((page: any) => {
      const nick = page.properties['닉네임']?.title[0]?.plain_text?.trim();
      if (nick) userMap[nick] = page.id;
    });

    // 헬퍼: 닉네임으로 사용자 ID를 가져오거나 없으면 새로 생성
    const getOrCreateUserId = async (rawNick: string) => {
      const nick = (rawNick || '기록조율사').trim();
      if (userMap[nick]) return userMap[nick];

      const newPage = await notion.pages.create({
        parent: { database_id: USER_DB_ID },
        properties: {
          '닉네임': { title: [{ text: { content: nick } }] },
          'PIN': { rich_text: [{ text: { content: '0000' } }] },
        },
      });
      userMap[nick] = newPage.id;
      report.usersCreated++;
      return newPage.id;
    };

    // 헬퍼: 페이지에 사용자 relation 연결 (프로퍼티 이름 자동 감지)
    const linkUserToPage = async (page: any, userId: string) => {
      const props = page.properties;
      const relPropName = props['[북튜닝] 사용자 DB'] ? '[북튜닝] 사용자 DB' : (props['사용자'] ? '사용자' : null);
      if (!relPropName) return false;

      const currentRel = props[relPropName]?.relation || [];
      if (currentRel.length === 0) {
        await notion.pages.update({
          page_id: page.id,
          properties: {
            [relPropName]: { relation: [{ id: userId }] },
          },
        });
        return true;
      }
      return false;
    };

    // 2. 도서 DB 순회 및 관계형 연결 (전체 페이지네이션)
    if (BOOK_DB_ID) {
      const booksResults = await queryAllNotionDatabase({ database_id: BOOK_DB_ID });
      for (const page of booksResults as any[]) {
        const nick = page.properties['기록자']?.rich_text[0]?.plain_text || '기록조율사';
        const userId = await getOrCreateUserId(nick);
        try {
          const linked = await linkUserToPage(page, userId);
          if (linked) report.booksLinked++;
        } catch (e) {
          console.warn(`도서(${page.id}) 관계형 연결 건너뜀:`, e);
        }
      }
    }

    // 3. 독서일지 DB 순회 및 관계형 연결 (전체 페이지네이션)
    if (LOG_DB_ID) {
      const logsResults = await queryAllNotionDatabase({ database_id: LOG_DB_ID });
      for (const page of logsResults as any[]) {
        const nick = page.properties['기록자']?.rich_text[0]?.plain_text || '기록조율사';
        const userId = await getOrCreateUserId(nick);
        try {
          const linked = await linkUserToPage(page, userId);
          if (linked) report.logsLinked++;
        } catch (e) {
          console.warn(`독서일지(${page.id}) 관계형 연결 건너뜀:`, e);
        }
      }
    }

    // 4. 문장수집 DB 순회 및 관계형 연결 (전체 페이지네이션)
    if (INSIGHT_DB_ID) {
      const insightsResults = await queryAllNotionDatabase({ database_id: INSIGHT_DB_ID });
      for (const page of insightsResults as any[]) {
        const nick = page.properties['기록자']?.rich_text[0]?.plain_text || '기록조율사';
        const userId = await getOrCreateUserId(nick);
        try {
          const linked = await linkUserToPage(page, userId);
          if (linked) report.insightsLinked++;
        } catch (e) {
          console.warn(`문장수집(${page.id}) 관계형 연결 건너뜀:`, e);
        }
      }
    }

    return NextResponse.json({
      ok: true,
      message: '기존 데이터의 사용자 관계형 자동 연결이 완료되었습니다!',
      report,
    });
  } catch (error: any) {
    console.error('마이그레이션 실패:', error);
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }
}
