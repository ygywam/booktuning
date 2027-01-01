# TASKS

## 1단계: 분석 및 아키텍처 정립 (완료)
- [x] backup(v4.2) GAS 코드와 현재 Next.js 코드 전수 비교 분석
- [x] 노션 3개 DB 프로퍼티 매핑 및 데이터 호환성 검증
- [x] 미비점 리포트 및 100% 이관 계획 수립 (사용자 승인 완료)

## 2단계: 백엔드 API 완비 (노션 단독 백엔드 구축 완료)
- [x] 사용자 인증/등록 API 구현 (`/api/users` - 닉네임 + PIN 기반 사용자 DB 조회/생성)
- [x] 기존 데이터 원클릭 사용자 관계형 자동 마이그레이션 API 구현 (`/api/users/migrate`)
- [x] 노션 도서 목록 조회 API 확장 (진도율·최근 진도쪽수·좋아요 집계 실시간 롤업)
- [x] 도서 상세 통합 타임라인 API 구현 (도서별 독서일지+문장수집 통합 쿼리 및 본문 감상문 파싱)
- [x] 도서 CRUD 완성 (`POST/PUT/DELETE /api/books`, 사용자 Relation 연결 지원)
- [x] 독서일지(진도) CRUD 완성 (`POST/PUT/DELETE /api/logs`)
- [x] 문장수집(인사이트) CRUD 완성 (`POST/PUT/DELETE /api/insights`, 사진 연동)
- [x] 공감(좋아요) 토글 API 구현 (`POST /api/like`, `공감수`/`공감한 사람` 동기화)
- [x] 나의 독서 감상문 노션 본문 블록 저장 API 구현 (`POST /api/my-report`)
- [x] 도서 검색 API 고도화 (`GET /api/search-books` - 국립중앙도서관 쪽수 자동 파싱 연동)
- [x] 이미지 업로드 & Gemini OCR API 구현 (`POST /api/ocr` - 문장 사진 텍스트 자동 추출)

## 3단계: 프론트엔드 기능 100% 복원 (완료)
- [x] 닉네임 로그인 / 온보딩 모달 (다중 사용자 프로필 및 PIN 지원)
- [x] 도서 수동 직접 등록 모달 복원
- [x] 도서 상세 모달 3개 탭(통합 타임라인, AI 감상문, 나의 감상문) 완벽 연동
- [x] 랭킹보드(완독 권수 / 독서 페이지 랭킹) 렌더링
- [x] 도서 및 기록 수정/삭제 UI 연동
- [x] 문장수집 사진 첨부 및 Gemini OCR 원클릭 추출 연동
- [x] 튜토리얼 / 사용 가이드 5단계 슬라이더 모달 복원
- [x] 테마 및 설정 모달 기능 보강 (원클릭 마이그레이션 버튼 포함)

## 4단계: 검증 및 배포 준비 (완료)
- [x] Next.js 프로덕션 빌드 (`npm run build`) 15개 라우트 전원 통과 확인
- [x] 실제 노션 DB 연동 검증 (`GET /api/books`, `GET /api/timeline`, `POST /api/users`)
- [x] 국립중앙도서관 쪽수 자동 파싱 검증 (어린왕자 136쪽 확인)
- [x] `.env.example` 마스킹, `.env.local` 분리, `.gitignore` 신설 완료
- [x] 노션 신규 사용자 DB 생성 가이드 및 Vercel 배포 가이드 문서화 (`setup_and_deployment_guide.md`)
- [x] 실제 4인 사용자(오태훈, 김진수, 최정윤, 조용희) 23권 도서, 43건 일지, 19건 문장 Relation 100% 마이그레이션 완료

## 5단계: v4.3 고도화 및 편의기능 완비 (완료)
- [x] 전체 버전 v4.3 업데이트 (`package.json`, 헤더, 개발로그 등)
- [x] 푸터 '📋 노션 데이터베이스 열기 ↗' 원클릭 알약 버튼 복원
- [x] 설정 모달 내 도서 검색 3대 엔진(카카오+국립중앙도서관, 알라딘, 네이버) 선택 기능 복원
- [x] 브라우저 탭 파비콘, 앱 로고 아이콘, 모바일 PWA 홈화면 추가(manifest) 완비
- [x] 모바일 반응형 최적화(480px / 600px 화면 틀어짐 방지)
- [x] 기존 v4.2 사용법, 개발로그, 개인정보처리방침, 저작권 안내문구 원문 100% 이관
- [x] 알라딘 API 검색 시 ItemLookUp 병렬 연동으로 쪽수(itemPage: 272쪽 등) 100% 자동 추출 보장
- [x] 도서 검색 후 즉시 저장 대신 '도서 정보 확인 및 등록' 폼(쪽수/표지/출처 확인 및 수정) 단계 완벽 복원
- [x] 하드코딩된 예시 닉네임 및 PIN('0000') 제거, 닉네임·PIN 로컬 복원 로직 안정화
- [x] 푸터 노션 열기 버튼 주소 사용자 지정 URL(서울외고 독서 모임)로 연결 갱신
- [x] 설정 모달 내 '설정 저장' 확인 버튼 및 저장 알림 추가

