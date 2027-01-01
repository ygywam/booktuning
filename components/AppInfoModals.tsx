'use client';

import React from 'react';
import DevLogModal from '@/components/DevLogModal';
import { AiProvider, AiStatusInfo } from '@/lib/types';

interface AppInfoModalsProps {
  theme: string;
  onChangeTheme: (t: string) => void;
  searchApiType: 'aladin' | 'data4library' | 'naver';
  onChangeSearchApiType: (t: 'aladin' | 'data4library' | 'naver') => void;
  aiProvider: AiProvider;
  onChangeAiProvider: (p: AiProvider) => void;
  aiStatus: AiStatusInfo | null;
  notionPageUrl?: string;
  isTeacher?: boolean;
  isLoggedIn?: boolean;
  showSettingsModal: boolean;
  setShowSettingsModal: (v: boolean) => void;
  showDevLogModal: boolean;
  setShowDevLogModal: (v: boolean) => void;
  showPrivacyModal: boolean;
  setShowPrivacyModal: (v: boolean) => void;
  showCopyrightModal: boolean;
  setShowCopyrightModal: (v: boolean) => void;
}

/**
 * 설정, 개발로그(포스트잇 휠 캐러셀), 개인정보처리방침, 상세 저작권·레퍼런스 안내 모달 모음
 */
