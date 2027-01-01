import { RecordVisibility } from './types';

export interface DashboardStudentInput {
  id: string;
  name: string;
  studentNumber: string;
  rawNick: string;
}

export interface DashboardBookInput {
  id: string;
  title: string;
  userId?: string;
  nickname?: string;
}

export interface DashboardRecordInput {
  id: string;
  type: 'log' | 'insight';
  bookId: string;
  userId?: string;
  nickname?: string;
  date: string;
  visibility: RecordVisibility;
  likedUsers?: string[];
  teacherFeedback?: string;
}

export interface StudentDashboardRow {
  id: string;
  name: string;
  studentNumber: string;
  booksCount: number;
  logCount: number;
  insightCount: number;
  totalRecords: number;
  lastRecordDate: string | null;
  daysSinceLastRecord: number | null;
  latestBookId: string | null;
  latestBookTitle: string | null;
  needsFirstRecord: boolean;
  needsFeedback: boolean;
  unreviewedCount: number;
}

export interface TeacherDashboardSummary {
  totalStudents: number;
  activeStudents: number;
  needsFirstRecordCount: number;
  needsFeedbackCount: number;
  totalLogs: number;
  totalInsights: number;
}

export interface TeacherDashboardData {
  summary: TeacherDashboardSummary;
  students: StudentDashboardRow[];
}

function normalizeDate(raw?: string | null): string {
  const s = String(raw || '').trim().replace(/\./g, '-').slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : '';
}

function calcDaysAgo(dateStr: string, todayStr: string): number | null {
  if (!dateStr || !todayStr) return null;
  const d = new Date(`${dateStr}T00:00:00Z`).getTime();
  const t = new Date(`${todayStr}T00:00:00Z`).getTime();
  if (Number.isNaN(d) || Number.isNaN(t)) return null;
  return Math.max(0, Math.floor((t - d) / (1000 * 60 * 60 * 24)));
}

function matchesStudent(
  item: { userId?: string; nickname?: string },
  student: DashboardStudentInput
): boolean {
  if (item.userId && item.userId === student.id) return true;
  const nick = (item.nickname || '').trim();
  if (!nick) return false;
  return nick === student.name.trim() || nick === student.rawNick.trim();
}

export function buildTeacherDashboard(params: {
  students: DashboardStudentInput[];
  books: DashboardBookInput[];
  logs: DashboardRecordInput[];
  insights: DashboardRecordInput[];
  teacherNickname: string;
  todayStr?: string;
}): TeacherDashboardData {
  const { students, books, logs, insights, teacherNickname } = params;
  const todayStr = params.todayStr || new Date().toISOString().split('T')[0];
  const teacherNick = (teacherNickname || '').trim();

  const bookMap = new Map<string, DashboardBookInput>();
  books.forEach((b) => bookMap.set(b.id, b));

  // '나만 보기(private)' 기록은 담당 교사 열람 불가 원칙(4단계)에 따라 집계에서 제외
  const visibleRecords = [...logs, ...insights].filter((r) => r.visibility !== 'private');

  let totalLogs = 0;
  let totalInsights = 0;
  let activeStudents = 0;
  let needsFirstRecordCount = 0;
  let needsFeedbackCount = 0;

  const rows: StudentDashboardRow[] = students.map((student) => {
    const myBooks = books.filter((b) => matchesStudent(b, student));
    const myRecords = visibleRecords.filter((r) => matchesStudent(r, student));

    let logCount = 0;
    let insightCount = 0;
    let unreviewedCount = 0;
    let lastRecordDate = '';
    let latestBookId: string | null = null;

    myRecords.forEach((rec) => {
      if (rec.type === 'log') logCount += 1;
      else insightCount += 1;

      const hasFeedback = Boolean(rec.teacherFeedback && rec.teacherFeedback.trim().length > 0);
      const hasTeacherLike = Boolean(
        teacherNick && Array.isArray(rec.likedUsers) && rec.likedUsers.includes(teacherNick)
      );
      if (!hasFeedback && !hasTeacherLike) {
        unreviewedCount += 1;
      }

      const d = normalizeDate(rec.date);
      if (d && (!lastRecordDate || d > lastRecordDate)) {
        lastRecordDate = d;
        latestBookId = rec.bookId || null;
      } else if (!latestBookId && rec.bookId) {
        latestBookId = rec.bookId;
      }
    });

    if (!latestBookId && myBooks.length > 0) {
      latestBookId = myBooks[0].id;
    }

    const totalRecords = logCount + insightCount;
    const needsFirstRecord = totalRecords === 0;
    const needsFeedback = totalRecords > 0 && unreviewedCount > 0;

    totalLogs += logCount;
    totalInsights += insightCount;
    if (!needsFirstRecord) activeStudents += 1;
    if (needsFirstRecord) needsFirstRecordCount += 1;
    if (needsFeedback) needsFeedbackCount += 1;

    return {
      id: student.id,
      name: student.name,
      studentNumber: student.studentNumber,
      booksCount: myBooks.length,
      logCount,
      insightCount,
      totalRecords,
      lastRecordDate: lastRecordDate || null,
      daysSinceLastRecord: lastRecordDate ? calcDaysAgo(lastRecordDate, todayStr) : null,
      latestBookId,
      latestBookTitle: latestBookId ? bookMap.get(latestBookId)?.title || null : null,
      needsFirstRecord,
      needsFeedback,
      unreviewedCount,
    };
  });

  // 첫 기록 필요 -> 피드백 필요 -> 학번 순 정렬
  rows.sort((a, b) => {
    if (a.needsFirstRecord !== b.needsFirstRecord) return a.needsFirstRecord ? -1 : 1;
    if (a.needsFeedback !== b.needsFeedback) return a.needsFeedback ? -1 : 1;
    return (a.studentNumber || '').localeCompare(b.studentNumber || '');
  });

  return {
    summary: {
      totalStudents: students.length,
      activeStudents,
      needsFirstRecordCount,
      needsFeedbackCount,
      totalLogs,
      totalInsights,
    },
    students: rows,
  };
}
