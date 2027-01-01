'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { RefreshCw, Search, ArrowRight } from 'lucide-react';
import type { StudentDashboardRow, TeacherDashboardSummary } from '@/lib/teacherDashboard';

interface TeacherDashboardModalProps {
  isOpen: boolean;
  onClose: () => void;
  classId: string;
  className: string;
  onOpenBookById: (bookId: string) => void;
}

type FilterMode = 'all' | 'first' | 'feedback' | 'done';

const EMPTY_SUMMARY: TeacherDashboardSummary = {
  totalStudents: 0,
  activeStudents: 0,
  needsFirstRecordCount: 0,
  needsFeedbackCount: 0,
  totalLogs: 0,
  totalInsights: 0,
};

export default function TeacherDashboardModal({
  isOpen,
  onClose,
  classId,
  className,
  onOpenBookById,
}: TeacherDashboardModalProps) {
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [summary, setSummary] = useState<TeacherDashboardSummary>(EMPTY_SUMMARY);
  const [students, setStudents] = useState<StudentDashboardRow[]>([]);
  const [filterMode, setFilterMode] = useState<FilterMode>('all');
  const [keyword, setKeyword] = useState('');

  const fetchDashboard = async () => {
    if (!classId) return;
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await fetch(`/api/classes/dashboard?classId=${encodeURIComponent(classId)}`, {
        cache: 'no-store',
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setErrorMsg(data.error || '대시보드 데이터를 불러오지 못했습니다.');
        setSummary(EMPTY_SUMMARY);
        setStudents([]);
        return;
      }
      setSummary(data.summary || EMPTY_SUMMARY);
      setStudents(Array.isArray(data.students) ? data.students : []);
    } catch {
      setErrorMsg('대시보드 조회 중 통신 오류가 발생했습니다.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen && classId) {
      setFilterMode('all');
      setKeyword('');
      fetchDashboard();
    }
  }, [isOpen, classId]);

  const filteredStudents = useMemo(() => {
    const q = keyword.trim().toLowerCase();
    return students.filter((st) => {
      if (filterMode === 'first' && !st.needsFirstRecord) return false;
      if (filterMode === 'feedback' && !st.needsFeedback) return false;
      if (filterMode === 'done' && (st.needsFirstRecord || st.needsFeedback)) return false;
      if (q) {
        const hay = `${st.name} ${st.studentNumber}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [students, filterMode, keyword]);

  if (!isOpen) return null;

  return (
    <div className="modal">
      <div className="modal-backdrop" onClick={onClose} />
      <div className="modal-card" style={{ maxWidth: '760px' }}>
        <div className="section-title-row">
          <div>
            <h2>📊 {className} 독서 대시보드</h2>
            <p className="subtitle">학생별 기록 현황과 첫 기록·피드백이 필요한 학생을 한눈에 확인합니다.</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={fetchDashboard}
              disabled={loading}
              className="!bg-stone-100 hover:!bg-stone-200 !text-stone-700 !border !border-stone-300 text-xs font-bold py-1.5 px-2.5 rounded-lg inline-flex items-center gap-1 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>새로고침</span>
            </button>
            <button type="button" className="ghost-button text-xs" onClick={onClose}>
              닫기
            </button>
          </div>
        </div>

        <div className="space-y-4 max-h-[70vh] overflow-y-auto pr-1">
          {/* 상단 요약 카드 4종 */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <button
              type="button"
              onClick={() => setFilterMode('all')}
              className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                filterMode === 'all'
                  ? '!bg-stone-800 !text-white !border-stone-800'
                  : '!bg-stone-50 !text-stone-800 !border-stone-200 hover:!bg-stone-100'
              }`}
            >
              <div className="text-[11px] opacity-80">전체 학생</div>
              <div className="text-xl font-black mt-0.5">{summary.totalStudents}명</div>
            </button>
            <button
              type="button"
              onClick={() => setFilterMode('first')}
              className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                filterMode === 'first'
                  ? '!bg-rose-600 !text-white !border-rose-600'
                  : '!bg-rose-50 !text-rose-900 !border-rose-200 hover:!bg-rose-100'
              }`}
            >
              <div className="text-[11px] opacity-85">🌱 첫 기록 필요</div>
              <div className="text-xl font-black mt-0.5">{summary.needsFirstRecordCount}명</div>
            </button>
            <button
              type="button"
              onClick={() => setFilterMode('feedback')}
              className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                filterMode === 'feedback'
                  ? '!bg-amber-600 !text-white !border-amber-600'
                  : '!bg-amber-50 !text-amber-900 !border-amber-200 hover:!bg-amber-100'
              }`}
            >
              <div className="text-[11px] opacity-85">💬 피드백 필요</div>
              <div className="text-xl font-black mt-0.5">{summary.needsFeedbackCount}명</div>
            </button>
            <div className="p-3 rounded-xl border bg-emerald-50 text-emerald-900 border-emerald-200">
              <div className="text-[11px] opacity-85">📝 누적 일지 · 문장</div>
              <div className="text-xl font-black mt-0.5">
                {summary.totalLogs} · {summary.totalInsights}
              </div>
            </div>
          </div>

          {/* 필터 & 검색 바 */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 flex-wrap">
              {[
                { id: 'all', label: '전체' },
                { id: 'first', label: '첫 기록 필요' },
                { id: 'feedback', label: '피드백 필요' },
                { id: 'done', label: '확인 완료' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilterMode(tab.id as FilterMode)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer transition ${
                    filterMode === tab.id
                      ? '!bg-emerald-700 !text-white !border-emerald-700'
                      : '!bg-white !text-stone-600 !border-stone-300 hover:!bg-stone-50'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-stone-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                placeholder="학번·이름 검색"
                className="pl-8 pr-3 py-1.5 rounded-lg border border-stone-300 bg-white text-xs text-stone-800 w-40"
              />
            </div>
          </div>

          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 font-medium">
              {errorMsg}
            </div>
          )}

          {loading ? (
            <div className="p-8 text-center text-xs text-stone-500 animate-pulse">
              학급 독서 현황을 집계하는 중...
            </div>
          ) : filteredStudents.length === 0 ? (
            <div className="p-8 text-center rounded-xl bg-stone-50 border border-dashed border-stone-300 text-xs text-stone-500">
              조건에 해당하는 학생이 없습니다.
            </div>
          ) : (
            <div className="border border-stone-200 rounded-xl overflow-x-auto">
              <table className="w-full text-left text-xs min-w-[540px]">
                <thead className="bg-stone-100 text-stone-600 font-bold border-b border-stone-200">
                  <tr>
                    <th className="py-2 px-3">학번 · 이름</th>
                    <th className="py-2 px-3">상태</th>
                    <th className="py-2 px-3">마지막 기록일</th>
                    <th className="py-2 px-3 text-center">일지 / 문장 / 도서</th>
                    <th className="py-2 px-3 text-right">바로가기</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100 bg-white">
                  {filteredStudents.map((st) => (
                    <tr key={st.id} className="hover:bg-stone-50 transition">
                      <td className="py-2.5 px-3">
                        <span className="font-mono text-stone-500 mr-1.5">{st.studentNumber || '-'}</span>
                        <span className="font-bold text-stone-900">{st.name}</span>
                      </td>
                      <td className="py-2.5 px-3">
                        {st.needsFirstRecord ? (
                          <span className="inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                            🌱 첫 기록 필요
                          </span>
                        ) : st.needsFeedback ? (
                          <span className="inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                            💬 피드백 필요 ({st.unreviewedCount})
                          </span>
                        ) : (
                          <span className="inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                            ✅ 확인 완료
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-stone-700">
                        {st.lastRecordDate ? (
                          <>
                            <span className="font-medium">{st.lastRecordDate}</span>
                            {st.daysSinceLastRecord !== null && (
                              <span className="text-[10px] text-stone-400 ml-1">
                                ({st.daysSinceLastRecord === 0 ? '오늘' : `${st.daysSinceLastRecord}일 전`})
                              </span>
                            )}
                          </>
                        ) : (
                          <span className="text-stone-400">기록 없음</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-center font-medium text-stone-700">
                        {st.logCount} / {st.insightCount} / {st.booksCount}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        {st.latestBookId ? (
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onOpenBookById(st.latestBookId!);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg !bg-emerald-50 hover:!bg-emerald-100 !text-emerald-900 !border !border-emerald-300 text-[11px] font-bold cursor-pointer"
                          >
                            <span>기록 보기</span>
                            <ArrowRight className="w-3 h-3" />
                          </button>
                        ) : (
                          <span className="text-[11px] text-stone-300">-</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <p className="text-[11px] text-stone-400">
            ※ 학생이 &apos;나만 보기&apos;로 설정한 비공개 기록은 집계에서 제외됩니다.
          </p>
        </div>
      </div>
    </div>
  );
}
