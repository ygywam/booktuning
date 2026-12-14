import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

// 1. 국립중앙도서관(NL) 쪽수 자동 파싱 헬퍼
async function fetchTotalPagesFromNL(isbn: string, nlKey?: string): Promise<number> {
  if (!isbn || !nlKey) return 0;
  const cleanIsbn = String(isbn).replace(/[^0-9X]/gi, '').trim();
  if (!cleanIsbn) return 0;

  try {
    const url = `https://www.nl.go.kr/seoji/SearchApi.do?cert_key=${encodeURIComponent(nlKey)}&result_style=json&page_no=1&page_size=5&isbn=${encodeURIComponent(cleanIsbn)}`;
    const res = await fetch(url, {
      signal: AbortSignal.timeout(3500),
      next: { revalidate: 3600 },
    });
    if (!res.ok) return 0;

    const data = await res.json();
    const docs = data.docs || data.item || [];

    for (let i = 0; i < docs.length; i++) {
      const pageStr = docs[i].PAGE || docs[i].page || '';
      if (pageStr) {
        const numbers = String(pageStr).match(/\d+/g);
        if (numbers && numbers.length > 0) {
          const numList = numbers.map(Number).filter((n) => n >= 5);
          if (numList.length > 0) return Math.max(...numList);
          return parseInt(numbers[0], 10);
        }
      }
    }
  } catch (e) {
    console.warn('국립중앙도서관 쪽수 조회 건너뜀:', e);
  }
  return 0;
}

// 2. 도서관 정보나루(Data4Library) + 국립중앙도서관(NL) 하이브리드 도서 검색
async function fetchDetailFromData4Library(isbn13: string, authKey: string): Promise<{ description: string; coverUrl: string }> {
  if (!isbn13 || !authKey) return { description: '', coverUrl: '' };
  try {
    const url = `http://data4library.kr/api/srchDtlList?authKey=${encodeURIComponent(authKey)}&isbn13=${encodeURIComponent(isbn13)}&loaninfoYN=N&format=json`;
    const res = await fetch(url, {
      signal: AbortSignal.timeout(3500),
      next: { revalidate: 3600 },
    });
    if (!res.ok) return { description: '', coverUrl: '' };
    const data = await res.json();
    const book = data?.response?.detail?.[0]?.book;
    return {
      description: String(book?.description || '').trim(),
      coverUrl: String(book?.bookImageURL || '').trim(),
    };
  } catch {
    return { description: '', coverUrl: '' };
  }
}

// srchBooks 단일 파라미터 호출 헬퍼 (keyword가 아닌 title/author 기준 검색 지원)
async function fetchData4LibraryBooks(
  paramName: 'isbn13' | 'title' | 'author' | 'keyword',
  value: string,
  authKey: string,
  pageSize = 10
): Promise<any[]> {
  const url = `http://data4library.kr/api/srchBooks?authKey=${encodeURIComponent(authKey)}&${paramName}=${encodeURIComponent(value)}&pageNo=1&pageSize=${pageSize}&format=json`;
  const res = await fetch(url, {
    signal: AbortSignal.timeout(5000),
  });
  if (!res.ok) throw new Error(`도서관 정보나루 API 통신 에러 (${res.status})`);

  const data = await res.json();
  if (data?.response?.error) {
    throw new Error(`도서관 정보나루 API 오류: ${data.response.error}`);
  }

  return Array.isArray(data?.response?.docs) ? data.response.docs : [];
}