export default function AppInfoModals({
  theme,
  onChangeTheme,
  searchApiType,
  onChangeSearchApiType,
  aiProvider,
  onChangeAiProvider,
  aiStatus,
  notionPageUrl,
  isTeacher = false,
  isLoggedIn = false,
  showSettingsModal,
  setShowSettingsModal,
  showDevLogModal,
  setShowDevLogModal,
  showPrivacyModal,
  setShowPrivacyModal,
  showCopyrightModal,
  setShowCopyrightModal,
}: AppInfoModalsProps) {
  return (
    <>
      {/* 1. 설정 모달 */}
      {showSettingsModal && (
        <div className="modal">
          <div className="modal-backdrop" onClick={() => setShowSettingsModal(false)} />
          <div className="modal-card" style={{ maxWidth: '520px' }}>
            <div className="section-title-row">
              <div>
                <h2>⚙️ 서재 환경 설정</h2>
                <p className="subtitle">테마, AI 엔진 및 도서 검색 엔진을 설정합니다.</p>
              </div>
              <button type="button" className="ghost-button" onClick={() => setShowSettingsModal(false)}>
                닫기
              </button>
            </div>

            <div className="space-y-4">
              {/* 테마 선택 */}
              <div>
                <label className="block text-xs font-bold text-stone-700 mb-2">서재 테마 선택</label>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { id: 'theme-base', name: '기본 (따뜻한 웜톤)' },
                    { id: 'theme-paper', name: '페이퍼 (종이책 감성)' },
                    { id: 'theme-forest', name: '포레스트 (차분한 녹음)' },
                    { id: 'theme-notion', name: '노션 (모던 클린)' },
                  ].map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => onChangeTheme(t.id)}
                      className={`py-2 px-3 text-xs font-bold rounded-xl border transition ${
                        theme === t.id
                          ? '!bg-stone-900 !text-white !border-stone-900 shadow-md font-extrabold'
                          : '!bg-white hover:!bg-stone-100 !text-stone-700 !border-stone-300'
                      }`}
                    >
                      {t.name}
                    </button>
                  ))}
                </div>
              </div>

              {/* 도서 검색 엔진 선택 (알라딘/네이버 서비스 종료 고지 및 비활성화) */}
              <div className="pt-2 border-t border-stone-200">
                <label className="block text-xs font-bold text-stone-700 mb-2">도서 검색 엔진</label>
                <div className="space-y-2">
                  {[
                    {
                      id: 'data4library',
                      title: '도서관 정보나루 + 국립중앙도서관 쪽수 (표준 추천)',
                      sub: '정보나루(srchBooks·srchDtlList) 표지·책소개와 국립중앙도서관(NL) 쪽수 자동 추출 하이브리드 연동',
                      isStandard: true,
                      disabled: false,
                    },
                    {
                      id: 'aladin',
                      title: '알라딘 TTB (서비스 종료: 2026.10.30)',
                      sub: '알라딘 오픈API 공식 서비스 제공 종료로 사용 불가',
                      isStandard: false,
                      disabled: true,
                    },
                    {
                      id: 'naver',
                      title: '네이버 검색 (서비스 종료: 2026.07.31)',
                      sub: '네이버 검색 API 도서 지원 공식 종료로 사용 불가',
                      isStandard: false,
                      disabled: true,
                    },
                  ].map((eng) => {
                    const isSelected = searchApiType === eng.id;
                    return (
                      <button
                        key={eng.id}
                        type="button"
                        disabled={eng.disabled}
                        onClick={() => !eng.disabled && onChangeSearchApiType(eng.id as any)}
                        className={`w-full p-2.5 text-left rounded-xl border transition flex flex-col ${
                          eng.disabled
                            ? '!opacity-50 cursor-not-allowed !bg-stone-100 !border-stone-200 !text-stone-400'
                            : isSelected
                            ? '!border-amber-600 !bg-amber-50/90 !text-amber-950 shadow-sm ring-2 ring-amber-500'
                            : '!border-stone-200 !bg-white !text-stone-700 hover:!bg-stone-50'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1 w-full">
                          <span className={`font-extrabold text-xs ${isSelected ? '!text-amber-950' : '!text-stone-900'}`}>{eng.title}</span>
                          {eng.isStandard && (
                            <span className="text-[10px] bg-amber-200 text-amber-950 font-bold px-1.5 py-0.5 rounded">
                              표준
                            </span>
                          )}
                          {eng.disabled && (
                            <span className="text-[10px] bg-stone-200 text-stone-600 px-1.5 py-0.5 rounded">
                              종료됨
                            </span>
                          )}
                        </div>
                        <span className={`text-[11px] mt-0.5 leading-snug font-medium ${isSelected ? '!text-amber-900' : '!text-stone-500'}`}>{eng.sub}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 내 독서기록 관리 및 내보내기 (로그인 사용자 전용) */}
              {isLoggedIn && (
                <div className="pt-2 border-t border-stone-200 flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-[11px] text-stone-600">
                    본인의 도서·일지·문장수집 기록을 파일로 내려받을 수 있습니다.
                  </span>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        const res = await fetch('/api/users/export');
                        if (!res.ok) {
                          const errData = await res.json().catch(() => ({}));
                          alert(`내보내기 실패: ${errData.error || res.statusText}`);
                          return;
                        }
                        const blob = await res.blob();
                        const url = URL.createObjectURL(blob);
                        const a = document.createElement('a');
                        const today = new Date().toISOString().split('T')[0];
                        a.href = url;
                        a.download = `booktuning-export-${today}.json`;
                        document.body.appendChild(a);
                        a.click();
                        a.remove();
                        URL.revokeObjectURL(url);
                      } catch {
                        alert('독서기록 내보내기 중 통신 오류가 발생했습니다.');
                      }
                    }}
                    className="!bg-emerald-50 hover:!bg-emerald-100 !text-emerald-900 !border !border-emerald-300 text-xs font-bold py-1.5 px-3 rounded-lg cursor-pointer transition"
                  >
                    📥 내 독서기록 내려받기 (JSON)
                  </button>
                </div>
              )}

              {/* 노션 데이터베이스 바로가기 (교사 전용) */}
              {isTeacher && notionPageUrl && (
                <div className="pt-2 border-t border-stone-200 flex justify-end">
                  <a
                    href={notionPageUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs text-amber-800 font-bold hover:underline"
                  >
                    <span>노션 데이터베이스 직접 열기 ↗</span>
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 2. 개발로그 모달 (휠 캐러셀 독 포스트잇) */}
      {showDevLogModal && <DevLogModal onClose={() => setShowDevLogModal(false)} />}

      {/* 3. 개인정보처리방침 모달 (도름스체크 법정 표준 규격) */}
      {showPrivacyModal && (
        <div className="modal">
          <div className="modal-backdrop" onClick={() => setShowPrivacyModal(false)} />
          <div className="modal-card" style={{ maxWidth: '620px' }}>
            <div className="section-title-row">
              <div>
                <h2 style={{ color: 'var(--accent-dark)' }}>🛡️ 개인정보처리방침</h2>
                <p className="subtitle">북튜닝은 개인정보보호법 및 관계 법령을 준수하며 이용자의 권리를 철저히 보호합니다.</p>
              </div>
              <button type="button" className="ghost-button" onClick={() => setShowPrivacyModal(false)}>
                닫기
              </button>
            </div>
            <div className="space-y-4 max-h-[62vh] overflow-y-auto pr-2 text-xs leading-relaxed text-stone-700">
              <div className="p-2.5 bg-amber-50 rounded-xl border border-amber-200 text-stone-700">
                <strong>북튜닝(Book Tuning)</strong>은 학교 독서 수업과 학급 서재 운영을 지원하는 웹앱으로, 주민등록번호·연락처·이메일 등 불필요한 민감정보를 수집하지 않습니다. 실제 처리 항목과 보호 절차를 투명하게 안내합니다.
              </div>

              <div>
                <h4 className="font-bold text-stone-900 text-xs mb-1">1. 수집하는 개인정보 항목 및 수집 방법</h4>
                <ul className="list-disc pl-4 space-y-1 text-stone-600">
                  <li>
                    <strong>학생 계정</strong>: 학번, 이름, 소속 학급, 4자리 PIN(<strong>scrypt 단방향 암호화</strong> 저장).
                  </li>
                  <li>
                    <strong>교사 계정</strong>: 이름, 역할(교사), 담당 학급, 4자리 PIN(<strong>scrypt 단방향 암호화</strong> 저장).
                  </li>
                  <li>
                    <strong>이용자 생성 독서 기록</strong>: 도서 정보(제목, 저자, 출판사, 표지 이미지, 총 페이지수), 독서 기록(읽은 날짜, 누적 페이지, 독서일지, 문장수집 메모, 감상문, <strong>첨부 사진</strong>).
                  </li>
                  <li>
                    <strong>미수집 항목</strong>: 주민등록번호, 전화번호, 주소, 이메일 등은 일체 수집하지 않습니다.
                  </li>
                  <li>
                    <strong>브라우저 로컬 저장 항목</strong>: 화면 테마(`theme`), 도서 검색 엔진(`search_api_type`), 사용법 완료 여부 등 환경설정과 PIN이 제외된 기본 표시 정보.
                  </li>
                </ul>
              </div>

              <div>
                <h4 className="font-bold text-stone-900 text-xs mb-1">2. 개인정보의 수집 및 이용 목적</h4>
                <ul className="list-disc pl-4 space-y-1 text-stone-600">
                  <li><strong>학급 서재 및 독서지도 운영</strong>: 학급별 서재 격리, 본인 식별, 월별 독서 진도·완독 통계, 독서일지·문장수집 타임라인 제공.</li>
                  <li><strong>사진 저장 및 AI 본문 텍스트 추출(OCR)</strong>: 이용자가 <strong>독서일지 또는 문장수집</strong>에 첨부한 책 사진은 노션 DB에 저장되며, OCR 실행 시 Google Gemini Vision API로 전송해 텍스트를 추출합니다.</li>
                </ul>
              </div>

              <div>
                <h4 className="font-bold text-stone-900 text-xs mb-1">3. 열람 범위, 보유 및 이용 기간</h4>
                <ul className="list-disc pl-4 space-y-1 text-stone-600">
                  <li><strong>열람 범위</strong>: 학급 서재 내 도서와 기록은 <strong>소속 학급 학생 및 담당 교사</strong>에 한해 열람됩니다. 타 학급 사용자와 비로그인 게스트의 접근은 서버에서 차단됩니다. (교사 독서모임 서재는 별도 분리 운영)</li>
                  <li><strong>보유 및 파기 기준</strong>: 모든 데이터는 연동된 노션 데이터베이스에 보관되며, <strong>학기말 정리, 졸업, 또는 학생·보호자의 삭제 요청 시</strong> 즉시 아카이브(파기) 처리됩니다.</li>
                </ul>
              </div>

              <div>
                <h4 className="font-bold text-stone-900 text-xs mb-1">4. 제3자 제공 및 처리 위탁</h4>
                <p className="text-stone-600 mb-1">
                  북튜닝은 이용자의 동의 없이 개인정보를 외부에 판매하거나 무단 제공하지 않습니다. 다만, 서비스 동작을 위해 아래의 외부 API를 사용합니다:
                </p>
                <ul className="list-disc pl-4 space-y-1 text-stone-600">
                  <li>
                    <strong>Notion Labs, Inc. (Notion API)</strong>: 계정(학번·이름·암호화 PIN), 학급 관계, 도서·일지·문장·감상문 및 첨부 사진의 실시간 저장과 관리.
                  </li>
                  <li>
                    <strong>Google LLC (Gemini API)</strong>: 독서일지·문장수집 사진의 텍스트 추출(OCR) 처리. (얼굴·학생 개인정보가 포함된 사진은 업로드하지 않도록 안내합니다.)
                  </li>
                  <li>
                    <strong>도서관 정보나루(Data4Library) & 국립중앙도서관</strong>: 도서 검색 시 입력된 도서명·저자·ISBN을 바탕으로 표지, 책소개, 총 페이지 수 조회 (개인 식별정보 전송 없음).
                  </li>
                </ul>
              </div>

              <div>
                <h4 className="font-bold text-stone-900 text-xs mb-1">5. 정보주체의 권리 및 행사 방법 (열람, 정정, 삭제, 내보내기)</h4>
                <p className="text-stone-600">
                  이용자와 보호자는 언제든지 본인 독서 기록의 열람, 정정, 삭제, 처리 정지를 요청할 수 있습니다. 웹앱 내 수정·삭제(🗑️) 기능으로 직접 관리하거나, <strong>[⚙️ 설정] → [📥 내 독서기록 내려받기 (JSON)]</strong> 버튼으로 본인 기록 전체를 즉시 내려받을 수 있습니다. 계정 삭제나 학기말 일괄 정리는 담당 교사 또는 보호책임자에게 요청해 주세요.
                </p>
              </div>

              <div>
                <h4 className="font-bold text-stone-900 text-xs mb-1">6. 개인정보의 파기 절차 및 파기 방법</h4>
                <ul className="list-disc pl-4 space-y-1 text-stone-600">
                  <li><strong>파기 절차</strong>: 이용자가 도서 삭제 또는 일지·문장 개별 삭제를 실행하거나 학기말 정리 대상이 되면 노션 데이터베이스에서 즉시 아카이브(휴지통 이동) 후 운영자 확인을 거쳐 영구 삭제합니다.</li>
                  <li><strong>파기 방법</strong>: 전자적 기록은 복구할 수 없는 방식으로 삭제하며, 로그아웃 시 서버 로그인 세션 쿠키(`bt_session`)와 브라우저 로컬 저장 정보가 즉시 초기화됩니다.</li>
                </ul>
              </div>

              <div>
                <h4 className="font-bold text-stone-900 text-xs mb-1">7. 아동 및 청소년 개인정보 보호</h4>
                <p className="text-stone-600">
                  본 앱은 학교 수업 및 학급 독서 활동 목적에 따라 학번·이름 등 최소 항목만 처리하며, 주민등록번호·연락처 등 민감정보를 수집하지 않습니다. 실제 수업 투입 전 학교 내부 기준에 따라 학생·학부모 안내 및 필요한 동의를 거쳐 운영합니다.
                </p>
              </div>

              <div>
                <h4 className="font-bold text-stone-900 text-xs mb-1">8. 개인정보의 기술적·관리적 안전성 확보 조치</h4>
                <ul className="list-disc pl-4 space-y-1 text-stone-600">
                  <li><strong>서버 서명 세션 쿠키(`HttpOnly`)</strong>: 브라우저 스크립트로 위조할 수 없는 HMAC 서명 쿠키로 로그인 신원을 서버에서 직접 검증합니다.</li>
                  <li><strong>PIN 단방향 암호화(`scrypt`)</strong>: 모든 비밀번호(PIN)는 랜덤 솔트 기반 단방향 해시로 저장되며, 담당 교사의 학생 명단 조회에도 평문 PIN은 노출되지 않습니다.</li>
                  <li><strong>역할·학급·소유권 서버 검증</strong>: 모든 API가 서버 세션 기준으로 본인 기록 수정, 타 학급 접근 차단, 담당 교사의 PIN 초기화를 강제합니다.</li>
                  <li><strong>API 키 격리 및 전송 암호화</strong>: 노션·Gemini API 키는 서버에만 보관되며, 모든 통신은 HTTPS/TLS로 암호화됩니다.</li>
                </ul>
              </div>

              <div>
                <h4 className="font-bold text-stone-900 text-xs mb-1">9. 개인정보 보호책임자 및 고충처리</h4>
                <p className="text-stone-600">
                  북튜닝 서비스 기획 및 개인정보 보호 책임자:<br />
                  - <strong>기록조율사 서울외고 조용희</strong> (<a href="https://www.instagram.com/record_tuner/" target="_blank" rel="noreferrer" className="text-amber-800 underline font-semibold">@record_tuner</a>)<br />
                  - 문의 채널: 인스타그램 DM 또는 웹앱 푸터의 `문의` 링크를 통해 접수하며, 접수된 문의는 성실히 검토하여 신속하게 답변드립니다.
                </p>
              </div>

              <div>
                <h4 className="font-bold text-stone-900 text-xs mb-1">10. 권익침해 구제방법</h4>
                <p className="text-stone-600 mb-1">기타 개인정보 침해에 대한 피해 구제 및 상담이 필요한 경우 아래 전문 기관에 문의하실 수 있습니다:</p>
                <ul className="list-disc pl-4 space-y-0.5 text-stone-500 text-[11px]">
                  <li>개인정보분쟁조정위원회: 1833-6972 (www.kopico.go.kr)</li>
                  <li>개인정보침해신고센터: (국번없이) 118 (privacy.kisa.or.kr)</li>
                  <li>대검찰청 사이버수사과: (국번없이) 1301 (www.spo.go.kr)</li>
                  <li>경찰청 사이버수사국: (국번없이) 182 (ecrm.police.go.kr)</li>
                </ul>
              </div>

              <div className="p-2.5 bg-stone-50 rounded-xl border border-stone-200 text-[11px] text-stone-500">
                <strong>시행일자</strong>: 2027년 1월 2일 (개정)<br />
                본 개인정보처리방침은 법령, 보안 정책 또는 웹앱 기능 변경에 따라 내용이 추가, 삭제 및 수정될 수 있으며, 개정 시 개발로그(버전 업데이트)를 통해 고지합니다.
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 4. 저작권 및 레퍼런스 안내 모달 */}
      {showCopyrightModal && (
        <div className="modal">
          <div className="modal-backdrop" onClick={() => setShowCopyrightModal(false)} />
          <div className="modal-card" style={{ maxWidth: '620px' }}>
            <div className="section-title-row">
              <div>
                <h2>⚖️ 저작권 및 레퍼런스 안내</h2>
                <p className="subtitle">기획 권리, 디자인 레퍼런스 및 외부 API 라이선스를 명시합니다.</p>
              </div>
              <button type="button" className="ghost-button" onClick={() => setShowCopyrightModal(false)}>
                닫기
              </button>
            </div>
            <div className="space-y-4 max-h-[62vh] overflow-y-auto pr-2 text-xs leading-relaxed text-stone-700">
              <div className="p-3 bg-amber-50 rounded-xl border border-amber-200">
                <h4 className="font-bold text-amber-950 text-xs mb-1">1. 원저작자 및 서비스 소유권 (Original Creator)</h4>
                <p>
                  본 웹앱의 서비스 기획, 화면 설계, 독서 주파수 조율 컨셉, 노션 데이터베이스 5종 연동 구조 및 독서 기록 워크플로우에 관한 모든 권리는 <strong>&apos;기록조율사 서울외고 조용희&apos;</strong>(
                  <a
                    href="https://www.instagram.com/record_tuner/"
                    target="_blank"
                    rel="noreferrer"
                    className="text-amber-800 underline font-semibold"
                  >
                    @record_tuner
                  </a>
                  )에게 있습니다.
                </p>
              </div>

              <div>
                <h4 className="font-bold text-stone-900 text-xs mb-1">2. UI/UX 디자인 및 인터랙션 레퍼런스</h4>
                <ul className="list-disc pl-4 space-y-1.5 text-stone-600">
                  <li>
                    <strong>첫 입장 화면 WebGL 셰이더 & 리퀴드 글래스 버튼</strong>: designali-in의 Three.js 기반 WebGLShader 파동 연출 및 LiquidGlassButton 컴포넌트를 기반으로 북튜닝 아틀리에 무드에 맞게 커스텀 이식했습니다.
                  </li>
                  <li>
                    <strong>macOS Dock 물결 확대(Fish-eye) 서재</strong>: Apple macOS Dock 인터랙션 메타포를 참고하여 서재 도서 호버 시 중심 도서와 인접 도서가 부드럽게 유기적으로 확대되는 인터랙션을 순수 CSS와 React로 구현했습니다.
                  </li>
                  <li>
                    <strong>Shadcn UI & 포스트잇 휠 캐러셀</strong>: shadcn/ui 및 Embla Carousel 카드 쇼케이스 패턴을 참고하여 외부 무거운 라이브러리 없이 가로 휠 스크롤 컴포넌트로 경량화하여 개발로그와 투어에 탑재했습니다.
                  </li>
                </ul>
              </div>

              <div>
                <h4 className="font-bold text-stone-900 text-xs mb-1">3. 오픈소스 소프트웨어 라이선스 (Open Source)</h4>
                <ul className="list-disc pl-4 space-y-0.5 text-stone-600">
                  <li><strong>Next.js (v14.2)</strong> - MIT License (© Vercel, Inc.)</li>
                  <li><strong>React & React DOM (v18.3)</strong> - MIT License (© Meta Platforms, Inc.)</li>
                  <li><strong>Three.js</strong> - MIT License (© mrdoob)</li>
                  <li><strong>Tailwind CSS (v3.4)</strong> - MIT License (© Tailwind Labs, Inc.)</li>
                  <li><strong>Notion SDK for JavaScript (@notionhq/client)</strong> - MIT License (© Notion Labs, Inc.)</li>
                  <li><strong>Lucide Icons Iconography</strong> - MIT License</li>
                </ul>
              </div>

              <div>
                <h4 className="font-bold text-stone-900 text-xs mb-1">4. 외부 API 서비스 이용약관 및 서비스 현황</h4>
                <ul className="list-disc pl-4 space-y-0.5 text-stone-600">
                  <li><strong>Notion API</strong>: Notion Labs, Inc. API Terms 준수 (공유 서재 4대 DB 양방향 실시간 동기화)</li>
                  <li><strong>Google Gemini API</strong>: Google APIs Terms of Service 준수 (책 본문 사진 OCR 텍스트 자동 추출)</li>
                  <li><strong>도서관 정보나루(Data4Library) & 국립중앙도서관 서지정보 Open API</strong>: 공공도서관 빅데이터 플랫폼(srchBooks·srchDtlList) 및 국립중앙도서관 공공데이터 이용조건 준수 (표지·책소개·쪽수 자동 추출 하이브리드 표준 연동)</li>
                  <li><strong>카카오 도서 검색 API</strong>: Kakao Corp. 오픈API (서비스 종료 예정에 따라 도서관 정보나루로 전환 완료)</li>
                  <li><strong>알라딘 도서 검색 Open API</strong>: (주)알라딘커뮤니케이션 TTB API (2026.10.30 서비스 공식 종료 고지)</li>
                  <li><strong>네이버 검색 API</strong>: NAVER Corp. 오픈API (2026.07.31 서비스 공식 종료 고지)</li>
                </ul>
              </div>

              <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-200">
                <h4 className="font-bold text-emerald-950 text-xs mb-1">5. 학교별 맞춤 배포(White-label) 및 도메인 권장 양식</h4>
                <p className="text-emerald-900 mb-1.5">
                  전국의 초·중·고등학교 및 교육 기관은 GitHub 원본 저장소(<a href="https://github.com/ygywam/booktuning" target="_blank" rel="noreferrer" className="underline font-semibold">ygywam/booktuning</a>)를 자유롭게 복제(Fork)하여 학교 전용의 독립 독서 플랫폼으로 배포·운영하실 수 있습니다.
                </p>
                <ul className="list-disc pl-4 space-y-1 text-emerald-800 text-[11.5px]">
                  <li>
                    <strong>학교명 환경변수</strong>: Vercel 환경변수에서 <code>NEXT_PUBLIC_SCHOOL_NAME=&quot;학교명&quot;</code> (예: <code>서울외고</code>)을 등록하면 마스트헤드와 브라우저 탭, 입장 게이트에 <strong>&apos;OOO 북튜닝&apos;</strong>으로 자동 브랜딩됩니다.
                  </li>
                  <li>
                    <strong>Vercel 권장 도메인 규칙</strong>: 학교 전용 주소로 인지될 수 있도록 프로젝트 도메인을 <code>booktuning-(학교영문약칭).vercel.app</code> (예: 서울외고 ➔ <code>booktuning-sfl.vercel.app</code>) 형태로 설정하는 것을 권장합니다.
                  </li>
                  <li>
                    <strong>원저작자 표기 유지</strong>: 학교별로 배포하여 자유롭게 사용하시되, 본 저작권 안내 및 푸터의 원저작자(기록조율사 @record_tuner) 표기는 보존해 주셔야 합니다.
                  </li>
                </ul>
              </div>

              <div className="p-2.5 bg-stone-50 rounded-xl border border-stone-200 text-[11px] text-stone-500">
                💡 <strong>도서 서지 정보 및 표지 이미지 저작권</strong>
                <br />
                검색 및 서재에 노출되는 도서 표지, 도서 소개, 서지 데이터의 저작권은 해당 원저작자 및 출판사에 귀속되며, 본 서비스는 교육적·비영리 독서 기록 및 공정 이용(Fair Use) 범위 내에서만 해당 정보를 표시합니다.
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
