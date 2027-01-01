import crypto from 'crypto';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { notion, CLASS_DB_ID, USER_DB_ID } from './notion';

export const SESSION_COOKIE_NAME = 'bt_session';
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 14; // 14일

export interface SessionUser {
  id: string;
  nickname: string;
  role: 'student' | 'teacher';
  studentNumber?: string;
  classId?: string;
  className?: string;
  classCode?: string;
  exp: number;
}

export type SessionInput = Omit<SessionUser, 'exp'>;

// 서명용 시크릿 키 조회 (SESSION_SECRET 우선, 없으면 NOTION_API_KEY에서 파생)
function getSessionSecret(): string {
  const explicit = process.env.SESSION_SECRET?.trim();
  if (explicit) return explicit;

  const notionKey = process.env.NOTION_API_KEY?.trim();
  if (notionKey) {
    return crypto
      .createHmac('sha256', 'booktuning-session-v1')
      .update(notionKey)
      .digest('hex');
  }

  return 'booktuning-local-dev-secret-only';
}

function toBase64Url(input: string | Buffer): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

function fromBase64Url(input: string): string {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  return Buffer.from(padded + '='.repeat(padLen), 'base64').toString('utf8');
}

function signPayload(encodedPayload: string): string {
  return toBase64Url(
    crypto.createHmac('sha256', getSessionSecret()).update(encodedPayload).digest()
  );
}

// 서명된 세션 토큰 발급
export function createSessionToken(user: SessionInput): string {
  const payload: SessionUser = {
    id: String(user.id || '').trim(),
    nickname: String(user.nickname || '').trim(),
    role: user.role === 'teacher' ? 'teacher' : 'student',
    ...(user.studentNumber ? { studentNumber: String(user.studentNumber).trim() } : {}),
    ...(user.classId ? { classId: String(user.classId).trim() } : {}),
    ...(user.className ? { className: String(user.className).trim() } : {}),
    ...(user.classCode ? { classCode: String(user.classCode).trim() } : {}),
    exp: Math.floor(Date.now() / 1000) + SESSION_MAX_AGE_SECONDS,
  };

  const encoded = toBase64Url(JSON.stringify(payload));
  const signature = signPayload(encoded);
  return `${encoded}.${signature}`;
}

// 서명된 세션 토큰 검증
export function verifySessionToken(token?: string | null): SessionUser | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;

  const [encoded, providedSig] = parts;
  if (!encoded || !providedSig) return null;

  const expectedSig = signPayload(encoded);
  const a = Buffer.from(providedSig, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }

  try {
    const parsed = JSON.parse(fromBase64Url(encoded)) as Partial<SessionUser>;
    if (!parsed.id || !parsed.nickname || (parsed.role !== 'student' && parsed.role !== 'teacher')) {
      return null;
    }
    if (typeof parsed.exp !== 'number' || parsed.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return {
      id: parsed.id,
      nickname: parsed.nickname,
      role: parsed.role,
      ...(parsed.studentNumber ? { studentNumber: parsed.studentNumber } : {}),
      ...(parsed.classId ? { classId: parsed.classId } : {}),
      ...(parsed.className ? { className: parsed.className } : {}),
      ...(parsed.classCode ? { classCode: parsed.classCode } : {}),
      exp: parsed.exp,
    };
  } catch {
    return null;
  }
}

// 현재 요청 쿠키에서 로그인 세션 조회
export function getSessionFromRequest(): SessionUser | null {
  try {
    const cookieStore = cookies();
    const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    return verifySessionToken(token);
  } catch {
    return null;
  }
}

// 응답에 HttpOnly 세션 쿠키 부여
export function setSessionCookie(response: NextResponse, user: SessionInput): NextResponse {
  const token = createSessionToken(user);
  response.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
  return response;
}

// 응답에서 세션 쿠키 만료 삭제
export function clearSessionCookie(response: NextResponse): NextResponse {
  response.cookies.set(SESSION_COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 0,
  });
  return response;
}

// 교사가 해당 학급의 담당 교사인지 서버에서 검증
export async function isTeacherOfClass(teacherId: string, classId: string): Promise<boolean> {
  if (!teacherId || !classId) return false;
  if (!CLASS_DB_ID) return false;

  try {
    const classPage: any = await notion.pages.retrieve({ page_id: classId });
    if (!classPage || classPage.archived) return false;

    const teacherRel = classPage.properties?.['담당교사']?.relation || [];
    if (teacherRel.length > 0) {
      return teacherRel.some((r: any) => r?.id === teacherId);
    }

    // 담당교사 relation이 비어 있는 레거시 학급 폴백 확인
    if (USER_DB_ID) {
      const teacherPage: any = await notion.pages.retrieve({ page_id: teacherId });
      const userClassRel = teacherPage?.properties?.['소속학급']?.relation || [];
      return userClassRel.some((r: any) => r?.id === classId);
    }

    return false;
  } catch {
    return false;
  }
}

// 노션 페이지(도서·일지·문장) 소유자 여부 검증
export function isOwnerOfPage(props: any, session: SessionUser): boolean {
  if (!props || !session) return false;

  const userRel = props['사용자']?.relation || props['[북튜닝] 사용자 DB']?.relation || [];
  if (Array.isArray(userRel) && userRel.length > 0) {
    return userRel.some((r: any) => r?.id === session.id);
  }

  // relation이 없는 과거 데이터에 한해 기록자 텍스트 일치 확인
  const ownerText = (props['기록자']?.rich_text || [])
    .map((t: any) => t.plain_text)
    .join('')
    .trim();
  if (!ownerText) return false;
  return ownerText === session.nickname.trim();
}

// 도서 수정/삭제 관리 권한 검증 (본인 또는 해당 학급 담당 교사)
export async function canManageBookPage(bookProps: any, session: SessionUser): Promise<boolean> {
  if (isOwnerOfPage(bookProps, session)) return true;

  if (session.role === 'teacher') {
    const classRel = bookProps?.['소속학급']?.relation || bookProps?.['학급']?.relation || [];
    const bookClassId = classRel[0]?.id || '';
    if (bookClassId) {
      return isTeacherOfClass(session.id, bookClassId);
    }
  }

  return false;
}

// 도서 열람 권한 검증
export async function canReadBookPage(bookProps: any, session: SessionUser | null): Promise<boolean> {
  if (!bookProps) return false;

  const classRel = bookProps['소속학급']?.relation || bookProps['학급']?.relation || [];
  const bookClassId = classRel[0]?.id || '';

  // 특정 학급에 속한 도서
  if (bookClassId) {
    if (!session) return false;
    if (session.role === 'student') {
      return session.classId === bookClassId;
    }
    if (session.role === 'teacher') {
      return isTeacherOfClass(session.id, bookClassId);
    }
    return false;
  }

  // 학급 미소속(교사 모임) 도서: 학생은 접근 차단, 교사·둘러보기는 허용
  if (session?.role === 'student') return false;
  return true;
}
