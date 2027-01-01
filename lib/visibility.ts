import { RecordVisibility } from './types';

export const VISIBILITY_OPTIONS: RecordVisibility[] = ['private', 'teacher', 'class'];

export const VISIBILITY_LABELS: Record<RecordVisibility, string> = {
  private: '나만 보기',
  teacher: '담당 교사와 공유',
  class: '학급 공유',
};

export const VISIBILITY_BADGES: Record<
  RecordVisibility,
  { label: string; shortLabel: string; emoji: string; className: string }
> = {
  private: {
    label: '나만 보기',
    shortLabel: '나만 보기',
    emoji: '🔒',
    className: 'bg-stone-100 text-stone-600 border-stone-300',
  },
  teacher: {
    label: '담당 교사와 공유',
    shortLabel: '교사 공유',
    emoji: '👩‍🏫',
    className: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  class: {
    label: '학급 공유',
    shortLabel: '학급 공유',
    emoji: '🏫',
    className: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  },
};

export function normalizeVisibilityInput(
  val?: string | null,
  fallback: RecordVisibility = 'teacher'
): RecordVisibility {
  const clean = String(val || '').trim();
  if (!clean) return fallback;
  if (clean === 'private' || clean === '나만 보기' || clean === '비공개') return 'private';
  if (clean === 'teacher' || clean === '담당 교사와 공유' || clean === '교사 공유') return 'teacher';
  if (clean === 'class' || clean === '학급 공유' || clean === '전체 공유') return 'class';
  return fallback;
}

// 기존 빈 값의 보수적 기본값 결정: 학급/학생 기록은 '담당 교사와 공유', 교사 모임은 '학급 공유'
export function resolveRecordVisibility(
  rawNotionValue?: string | null,
  isClassScoped = true
): RecordVisibility {
  const fallback: RecordVisibility = isClassScoped ? 'teacher' : 'class';
  return normalizeVisibilityInput(rawNotionValue, fallback);
}

// 서버·클라이언트 공용 공개 범위 열람 권한 판별
export function canViewRecordByVisibility(params: {
  visibility: RecordVisibility;
  isOwner: boolean;
  isManagingTeacher: boolean;
  isSameClassPeer: boolean;
  isTeacherLoungeViewer: boolean;
}): boolean {
  const { visibility, isOwner, isManagingTeacher, isSameClassPeer, isTeacherLoungeViewer } = params;
  if (visibility === 'private') return isOwner;
  if (visibility === 'teacher') return isOwner || isManagingTeacher;
  return isOwner || isManagingTeacher || isSameClassPeer || isTeacherLoungeViewer;
}

export function formatReportVisibilityMarker(v: RecordVisibility): string {
  return `[공개:${VISIBILITY_LABELS[v]}]`;
}

export function parseReportVisibilityMarker(
  headingText: string,
  isClassScoped: boolean
): RecordVisibility {
  const text = String(headingText || '');
  if (text.includes('[공개:나만 보기]')) return 'private';
  if (text.includes('[공개:담당 교사와 공유]')) return 'teacher';
  if (text.includes('[공개:학급 공유]')) return 'class';
  return resolveRecordVisibility(null, isClassScoped);
}