## 6단계: 도서 소유권 보안 강화 및 노션 실시간 동기화/삭제 보장 (완료)
- [x] 프론트엔드 도서별 소유자(`checkIsOwner`) 검증 분기 구현 (타인 도서는 열람/공감 전용, 진도/문장/수정/삭제 원천 차단)
- [x] 상세 모달 내 타인 도서 읽기 전용 뷰 및 안내 배너 적용 (나의 감상문/AI 초안 보호)
- [x] 백엔드 4대 API(`/api/books`, `/api/logs`, `/api/insights`, `/api/my-report`) 소유자 검증 가드(403 Forbidden) 적용
- [x] 웹앱 도서 삭제 시 노션 실시간 아카이브(휴지통 완전 이동) 및 연관 일지/문장 종속 아카이브 보장

## 7단계: Impeccable 감각적 리디자인 (양장본 아틀리에 서재 에디션)
- [x] Impeccable 디자인 철학(AI 클리셰 탈피, 양장본 아틀리에 무드, 럭셔리 랭킹보드) 가이드라인 수립
- [x] 웜톤 크림지/파치먼트 팔레트 및 정밀 레이어드 소프트 섀도우 구현 (`app/globals.css`)
- [x] 실물 양장본 입체감 구현: 도서 표지 좌측 책등(Spine) 입체 그라디언트 및 하이라이트 가상요소 탑재
- [x] 린넨 인덱스 탭 (`[커뮤니티 전체]`, `[내 서재]`, `[🏆 랭킹보드]`) 및 5px 슬림 프로그레스 바 적용
- [x] 랭킹보드(Hall of Fame) 1~3위 앤틱 골드/빈티지 실버/브론즈 실링 왁스 인장 메달 적용
- [x] 상단 인위적 배너 제거 및 출판 마스트헤드 타이포그래피 정돈 (`app/page.tsx`)
- [x] 브라우저 표면 마감(커스텀 셀렉션, 웜톤 슬림 스크롤바, 캐럿 컬러) 및 Next.js 빌드 무결성 100% 통과

## 8단계: AI 엔진(Gemini / EXAONE) 듀얼 선택 및 'Tuning Your Life' WebGL 입장 화면 구축
- [x] shadcn UI 구조 정립 (`lib/utils.ts`, `components/ui/web-gl-shader.tsx`, `components/ui/liquid-glass-button.tsx`) 및 관련 패키지 설치
- [x] Three.js WebGLShader 파동 배경 + `LiquidButton` 기반 `Tuning Your Life` 입장 화면 구현 (`components/LandingGate.tsx`)
- [x] 비로그인 둘러보기, 노션 닉네임·4자리 PIN 즉시 입장, 상단 `[✨ 입장화면]` 전환 동선 구현
- [x] AI 공용 모듈(`lib/ai.ts`) 및 키 상태 API(`/api/ai-status`) 구축 (`GEMINI_API_KEY`, `EXAONE_API_KEY` 서버 격리)
- [x] `[⚙️ 설정]` 모달 AI 선택 UI(Google Gemini ↔ LG EXAONE `k-exaone_v2.5`) 및 감상문/OCR 엔진 연동
- [x] 상단 헤더·프로필 모달·설정 모달 내 명확한 `[🚪 로그아웃]` 버튼 추가 및 닉네임·PIN·로컬 세션 완전 초기화 구현
- [x] 프로덕션 빌드(`npm run build`) 16개 라우트 통과 및 데스크톱/모바일 브라우저 스크린샷·로그아웃 플로우·콘솔 에러 0건 검증 완료

## 9단계: 개인 대시보드 4대 탭 및 macOS Dock 휠 캐러셀 전면 개편 (v4.4 완료)
- [x] 개인버전(북튜닝-개인버전) 기반 4대 탭(홈, 서재, 피드, 도감) 구조 전환 (챌린지는 개인버전 전용으로 제외)
- [x] 홈 탭: 알약 검색바(알라딘/네이버 종료 고지), 지금 읽는 책(세그먼트 바), 월 독서기록 달력(7열 그리드 및 요약), 최근 독서기록 피드
- [x] 서재 탭: [내 서재] / [구성원 전체 서재] 서브탭 분리 + 마우스 휠 가로 캐러셀 + macOS Dock 피시아이 확대 및 원목 선반 구현
- [x] 피드 탭: 구성원 전체 독서일지 및 문장수집 실시간 타임라인 구축
- [x] 도감 탭: 완독(100%) 도서 표지 컬렉션 그리드 및 독후감 모달 연동
- [x] 사용법 튜토리얼: 배경 흐림(Dim) + 강조 박스(스포트라이트) + 따라다니는 포스트잇 + 북튜닝 홍보영상(MP4) 인앱 플레이어 완비
- [x] 개발로그: macOS Dock 휠 캐러셀 포스트잇 형식 유지, 과거 기록(v1.0~v4.3) 보존 및 v4.4 신규 릴리즈 등록
- [x] 저작권 및 라이선스 고지: 입장화면(WebGLShader, LiquidButton - designali-in), Dock 휠 캐러셀, Notion SDK, Google Gemini / LG EXAONE, Kakao/국립중앙도서관 상세 명시
- [x] README.md 및 프로젝트 문서 v4.4 개편, Git 커밋 및 GitHub 원격 저장소(`ygywam/booktuning`) main 브랜치 푸시

