'use client';

import React, { useState } from 'react';

interface RecordFeedbackBoxProps {
  itemId: string;
  itemType: 'log' | 'insight';
  teacherFeedback?: string;
  readingQuestion?: string;
  studentReply?: string;
  canTeacherFeedback: boolean;
  canStudentReply: boolean;
  onSaved: (updated: {
    teacherFeedback: string;
    readingQuestion: string;
    studentReply: string;
  }) => void;
}

const QUESTION_PRESETS: Array<{ label: string; question: string }> = [
  { label: '국어·문학', question: '인물의 선택 중 가장 공감되거나 의문이 든 지점은 무엇인가요?' },
  { label: '외국어·원서', question: '인상 깊었던 원문 표현을 고른 이유와 나만의 번역 의도를 적어볼까요?' },
  { label: '사회·역사', question: '책 속 사건을 오늘날 우리 사회의 쟁점과 연결하면 어떤 질문이 떠오르나요?' },
  { label: '과학·탐구', question: '이 장면에서 더 확인하고 싶은 과학적 원리나 반론이 있나요?' },
  { label: '진로·성찰', question: '오늘 읽은 내용이 나의 진로나 관심사와 만나는 지점은 무엇인가요?' },
];

export default function RecordFeedbackBox({
  itemId,
  itemType,
  teacherFeedback = '',
  readingQuestion = '',
  studentReply = '',
  canTeacherFeedback,
  canStudentReply,
  onSaved,
}: RecordFeedbackBoxProps) {
  const [showTeacherForm, setShowTeacherForm] = useState(false);
  const [showReplyForm, setShowReplyForm] = useState(false);
  const [feedbackDraft, setFeedbackDraft] = useState(teacherFeedback);
  const [questionDraft, setQuestionDraft] = useState(readingQuestion);
  const [replyDraft, setReplyDraft] = useState(studentReply);
  const [saving, setSaving] = useState(false);

  const hasContent = Boolean(teacherFeedback || readingQuestion || studentReply);
  const hasTeacherPrompt = Boolean(teacherFeedback || readingQuestion);

  const handleSaveTeacher = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!feedbackDraft.trim() && !questionDraft.trim()) {
      alert('한 줄 의견이나 독서 질문 중 하나 이상을 입력해 주세요.');
      return;
    }
    setSaving(true);
    try {
      const res = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetId: itemId,
          targetType: itemType,
          mode: 'teacher',
          teacherFeedback: feedbackDraft.trim(),
          readingQuestion: questionDraft.trim(),
        }),
      });
      const data = await res.json();
      if (data.ok) {
        onSaved({
          teacherFeedback: data.teacherFeedback || '',
          readingQuestion: data.readingQuestion || '',
          studentReply: data.studentReply || studentReply,
        });
        setShowTeacherForm(false);
      } else {
        alert(`피드백 저장 실패: ${data.error}`);
      }
    } catch {
      alert('피드백 저장 중 통신 오류가 발생했습니다.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!replyDraft.trim()) {
      alert('이어 쓸 생각을 입력해 주세요.');
      return;
    }
    setSaving(true);
    try {
      const res = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetId: itemId,
          targetType: itemType,
          mode: 'student_reply',
          studentReply: replyDraft.trim(),
        }),
      });
      const data = await res.json();
      if (data.ok) {
        onSaved({
          teacherFeedback: data.teacherFeedback || teacherFeedback,
          readingQuestion: data.readingQuestion || readingQuestion,
          studentReply: data.studentReply || '',
        });
        setShowReplyForm(false);
      } else {
        alert(`답변 저장 실패: ${data.error}`);
      }
    } catch {
      alert('답변 저장 중 통신 오류가 발생했습니다.');
    } finally {
      setSaving(false);
    }
  };

  if (!hasContent && !canTeacherFeedback && !(canStudentReply && hasTeacherPrompt)) {
    return null;
  }

  return (
    <div className="mt-2.5 space-y-2">
      {/* 저장된 교사 의견 · 질문 · 학생 답변 표시 */}
      {hasContent && (
        <div className="p-2.5 rounded-xl bg-amber-50/70 border border-amber-200/80 space-y-1.5 text-[11px] leading-relaxed">
          {teacherFeedback && (
            <div className="text-stone-800">
              <span className="font-bold text-amber-900 mr-1">💬 교사 의견</span>
              <span className="whitespace-pre-wrap">{teacherFeedback}</span>
            </div>
          )}
          {readingQuestion && (
            <div className="text-emerald-950">
              <span className="font-bold text-emerald-800 mr-1">❓ 독서 질문</span>
              <span className="whitespace-pre-wrap">{readingQuestion}</span>
            </div>
          )}
          {studentReply && (
            <div className="pt-1 border-t border-amber-200/70 text-stone-800">
              <span className="font-bold text-sky-900 mr-1">✍️ 내 생각 이어쓰기</span>
              <span className="whitespace-pre-wrap">{studentReply}</span>
            </div>
          )}
        </div>
      )}

      {/* 액션 버튼 */}
      <div className="flex flex-wrap items-center gap-1.5">
        {canTeacherFeedback && (
          <button
            type="button"
            onClick={() => {
              setFeedbackDraft(teacherFeedback);
              setQuestionDraft(readingQuestion);
              setShowTeacherForm((prev) => !prev);
              setShowReplyForm(false);
            }}
            className="!bg-amber-50 hover:!bg-amber-100 !text-amber-900 !border !border-amber-300 text-[11px] font-bold py-1 px-2.5 rounded-lg cursor-pointer"
          >
            {showTeacherForm ? '닫기' : hasTeacherPrompt ? '💬 교사 의견·질문 수정' : '💬 교사 의견·질문 남기기'}
          </button>
        )}
        {canStudentReply && hasTeacherPrompt && (
          <button
            type="button"
            onClick={() => {
              setReplyDraft(studentReply);
              setShowReplyForm((prev) => !prev);
              setShowTeacherForm(false);
            }}
            className="!bg-sky-50 hover:!bg-sky-100 !text-sky-900 !border !border-sky-300 text-[11px] font-bold py-1 px-2.5 rounded-lg cursor-pointer"
          >
            {showReplyForm ? '닫기' : studentReply ? '✍️ 내 생각 수정' : '✍️ 질문에 생각 이어 쓰기'}
          </button>
        )}
      </div>

      {/* 교사 피드백/교과별 질문 작성 폼 */}
      {showTeacherForm && (
        <form onSubmit={handleSaveTeacher} className="p-3 rounded-xl bg-white border border-amber-300 space-y-2">
          <div>
            <span className="block text-[10px] font-bold text-stone-500 mb-1">교과별 질문 빠른 선택</span>
            <div className="flex flex-wrap gap-1">
              {QUESTION_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => setQuestionDraft(preset.question)}
                  className="!bg-stone-100 hover:!bg-emerald-50 !text-stone-700 hover:!text-emerald-900 !border !border-stone-200 text-[10px] font-bold py-0.5 px-2 rounded-full cursor-pointer"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>
          <textarea
            rows={2}
            value={feedbackDraft}
            onChange={(e) => setFeedbackDraft(e.target.value)}
            placeholder="학생에게 전할 한 줄 의견(격려·구체적 피드백)을 적어주세요..."
            className="w-full rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs"
          />
          <textarea
            rows={2}
            value={questionDraft}
            onChange={(e) => setQuestionDraft(e.target.value)}
            placeholder="교과별 독서 질문을 남겨주세요 (예: 원문 표현을 고른 이유는 무엇인가요?)"
            className="w-full rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs"
          />
          <div className="flex justify-end gap-1.5">
            <button
              type="button"
              onClick={() => setShowTeacherForm(false)}
              className="!bg-stone-100 !text-stone-700 !border !border-stone-300 text-[11px] font-bold py-1 px-2.5 rounded-lg cursor-pointer"
            >
              취소
            </button>
            <button
              type="submit"
              disabled={saving}
              className="!bg-amber-600 hover:!bg-amber-700 !text-white text-[11px] font-bold py-1 px-3 rounded-lg cursor-pointer border-0"
            >
              {saving ? '저장 중...' : '피드백 저장'}
            </button>
          </div>
        </form>
      )}

      {/* 학생 생각 이어쓰기 폼 */}
      {showReplyForm && (
        <form onSubmit={handleSaveReply} className="p-3 rounded-xl bg-white border border-sky-300 space-y-2">
          <textarea
            rows={3}
            value={replyDraft}
            onChange={(e) => setReplyDraft(e.target.value)}
            placeholder="선생님의 질문이나 의견을 보고 떠오른 나의 생각을 이어 적어보세요..."
            className="w-full rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs"
          />
          <div className="flex justify-end gap-1.5">
            <button
              type="button"
              onClick={() => setShowReplyForm(false)}
              className="!bg-stone-100 !text-stone-700 !border !border-stone-300 text-[11px] font-bold py-1 px-2.5 rounded-lg cursor-pointer"
            >
              취소
            </button>
            <button
              type="submit"
              disabled={saving}
              className="!bg-sky-600 hover:!bg-sky-700 !text-white text-[11px] font-bold py-1 px-3 rounded-lg cursor-pointer border-0"
            >
              {saving ? '저장 중...' : '생각 저장'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
