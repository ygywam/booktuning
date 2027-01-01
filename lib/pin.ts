import crypto from 'crypto';

const SCRYPT_PREFIX = 'scrypt$';
const KEY_LENGTH = 32;

// 저장된 PIN 값이 이미 scrypt 해시 형식인지 확인
export function isHashedPin(stored?: string | null): boolean {
  if (!stored) return false;
  return String(stored).startsWith(SCRYPT_PREFIX);
}

// 16바이트 랜덤 salt 기반 scrypt 단방향 해시 생성
export function hashPin(rawPin: string): string {
  const cleanPin = String(rawPin || '').trim();
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(cleanPin, salt, KEY_LENGTH).toString('hex');
  return `${SCRYPT_PREFIX}${salt}$${derived}`;
}

// PIN 검증 (신규 scrypt 해시 + 구버전 평문 하위 호환 지원)
export function verifyPin(rawPin: string, stored?: string | null): boolean {
  const cleanPin = String(rawPin || '').trim();
  const storedStr = String(stored || '').trim();
  if (!cleanPin || !storedStr) return false;

  if (isHashedPin(storedStr)) {
    const parts = storedStr.split('$');
    if (parts.length !== 3) return false;
    const [, salt, hexHash] = parts;
    if (!salt || !hexHash) return false;

    try {
      const derived = crypto.scryptSync(cleanPin, salt, KEY_LENGTH);
      const expected = Buffer.from(hexHash, 'hex');
      if (derived.length !== expected.length) return false;
      return crypto.timingSafeEqual(derived, expected);
    } catch {
      return false;
    }
  }

  // 구버전 평문 PIN 하위 호환 (로그인 성공 시 호출측에서 즉시 해시로 업그레이드)
  const a = Buffer.from(cleanPin, 'utf8');
  const b = Buffer.from(storedStr, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}