async function searchData4Library(query: string, authKey: string, nlKey?: string) {
  const trimmedQuery = query.trim();
  const isIsbn = /^[0-9Xx-]{10,17}$/.test(trimmedQuery.replace(/\s/g, ''));
  const cleanQuery = trimmedQuery.replace(/-/g, '').trim();

  let rawDocs: any[] = [];

  if (isIsbn) {
    rawDocs = await fetchData4LibraryBooks('isbn13', cleanQuery, authKey, 10);
  } else {
    // 제목(title) + 저자(author)를 병렬 조회하여 제목 우선 병합 및 중복 제거
    const [titleResult, authorResult] = await Promise.allSettled([
      fetchData4LibraryBooks('title', trimmedQuery, authKey, 10),
      fetchData4LibraryBooks('author', trimmedQuery, authKey, 5),
    ]);

    if (titleResult.status === 'rejected' && authorResult.status === 'rejected') {
      throw titleResult.reason;
    }

    const titleDocs = titleResult.status === 'fulfilled' ? titleResult.value : [];
    const authorDocs = authorResult.status === 'fulfilled' ? authorResult.value : [];

    const seen = new Set<string>();
    const mergedDocs: any[] = [];
    for (const entry of [...titleDocs, ...authorDocs]) {
      const item = entry?.doc || entry || {};
      const isbn13 = String(item.isbn13 || '').replace(/[^0-9X]/gi, '').trim();
      const dedupKey = isbn13 || `${String(item.bookname || '').trim()}|${String(item.authors || '').trim()}`;
      if (!dedupKey || seen.has(dedupKey)) continue;
      seen.add(dedupKey);
      mergedDocs.push(entry);
      if (mergedDocs.length >= 10) break;
    }

    // 제목/저자 결과가 모두 0건인 경우에만 keyword 검색으로 폴백
    if (mergedDocs.length === 0) {
      rawDocs = await fetchData4LibraryBooks('keyword', trimmedQuery, authKey, 10);
    } else {
      rawDocs = mergedDocs;
    }
  }

  return Promise.all(
    rawDocs.map(async (entry: any) => {
      const item = entry?.doc || entry || {};
      const isbn13 = String(item.isbn13 || '').replace(/[^0-9X]/gi, '').trim();

      // srchDtlList(책소개 보강)와 국립중앙도서관(쪽수 보강)을 병렬로 안전 조회
      const [detail, totalPages] = await Promise.all([
        isbn13 ? fetchDetailFromData4Library(isbn13, authKey) : Promise.resolve({ description: '', coverUrl: '' }),
        isbn13 && nlKey ? fetchTotalPagesFromNL(isbn13, nlKey) : Promise.resolve(0),
      ]);

      return {
        externalId: isbn13 || String(item.bookDtlUrl || item.bookname || ''),
        isbn: isbn13,
        title: String(item.bookname || '').trim(),
        author: String(item.authors || '').trim(),
        publisher: String(item.publisher || '').trim(),
        totalPages,
        coverUrl: detail.coverUrl || String(item.bookImageURL || '').trim(),
        source: '도서관 정보나루 + 국립중앙도서관',
        description: detail.description || '',
      };
    })
  );
}

// 3. 알라딘 도서 검색 (상세 LookUp 연동으로 쪽수 100% 자동 제공)
async function searchAladin(query: string, aladinKey: string, nlKey?: string) {
  const isIsbn = /^[0-9Xx-]{10,17}$/.test(query.replace(/\s/g, ''));
  const cleanQuery = query.replace(/-/g, '');
  const url = isIsbn
    ? `https://www.aladin.co.kr/ttb/api/ItemLookUp.aspx?ttbkey=${aladinKey}&itemIdType=ISBN13&ItemId=${encodeURIComponent(cleanQuery)}&output=js&Version=20131101&Cover=Big&SubInfo=BookPage`
    : `https://www.aladin.co.kr/ttb/api/ItemSearch.aspx?ttbkey=${aladinKey}&Query=${encodeURIComponent(query)}&QueryType=Title&maxResults=8&start=1&output=js&Version=20131101&Cover=Big`;

  const res = await fetch(url, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
      Referer: 'https://aladin.co.kr',
    },
  });
  if (!res.ok) throw new Error(`알라딘 통신 에러 (${res.status})`);

  let resText = await res.text();
  resText = resText.trim();
  if (resText.endsWith(';')) resText = resText.slice(0, -1);

  if (resText.includes('<!DOCTYPE') || resText.includes('<html')) {
    throw new Error('알라딘 방화벽 차단 응답입니다. 네이버나 카카오 API로 검색해 보세요.');
  }

  const data = JSON.parse(resText);
  if (data.errorCode) throw new Error(`알라딘 에러: ${data.errorMessage}`);

  const rawItems = data.item || [];

  return Promise.all(
    rawItems.map(async (item: any) => {
      let totalPages = item.subInfo?.itemPage || item.subInfo?.bookPage || 0;
      const firstIsbn = item.isbn13 || item.isbn || '';

      // ItemSearch로 검색한 경우 상세 LookUp을 병렬 호출해 정확한 쪽수(itemPage) 추출
      if (!totalPages && (item.itemId || firstIsbn)) {
        try {
          const lookupId = item.itemId || firstIsbn;
          const idType = item.itemId ? 'ItemId' : 'ISBN13';
          const lookUpUrl = `https://www.aladin.co.kr/ttb/api/ItemLookUp.aspx?ttbkey=${aladinKey}&itemIdType=${idType}&ItemId=${encodeURIComponent(lookupId)}&output=js&Version=20131101&Cover=Big&SubInfo=BookPage`;
          const lRes = await fetch(lookUpUrl, { headers: { Referer: 'https://aladin.co.kr' } });
          if (lRes.ok) {
            let lText = await lRes.text();
            lText = lText.trim();
            if (lText.endsWith(';')) lText = lText.slice(0, -1);
            const lData = JSON.parse(lText);
            const detailItem = lData.item?.[0];
            if (detailItem?.subInfo?.itemPage || detailItem?.subInfo?.bookPage) {
              totalPages = Number(detailItem.subInfo.itemPage || detailItem.subInfo.bookPage);
            }
          }
        } catch (e) {
          // ignore lookup error
        }
      }

      // 여전히 쪽수가 0이면 국립중앙도서관 쪽수 조회 폴백
      if (!totalPages && firstIsbn && nlKey) {
        totalPages = await fetchTotalPagesFromNL(firstIsbn, nlKey);
      }

      return {
        externalId: String(item.itemId || ''),
        isbn: firstIsbn,
        title: item.title || '',
        author: item.author || '',
        publisher: item.publisher || '',
        totalPages,
        coverUrl: (item.cover || '').replace('http://', 'https://'),
        source: 'Aladin API',
        description: item.description || '',
      };
    })
  );
}