## 10단계: 대시보드·서재 탭 툴바 정돈, 개별 메뉴 사용법 가이드 및 도름스체크 개인정보처리방침 규격 완성 (완료)
- [x] Vercel 배포 시 `docs/backup` 타입스크립트 스캔 에러 차단 (`tsconfig.json` exclude 및 백업 파일 확장자 `.bak` 적용)
- [x] 네비게이션 및 서재 탭 제목의 불필요한 AI식 자랑 괄호 표기 제거 (`홈`, `서재`, `피드`, `도감`으로 간결화)
- [x] 서재 탭 툴바 정돈: 뭉툭한 갈색 버튼 덩어리 제거, 세련된 `.lib-scope-row` [내 서재]/[구성원 전체 서재] 탭과 웜톤 필터 세그먼트(`.filter-group`) 및 검색/정렬(`.lib-search-sort`) 일렬 배치
- [x] 홈 대시보드 개인버전 동기화: 3D 책등 양장본 표지 + 24 세그먼트 점선 진도 바 + 현재 쪽수 표시, 월 독서기록 2단 그리드(좌측 7열 달력 & 요약, 우측 이번 달 목표 SVG 도넛 차트) 완성
- [x] 스포트라이트 사용법 튜토리얼 개편: 전체 네비게이션 통묶음 대신 `nav-home`, `nav-library`, `nav-feed`, `nav-dex` 개별 버튼을 단계별로 1개씩 단독 스포트라이트 강조하도록 개편
- [x] 개인정보처리방침 법정 10개조 도름스체크(Dorm's Check) 표준 규격 완비
- [x] Next.js 프로덕션 빌드 통과 및 헤드리스 브라우저 스크린샷 5종(홈/서재/스포트라이트/개인정보/모바일) 무결성 검증
- [x] GitHub 원격 저장소(`main` 브랜치) 동기화 푸시 완료

## 11단계: 홈 탭 본인 기록 격리·최근 독서기록 리뉴얼·전체 독서현황 도넛 전환 및 모바일 달력 슬롯 복원 (완료)
- [x] 홈 대시보드 기록 순수 본인 격리: 월별 달력(recordsByDate), 독서 요약 통계(기록 일수/누적 쪽수/완독 권수), 최근 독서기록 피드에 오로지 로그인 사용자 본인의 기록만 집계되도록 격리
- [x] 최근 독서기록 디자인 리뉴얼: 개인버전과 100% 동일하게 녹색/호박색 알약 뱃지([독서일지]/[문장수집]), 도서명 꺾쇠(《...》), 우측 '날짜 · 쪽수', 깔끔한 2줄 본문 요약 적용
- [x] 달력 우측 도넛 카드 '전체 독서 현황'으로 개편: 공유서재 환경에 맞춰 등록 도서 중 완독 권수 비율(totalCompletedCount / totalMyBooks) 및 'N권 읽는 중 · M권 완독' 캡션 적용
- [x] 상단 툴바 및 서재 탭 룩앤필 고도화: 개인버전 포레스트 그린(theme-forest)을 기본 테마로 세팅, 세련된 SVG 아이콘과 카운트 뱃지, 서재 탭의 슬림 캡슐 세그먼트 컨트롤 완성
- [x] 모바일 버전 월 독서현황(달력) 복원: 모바일(768px 이하)에서 '지금 읽는 책' 바로 아래, '최근 독서기록' 위에 배치되는 `.home-calendar-mobile-slot` 완비
- [x] 프로덕션 빌드 통과 및 헤드리스 브라우저 스크린샷 3종(데스크톱 홈/모바일 홈/서재 탭) 무결성 검증 완료
- [x] GitHub 원격 저장소(`main` 브랜치) 동기화 푸시 완료

## 12단계: 학교별 맞춤형 배포(White-label) 환경변수 연동 및 Vercel 도메인 권장 규칙 명시 (완료)
- [x] 학교명 동적 환경변수(`NEXT_PUBLIC_SCHOOL_NAME`) 지원: 설정 시 '서울외고 북튜닝'처럼 마스트헤드, 브라우저 탭, 입장 게이트에 자동 브랜딩
- [x] Vercel 도메인 권장 명명 규칙 확립: `booktuning-(학교영문약칭).vercel.app` (예: `booktuning-sfl.vercel.app`)
- [x] 저작권 모달 및 README.md 라이선스 안내에 학교별 독립 배포 권한 및 원저작자 표기 유지 조항 명시
- [x] `.env.example` 및 `.env.local` 학교명 설정 안내 갱신
- [x] Next.js 프로덕션 빌드 통과 및 헤드리스 브라우저 스크린샷 검증 완료
- [x] GitHub 원격 저장소(`main` 브랜치) 동기화 푸시 완료

## 13단계: 학급 분리 멀티 테넌트·로그인 2모드 2탭·교사용 학급 관리 및 플로팅 탑 버튼 완비 (완료)
- [x] 학급 DB 연동 및 인증 API 구축: `/api/auth/register`, `/api/auth/login`, `/api/classes`, `/api/classes/reset-pin`, `/api/classes/students`
- [x] 대문(LandingGate) 2모드 2탭 전면 개편: [로그인/새 계정 만들기] ↔ [학생(학번+이름)/교사(이름)], 학급코드/교사코드 검증
- [x] 잘못된 학급 코드 입력 시 가입 원천 차단 및 소속 없는 유령 학생 방지
- [x] 교사 전용 학급 관리 모달(`ClassManageModal`) 및 난수 초대코드(`BT-XXXX`) 자동 발급, 학생 PIN 0000 리셋 기능 탑재
- [x] 하단 푸터 '노션 데이터베이스 열기 ↗' 버튼 교사 전용 권한 제어 (학생 접근 차단)
- [x] 우측 하단 플로팅 '맨 위로 가기(Scroll To Top)' 버튼 탑재
- [x] Next.js 프로덕션 빌드 통과 및 헤드리스 브라우저 스크린샷 2종 검증 완료
- [x] GitHub 원격 저장소(`main` 브랜치) 동기화 푸시 완료

## 14단계: 로그인 UI 시인성·개인정보 예시 제거·교사 역할 검증 강화·초대코드 자동 포맷팅 및 모바일 진도작성 스크롤 버그 수정 (완료)
- [x] 로그인 화면 개인정보 예시 전면 제거: 실명(조용희/김민수) 플레이스홀더 삭제, '학생 이름 입력', '선생님 성함 입력', '학번(숫자 5자리)'으로 정돈 (규칙 8 준수)
- [x] 로그인 화면 버튼 시인성 대폭 개선: 흰색 배경에 글씨가 날아가던 '서재로 들어가기' 버튼을 고대비 딥 에메랄드/포레스트 그린 버튼으로 교체, 파란 박스 게스트 모드 버튼을 깔끔한 스톤 버튼으로 개선
- [x] 대문 하단 푸터 표기 복원: '만든이. 기록조율사 서울외고 조용희 @record_tuner' 복원 및 개인정보처리방침/저작권 링크 줄바꿈 정돈
- [x] 교사 로그인 시 노션 DB 역할(Role) 검증 버그 해결: 미부여 사용자 로그인 차단 및 'teacher'/'교사' 역할 엄격 검증 가드(403 Forbidden) 적용
- [x] 학급 초대코드 하이픈 자동 포맷팅 및 백엔드 유연 매칭: 6자리 연속 입력 시 `BT-XXXX` 자동 포맷팅 및 하이픈 유무 무관 백엔드 검색(`or` 필터) 지원
- [x] 도서 상세 모달 모바일 스크롤 불가 및 진도작성/문장수집 버튼 잘림 버그 수정: `.detail-modal-body` 스크롤 래퍼 및 모바일 max-height/overflow 최적화로 폼 하단 '기록 저장', '취소' 버튼 완전 노출 보장
- [x] 칙칙하고 어두운 버튼 색상 전면 리프레시: `bg-amber-800`, `bg-emerald-800` 등 답답한 톤을 산뜻한 `bg-amber-600`, `bg-emerald-600` 및 고대비 라이트 테마 규격(enforce_light_mode)으로 리뉴얼
- [x] TypeScript 및 Next.js 프로덕션 빌드 통과, 헤드리스 크롬 스크린샷 2종 검증 완료
- [x] GitHub 원격 저장소(`main` 브랜치) 동기화 푸시 완료

## 15단계: 노션 DB 속성 정비 안내·학생 서재 교사도서 격리·교사 독서모임/학급지도 듀얼 서재 전환 완비 (완료)
- [x] 노션 학급 DB 속성 중복 분석 완료: 미사용 `소속학생` 속성 삭제 무방 안내 및 `1 도서 DB` 역방향 관계형 링크 역할 명확화
- [x] 학생 계정 도서 조회 완전 격리: `/api/books`에서 학생 학급 조회 시 교사 도서(`!b.classId`) 노출을 차단하고 오직 해당 학급 소속 학생 도서만 엄격 필터링
- [x] 교사 계정 듀얼 서재 전환 완비: 교사 모드일 때 [📚 교사 독서모임 서재 (교사 간 도서 열람)] ↔ [🏫 {학급명} 학생 서재 (독서지도)] 원클릭 양방향 전환 배너 및 서재 탭 동적 라벨링(`우리 반 서재`, `교사 독서모임 서재`, `{학급명} 학생 서재`) 완성
- [x] Vercel 캐시 무효화 및 버전 식별 고도화: `next.config.js` 고유 빌드 ID 생성 탑재, 버전 v4.4.1 업데이트로 최신 배포 즉시 육안 식별 보장
- [x] Next.js 14.2.35 프로덕션 빌드 통과 및 GitHub 원격 저장소(`main` 브랜치) 동기화 완료

## 16단계: 불필요 사용자버튼 제거·모달 버튼 가독성·학급선택 자동닫힘·도서등록 학급연동·교사모임 학생도서 완전제외·모바일 3대 탭 및 날짜입력창 최적화 (완료)
- [x] 상단 헤더 불필요한 `[ 👤 {nickname} ]` 프로필 버튼 제거 및 `[ 🚪 로그아웃 ]` 단일화 정돈
- [x] 학급 관리 모달(`ClassManageModal`) 내 `새로고침` 및 `PIN 0000 리셋` 버튼 짙은 배경 제거 및 고대비 색상 적용
- [x] 개설된 학급 목록 클릭 시 별도 닫기 버튼 없이 즉시 학급 서재로 이동하도록 자동 `onClose()` 탑재
- [x] 도서 등록 시 사용자 소속학급(`classId`) 누락 버그 해결: 도서 등록 payload에 `classId` 필수 전달 및 노션 도서 DB `소속학급` 관계형 자동 연결 보장
- [x] 교사 독서모임 서재에서 학생 도서 100% 완전 분리: `isStudentBook` 판별 필터(classId 보유 도서 및 닉네임 학번 포함 도서 배제)로 교사 독서모임에 학생 도서 노출 원천 차단
- [x] 모바일 상세 모달 탭 바 가로 잘림 해결: `Google Gemini 초안`을 `✨ AI 감상문`으로 간소화하고 `grid-cols-3` 균등 분할로 3개 탭이 한 줄에 쏙 들어가도록 개선
- [x] 모바일 '읽은 날짜' 입력란 화면 밖 돌출 버그 수정: `input[type="date"]` 및 폼 컨테이너에 `max-w-full`, `box-sizing: border-box`, `overflow-hidden` 적용
- [x] `v4.4.2` 버전 및 `next.config.js` 동적 BuildId(`build-v4.4.2-timestamp`) 갱신으로 Vercel CDN/브라우저 정적 캐시 고착 원천 차단
- [x] TypeScript 및 Next.js 프로덕션 빌드 통과, GitHub `main` 원격 저장소 동기화 완료

## 17단계: 피드 학급/교사모임 완전 격리·독서일지/문장수집 소속학급 연동·서재 및 피드 공감(좋아요) 양방향 복원 (완료)
- [x] 피드 탭 및 글로벌 타임라인 학급/교사모임 완전 격리: `/api/timeline`에서 학생/학급 피드는 해당 학급 도서의 일지/문장만 반환하고, 교사 모임 피드는 학생 기록을 100% 배제
- [x] 독서일지(`POST /api/logs`) 및 문장수집(`POST /api/insights`) 노션 `소속학급` 관계형 자동 연결 및 미생성 시 무중단 폴백 보장
- [x] 서재 탭 도서 카드 및 상세 모달 내 도서 공감(❤️ 좋아요) 버튼 완벽 복원: 실시간 낙관적 카운트 갱신 및 노션 `공감수`/`공감한 사람` 동기화
- [x] 구성원 독서 피드 탭 내 독서일지 & 문장수집 카드 공감(❤️ 좋아요) 버튼 신설: 노션 페이지 범용 `/api/like` 연동 및 실시간 토글 지원
- [x] 상세 모달 내부 타임라인 피드 아이템에도 개별 공감 버튼 탑재
- [x] 모바일 iOS Safari `input[type="date"]` 가로 폭 삐져나옴 버그 전역 CSS 방어
- [x] `v4.4.3` 버전 bump, 동적 buildId(`build-v4.4.3-timestamp`) 갱신 및 19개 라우트 프로덕션 빌드 100% 무결성 검증 완료

## 18단계: 학생 설정 노션 링크 차단·AI 모달 불필요 설명 제거·Gemini 2.5 Flash 가성비 최적화 (완료)
- [x] 학생 환경 설정 모달 내 '노션 데이터베이스 직접 열기 ↗' 링크 완전 차단 (`isTeacher` 권한 제어 적용)
- [x] 환경 설정 모달 AI 엔진 선택 섹션 내 불필요한 Vercel 환경변수 등록 안내 문구 제거
- [x] 구글 제미나이 기본 모델을 최신 가성비 표준 `gemini-2.5-flash`로 확정 적용 (`lib/ai.ts`, `.env.example`)
- [x] `v4.4.4` 버전 bump 및 동적 buildId(`build-v4.4.4-timestamp`) 적용 완료

## 19단계: 설정 모달 고대비 색상 개선·로그인 즉시 도서/피드 렌더링 버그 수정·학급 서재 가시성 규칙 확립 (완료)
- [x] 환경 설정 모달 선택 버튼 고대비 색상 개선: 서재 테마 선택 버튼을 명확한 블랙(#1c1917) 배경 및 순백색(#ffffff) 텍스트로 전환하여 글자가 안 보이던 버그 전면 해결
- [x] AI 선택 버튼 및 도서 검색 엔진 선택 버튼 고대비 텍스트 색상 및 포커스 링 적용
- [x] 학생 로그인 시 도서/독서기록 미노출 버그 원천 해결: `handleLoginSuccess`에서 `authenticatedUser`와 `targetClassId`를 데이터 패치 함수에 직접 주입하여 React state 딜레이 없이 0.1초 만에 즉시 렌더링 보장 (새로고침 불필요)
- [x] `fetchBooks` 및 `fetchGlobalTimeline`에서 `targetClassId` 우선 적용으로 학생/교사 학급 데이터 패치 안정화
- [x] 학급 서재 도서 가시성 확립: 해당 학급 ID로 등록된 도서(학생 등록 책 + 교사가 학급에서 학생과 함께 보려고 등록한 책)를 학급 서재에 100% 통합 노출
- [x] `v4.4.5` 버전 bump 및 동적 buildId(`build-v4.4.5-timestamp`) 적용 완료

## 20단계: 도서 관리 모달 복원·교사 관리 권한 부여·Gemini 402 친절 에러·LG EXAONE 방어 (완료)
- [x] 도서 상세 모달 내 `[ ⚙️ 도서 관리 ]` 모달 JSX 복원: 도서명, 저자, 출판사, 전체 쪽수, 표지 URL, 책 소개 수정 폼 및 도서 삭제 UI 완벽 복원
- [x] 교사 관리 권한(`canManageBook`) 도입: 본인 도서뿐 아니라 학급 지도 교사(`role === 'teacher'`)도 학생 도서의 잘못된 쪽수 수정 및 삭제가 가능하도록 권한 체계 정비
- [x] Google Gemini 402(선불 크레딧 소진) 에러 친절 가이드 제공: 원시 JSON 팝업 대신 무료 티어(Free Tier) 새 API 키 발급 및 Vercel 등록 방법을 명확히 안내
- [x] LG EXAONE AI 안정성 보강: Vercel 서버리스 타임아웃 방지(`maxDuration = 60`), `max_tokens: 2048`, 미연결 시 경고 및 클릭 방어 로직 적용
- [x] `v4.4.6` 버전 bump 및 동적 buildId(`build-v4.4.6-timestamp`) 적용 완료

## 21단계: Gemini 3.8 Flash 공식 최신 표준 모델 적용 및 EXAONE 429 지수 백오프 자동 재시도 (완료)
- [x] 구글 공식 신규 가성비 표준 모델 `gemini-3.8-flash` 확정 적용 (`lib/ai.ts`, `.env.example`): 구세대 2.5 폐지에 따른 404 원천 해결
- [x] LG EXAONE 429 Too Many Requests 방어: 2초 지수 백오프 자동 재시도 탑재 및 무료 티어 호출 한도(RPM) 안내 메시지 고도화
- [x] `v4.4.7` 버전 bump 및 동적 buildId(`build-v4.4.7-timestamp`) 적용 완료

## 22단계: Gemini 503(일시적 과부하) 자동 재시도 및 모델 폴백 체인 구축 (완료)
- [x] Gemini API 503 Service Unavailable (High Demand Spike) 대응 지수 백오프 자동 재시도 로직 구현
- [x] Gemini 다중 모델 자동 폴백 체인 구축 (`gemini-3.8-flash` 과부하 시 `gemini-3.7-flash`로 즉시 무중단 자동 전환)
- [x] 비전 OCR에도 503 재시도 및 친절 안내 적용
- [x] `v4.4.8` 버전 bump 및 동적 buildId(`build-v4.4.8-timestamp`) 적용 완료

## 23단계: Gemini 3.7 Flash 우선 가동·초고속 무대기 폴백·프론트엔드 안전 파싱 (완료)
- [x] 구글 서버 과부하가 심한 3.8 대신 현재 가장 안정적이고 빠른 `gemini-3.7-flash`를 1순위 모델로 확정
- [x] 503 감지 시 불필요한 슬립 대기를 제거하고 0초 즉시 폴백(Fast Fallback)으로 전환하여 Vercel 10초 타임아웃(504) 원천 차단
- [x] 프론트엔드(`app/page.tsx`) `rawText` 안전 파싱: Vercel HTML 응답 시 `Unexpected token 'A'` 파싱 에러 방어 및 친절 에러 팝업 보장
- [x] `v4.4.9` 버전 bump 및 동적 buildId(`build-v4.4.9-timestamp`) 적용 완료

## 24단계: AI 감상문 기능 및 EXAONE 전면 제거·나만의 감상문 직접 작성 단일화·Gemini OCR 최적화 (완료)
- [x] 상세 모달 내 `✨ AI 감상문` 탭 완전 제거 및 `📅 피드`, `✍️ 나의 감상문` 2대 탭 체계로 정돈
- [x] `✍️ 나의 감상문` 탭 개선: 인공지능 초안 의존을 탈피하고 직접 1인칭 독서 감상문을 작성하는 취지에 맞추어 제목·안내 문구 정돈 및 저장 버튼을 단순 명료한 `저장하기`로 간소화
- [x] 책 사진 OCR(문장 수집) 기능은 Google Gemini 비전(`gemini-3.7-flash`) 단독 엔진으로 안정화 유지
- [x] 불안정했던 LG EXAONE AI 기능 및 코드(`lib/ai.ts`) 전면 삭제
- [x] 서재 환경 설정 모달 내 'AI 엔진 선택 (감상문 & OCR)' 섹션 완전 제거 (Google Gemini OCR 단독 고정)
- [x] 사용법 튜토리얼(`SpotlightTutorial.tsx`), 개인정보처리방침, 저작권 및 레퍼런스(`AppInfoModals.tsx`), `README.md`, `.env.example` 등 전반의 AI 감상문/EXAONE 안내를 나만의 감상문 직접 작성 및 책 사진 비전 OCR로 갱신
- [x] `v4.5.0` 버전 bump, 동적 buildId(`build-v4.5.0-timestamp`) 갱신 및 프로덕션 빌드 무결성 검증 완료

## 25단계: dorms-check 보안 권고사항 반영 및 protection 보호 축 적용 완료
- [x] `next.config.js` 표준 HTTP 보안 헤더 탑재 (`X-Frame-Options: SAMEORIGIN`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, `X-DNS-Prefetch-Control`)
- [x] `app/layout.tsx` SEO 및 출처 메타 태그 보강 (`metadataBase`, `canonical`, `openGraph`, `twitter`)
- [x] 독립된 서비스 이용약관 페이지(`app/terms/page.tsx`) 신설 및 입장 화면(`LandingGate.tsx`)·메인 서재 푸터(`app/page.tsx`) 링크 연결
- [x] `dorms-check` 보호 축(`protection`) 인터뷰 진행 및 권리 프로필(`.dorms-check/rights-profile.json`) 생성
- [x] 보호 계획(`protect plan`) 수립 및 정규화 해시 검증
- [x] `protect apply`로 권리·이용 고지(`public/llms.txt`), 출처 안내(`public/usage.html`, `AGENTS.md`, `CLAUDE.md`, `dorms.json`), 기계용 robots(`public/robots.txt`, `.well-known/tdmrep.json`), 독점 라이선스(`LICENSE`), 증거팩 매니페스트 생성 및 산출물 주입 완료
- [x] `protect verify` 정적 무손상 검증 완료 (오류 0건 무결성 유지)

## 26단계: Gemini 3.5 Flash-Lite 모델 전환 및 독서기록(진도 작성) 사진 본문 OCR 추가 (완료)
- [x] Gemini 비전 OCR 모델을 가장 가볍고 초저지연인 `gemini-3.5-flash-lite`로 교체 (`lib/ai.ts`, `.env.example`, `README.md`, `PROJECT.md`)
- [x] 도서 상세 모달의 '진도 기록 남기기' 폼에 사진 첨부 및 AI OCR 텍스트 자동 추출 기능 탑재 (`app/page.tsx`)
- [x] 사진 첨부 시 노션 DB 일지(`logs`)에 이미지 URL 저장 및 타임라인 사진 카드 렌더링 연동 검증
- [x] 프로덕션 빌드 무결성 확인 및 Git 원격 저장소 배포 완료

## 27단계: 학급 서재 최근 독서기록 교사 개인 도서 혼입 차단 및 노션 페이지네이션 적용 (완료)
- [x] 노션 DB 100건 조회 제한 해제를 위한 공용 페이지네이션 헬퍼(`queryAllNotionDatabase`) 구축 및 `/api/books`, `/api/timeline` 적용
- [x] 일지/문장 등록 API(`/api/logs`, `/api/insights`) 및 프론트엔드(`app/page.tsx`)에서 기록의 `소속학급`을 반드시 원본 도서의 `소속학급`만 따르도록 수정 (교사 개인 책 기록 학급 ID 오염 방지)
- [x] 타임라인 API(`/api/timeline`)에서 글로벌 피드 학급 판별 기준을 원본 도서의 `소속학급` 최우선으로 변경하고 아카이브된 도서의 고아 기록 차단
- [x] 홈 탭(`HomeTab.tsx`)과 피드 탭(`FeedTab.tsx`)에서 현재 서재의 도서 목록에 존재하는 책의 기록만 표시하도록 이중 가드 적용

## 28단계: 도서 검색 엔진 도서관 정보나루(Data4Library) + 국립중앙도서관(NL) 하이브리드 전환 (완료)
- [x] `/api/search-books` 내 카카오 검색을 도서관 정보나루(`srchBooks` 목록 + `srchDtlList` 책소개/표지 + NL 쪽수 병렬 조회) 하이브리드 방식으로 교체 (`DATA4LIBRARY_API_KEY`)
- [x] 프론트엔드(`app/page.tsx`, `HomeTab.tsx`, `AppInfoModals.tsx`, `SpotlightTutorial.tsx`) 검색 엔진 타입·배지·설정·저작권/개인정보 안내 전면 갱신 (기존 `kakao` 캐시 자동 마이그레이션 포함)
- [x] `.env.example`, `README.md`, `PROJECT.md`, `docs/DECISIONS.md` 문서 최신화 및 프로덕션 빌드 검증 후 GitHub 푸시 완료

## 29단계: 로드맵 1단계 — 서버 인증과 역할·학급 권한 검증 (완료)
- [x] 서명된 HttpOnly 세션 쿠키 모듈(`lib/session.ts`) 및 `/api/auth/me`, `/api/auth/logout` 신설
- [x] 로그인·가입(`/api/auth/login`, `/api/auth/register`, `/api/users`) 응답 및 클라이언트 `localStorage`에서 평문 PIN 제거
- [x] 학급 관리(`/api/classes`, `/api/classes/students`, `/api/classes/reset-pin`) 교사·담당 학급 검증 및 학생 목록 평문 PIN 제거
- [x] 도서·일지·문장·감상문·타임라인·공감·OCR·마이그레이션 API 전체 서버 세션/소유권/학급 격리 검증 적용 (미설정 시 fail-closed)
- [x] 프로덕션 빌드 통과 및 로컬 역할별(비로그인·위조·학생·교사·로그아웃) 22개 시나리오 HTTP 검증 전원 통과

## 30단계: 로드맵 2단계 — 학생 정보 보호 및 운영 안내 정비 (완료)
- [x] PIN `scrypt` 랜덤 솔트 단방향 암호화 모듈(`lib/pin.ts`) 신설 및 가입/로그인/초기화/기존 평문 자동 업그레이드 연동
- [x] 본인 독서기록(도서·일지·문장) JSON 내보내기 API(`/api/users/export`) 및 설정 모달 다운로드 버튼 추가
- [x] 가입 화면(`LandingGate.tsx`), 개인정보처리방침(`AppInfoModals.tsx`), 서비스 이용약관(`app/terms/page.tsx`), `PROJECT.md`를 실제 동작과 학교 운영 기준으로 전면 일치화
- [x] 프로덕션 빌드 통과, PIN 해시 단위 테스트 및 `/api/users/export`·`/terms` HTTP 검증 완료 후 GitHub 푸시

## 31단계: 로드맵 3단계 — 학급별 범위 필터 및 100건 이상 조회 누락 방지 (완료)
- [x] 공용 노션 헬퍼(`queryBooksByClassFilter`, `queryNotionByRelatedBookIds`, `listAllNotionBlocks`) 추가 (`lib/notion.ts`)
- [x] `/api/books` 범위 확정 후 학급 필터·일지/문장 80개 청크 전체 페이지네이션 및 최대 읽은 쪽수(`Math.max`) 진도 롤업 적용
- [x] `/api/timeline` 글로벌·개별 도서 조회 및 본문 블록 파싱의 100건 제한 완전 해제
- [x] `/api/classes`, `/api/classes/students`, `/api/users/migrate`, `/api/books` DELETE 쿼리 전체 페이지네이션 전환
- [x] 프로덕션 빌드, 250건/120권 모의 검증 및 라이브 HTTP 권한 테스트(10/10 통과) 후 GitHub 푸시

## 32단계: 로드맵 4단계 — 기록별 공개 범위 선택 및 서버 필터링 (완료)
- [x] 공용 공개 범위 모듈(`lib/visibility.ts`), 타입(`RecordVisibility`), 노션 `공개범위` Select 속성 자동 보강 헬퍼(`ensureVisibilityProperty`) 추가
- [x] 독서일지·문장수집·감상문 API(`/api/logs`, `/api/insights`, `/api/my-report`, `/api/like`, `/api/users/export`) 공개 범위 저장·수정·차단 적용
- [x] 타임라인 API(`/api/timeline`) 서버 응답 단 공개 범위 필터링(본문·사진·최신 감상문 일괄 보호) 및 기존 학급 기록 보수적 기본값(`담당 교사와 공유`) 적용
- [x] 상세 모달 작성 폼 3단계 선택기, 본인 기록 즉시 변경 `<select>`, 감상문 비공개 안내 박스 및 홈·피드 뱃지 UI 연동
- [x] 프로덕션 빌드, 12개 권한 매트릭스 + 라이브 API 검증(19/19 통과) 후 GitHub 푸시

## 33단계: 로드맵 5단계 — 교사용 학급 독서 대시보드 (완료)
- [x] 대시보드 집계 순수 모듈(`lib/teacherDashboard.ts`) 신설 (`private` 기록 제외, 첫 기록 필요·피드백 필요 우선 정렬)
- [x] 교사용 대시보드 API(`/api/classes/dashboard`) 신설 (교사·담당 학급 검증, 전체 페이지네이션, `교사피드백` 사전 호환)
- [x] 대시보드 모달(`components/TeacherDashboardModal.tsx`) 및 교사 배너 `[📊 독서 대시보드]` 버튼·기록 바로가기 연동
- [x] 프로덕션 빌드, 집계 단위 테스트 및 권한 HTTP 테스트(8/8 통과) 후 GitHub 푸시

## 34단계: 로드맵 6단계 — 교사 피드백과 교과별 독서 질문 (완료)
- [x] 타입(`teacherFeedback`, `readingQuestion`, `studentReply`) 및 노션 속성 자동 보강 헬퍼(`ensureFeedbackProperties`) 추가
- [x] 피드백·질문·답변 API(`/api/feedback`) 신설 (교사·담당 학급 검증, `private` 차단, 학생 본인 이어쓰기 제한)
- [x] 타임라인·내보내기 API 및 상세 모달 대화형 피드백 박스(`components/RecordFeedbackBox.tsx`, 교과별 5종 질문 프리셋) 연동
- [x] 프로덕션 빌드 및 HTTP 권한·필드 검증(6/6 통과) 후 GitHub 푸시
