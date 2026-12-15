# iRMS 패턴 App

패턴 앱 — photon 패턴(HDB · HSB · IHB · MDB · LDB)을 종류 탭으로 찾아보고, 패턴 등록 데몬 3개의 정책을 고친다. API 는 BE `pattern_service`(`/api/pattern/*`). 패턴은 보기만 한다(수정 · 공개 API · 샘플 앱 링크 없음).

## 책임

- 패턴 검색 `/` (`pages/SearchPage`): 종류 탭(탭 옆 숫자 = summary 전체 행 수, 오른쪽 = 종류 설명) · 검색 한 줄 · 표 · 행 클릭 시 Drawer 상세
- 검색어는 진단명(`카테고리/패밀리.변종.종류글자`, 단어 하나면 패밀리 포함 · 카테고리 일치) 또는 해시 전체값. 해석은 BE 가 한다
- 거르기: 예외 여부(전 종류), 배포 여부(HDB · IHB · MDB), 영역(MDB), 등록일 · 마지막 관측일 기준 최근 N일
- 상세: 패턴 칸 · 근거 샘플(LDB 는 대표 샘플 + 서브시그) · 예외 이력, "진단명 복사" · "샘플 MD5 복사"(근거 샘플 있을 때)
- 데몬 관리 `/daemons` (`pages/DaemonsPage`): photon-db `policy_daemon` 의 250 데몬 3개(NpClusmal · NpRegiMal · NpSigExt) 카드 · 키별 입력 · 되돌리기 · 저장(확인 창). 2026-12-15 위협정보 앱 "데몬 정책" 화면을 내용 · 동작 그대로 옮김. 156 배포 데몬 3개는 업데이트 앱

## 고유 규칙

- 독립 실행 시 Vite dev server 포트 3006, 게이트웨이 경로 `/pattern/`
- 화면 틀은 `components/PageShell`(앱 권한 + 메뉴), 목록은 `components/PagedTable`(tool 앱에서 복사, 칸이 많아 `dense` 로 좌우 여백을 줄인다) + common `usePagedNav`
- 탭 · 조건은 URL 쿼리(`kind · q · except · deployed · section · date_by · days`)가 정본. 검색 버튼이 쿼리를 바꾸고 `usePagedNav` deps 는 쿼리 문자열. 탭을 바꾸면 그 탭에 없는 조건(배포 · 영역)은 쿼리에서 지운다 — BE 는 그런 조건을 400 으로 막는다(`utils/format.ts` `filtersFor`)
- 표 칸은 종류마다 다르다(목업 그대로, `SearchPage` `columnsFor`). HSB 전체 0건이면 표 대신 "등록된 HSB 패턴이 없습니다"
- BE 400 · 404 detail 은 표 · 상세 오류 문구로 그대로 보인다(`errorText`)
- 타입 `types/pattern.ts` 는 BE `schemas.py` 와 같은 이름 · 칸. 해시는 소문자 hex, 날짜는 ISO 문자열로 온다
- 데몬 관리는 BE 가 주는 키 명세(범위 · 정규식 · 길이 · 읽기 전용)로 칸을 그리고 `utils/policy.ts` 로 먼저 검사한다(업데이트 앱과 같은 방식). 규칙의 정본은 BE `policy_spec.py`, 실제로 막는 건 BE(400 · 409). 저장 오류는 확인 창 안에 BE 문구 그대로(`components/ConfirmModal` · `utils/error.ts`, 위협정보 앱에서 복사). 타입 `types/daemon.ts`
- 테스트 `npx vitest run src` (`utils/*.test.ts`). 그냥 `npm test` 는 common 테스트까지 돌아 jsdom 이 없어 오류가 난다

## 앱·기능 권한 (필수)

- 페이지 진입은 `useAppAccess("/pattern")`, **API 를 부르는 메뉴·버튼은 모두 `useFeatures("/pattern").can(<기능 키>)` 로 숨긴다**
- 기능 키는 `src/features.ts` — BE `src/features.py` 와 같은 값. `view`(패턴 보기, Member~) — 없으면 "패턴을 볼 권한이 없습니다". `daemon_view`(데몬 정책 조회, Member~) — 데몬 관리 메뉴 · 화면. `daemon_edit`(데몬 정책 변경, Lead~) — 입력 칸 · 되돌리기 · 저장
- 왼쪽 메뉴(`navigation.tsx`)는 권한 있는 것만 보인다. `/` 에 들어왔는데 `view` 가 없으면 볼 수 있는 첫 메뉴로 보낸다(tool 앱 Home 과 같은 방식)
- 역할(`user.role === ...`)로 직접 분기하지 않는다 — 직위·팀 제한은 관리자가 admin 앱 → 앱 상세 → 기능 권한에서 정한다
- 새 기능이면 BE 에 먼저 추가한다
- FE 는 숨기기만 한다. 실제 차단은 BE `feature_dependency` 가 JWT·API 키 모두 같은 규칙으로 한다 (403). 상세: `common/docs/auth.md` "useFeatures"

## 사용 안내

- `pattern/search`: 종류 탭 · 검색(진단명 형식 예) · 거르기 · 표 · 상세(첫 줄). 화면에 기능을 더하면 안내 단계도 같이 고친다
- `pattern/daemons`: 데몬 카드(🔒 · 빨간 칸) · 되돌리기 · 저장 — 위협정보 데몬 정책 안내 그대로