// 4. 네이버 도서 검색 (고화질 표지)
async function searchNaver(query: string, clientId: string, clientSecret: string, nlKey?: string) {
  const isIsbn = /^[0-9Xx-]{10,17}$/.test(query.replace(/\s/g, ''));
  const cleanQuery = query.replace(/-/g, '');
  const url = isIsbn
    ? `https://openapi.naver.com/v1/search/book_adv.json?d_isbn=${encodeURIComponent(cleanQuery)}`
    : `https://openapi.naver.com/v1/search/book.json?query=${encodeURIComponent(query)}&display=10`;

  const res = await fetch(url, {
    headers: {
      'X-Naver-Client-Id': clientId,
      'X-Naver-Client-Secret': clientSecret,
    },
  });
  if (!res.ok) throw new Error(`네이버 API 통신 에러 (${res.status})`);

  const data = await res.json();
  const rawItems = data.items || [];

  return Promise.all(
    rawItems.map(async (item: any) => {
      const cleanTitle = (item.title || '').replace(/(<([^>]+)>)/gi, '');
      const cleanAuthor = (item.author || '').replace(/(<([^>]+)>)/gi, '');
      const cleanDesc = (item.description || '').replace(/(<([^>]+)>)/gi, '');
      const firstIsbn = item.isbn || '';
      let totalPages = 0;
      if (firstIsbn && nlKey) {
        totalPages = await fetchTotalPagesFromNL(firstIsbn, nlKey);
      }
      return {
        externalId: firstIsbn,
        isbn: firstIsbn,
        title: cleanTitle,
        author: cleanAuthor,
        publisher: item.publisher || '',
        totalPages,
        coverUrl: item.image || '',
        source: '네이버 API',
        description: cleanDesc,
      };
    })
  );
}

// 메인 GET 핸들러
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const query = searchParams.get('query');
  const type = searchParams.get('type') || 'data4library'; // data4library, aladin, naver

  if (!query) {
    return NextResponse.json({ ok: false, error: '검색어를 입력해 주세요.' }, { status: 400 });
  }

  const data4libraryKey = process.env.DATA4LIBRARY_API_KEY;
  const aladinKey = process.env.ALADIN_API_KEY;
  const naverId = process.env.NAVER_CLIENT_ID;
  const naverSecret = process.env.NAVER_CLIENT_SECRET;
  const nlKey = process.env.NL_API_KEY;

  try {
    let books: any[] = [];

    if (type === 'aladin') {
      if (!aladinKey) {
        return NextResponse.json({ ok: false, error: 'ALADIN_API_KEY 환경변수가 설정되지 않았습니다.' }, { status: 400 });
      }
      books = await searchAladin(query, aladinKey, nlKey);
    } else if (type === 'naver') {
      if (!naverId || !naverSecret) {
        return NextResponse.json({ ok: false, error: 'NAVER_CLIENT_ID 또는 NAVER_CLIENT_SECRET 환경변수가 설정되지 않았습니다.' }, { status: 400 });
      }
      books = await searchNaver(query, naverId, naverSecret, nlKey);
    } else {
      // 기본값: 도서관 정보나루(srchBooks·srchDtlList) + 국립중앙도서관(NL) 쪽수 하이브리드
      if (!data4libraryKey) {
        return NextResponse.json({ ok: false, error: 'DATA4LIBRARY_API_KEY 환경변수가 설정되지 않았습니다.' }, { status: 400 });
      }
      books = await searchData4Library(query, data4libraryKey, nlKey);
    }

    return NextResponse.json({ ok: true, books });
  } catch (error: any) {
    console.error('도서 검색 오류:', error);
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }
}
