# iRMS 패턴 App

패턴 앱 — photon 패턴(HDB · HSB · IHB · MDB · LDB)과 Tachyon 패턴(isarc-db, 읽기만)을 종류 탭으로 찾아본다. API 는 BE `pattern_service`(`/api/pattern/*`), Tachyon 근거 샘플 받기만 샘플 앱 서비스(`/api/sample/tachyon/*`). 검색 · 통계는 photon-db 읽기, 예외 · 등록 메뉴는 photon-db 에 쓴다(BE 가 쓰기 연결을 따로 가진다).

## 책임

- 메뉴 "패턴 검색" 그룹 아래 하위 메뉴 두 개(`navigation.tsx` `SEARCH_PAGES`): **Photon 패턴** `/`(지금 검색 화면, 주소 그대로 — 샘플 앱 링크 `/pattern/?…` · 즐겨찾기 안 깨짐, 화면 제목 "Photon 패턴") · **Tachyon 패턴** `/tachyon`(아래 "Tachyon 패턴"). 서로 섞지 않는다
- 패턴 검색 `/` (`pages/SearchPage`): 종류 탭(맨 앞 전체, 탭 옆 숫자 = summary 전체 행 수 · 전체는 합, 오른쪽 = 탭 설명) · 검색 한 줄 · 표 · 행 클릭 시 Drawer 상세
- 전체 탭(주소에 kind 가 없으면 이 탭 — 기본): BE `GET /signatures/all`(with_except_keys 안 보냄 — 16자 해시면 BE 가 늘 같이 찾음). 칸 `[구분] 종류 · 진단명 · 패턴 값 · 세부 · 등록일 · 마지막 관측 · 관측 수 · 점수 · 예외 · 배포`(패턴 값 = 해시 또는 LDB "클러스터 N", 세부 = 크기 / 함수 N개 / 크기 · 영역 / 서브시그 N개, 없는 값 "-"). 배포 거르기는 남기고(HSB · LDB 는 BE 가 빼고 표 위 한 줄 알림) 영역은 숨긴다. 해시 검색이면 길이별 종류를 표 위 한 줄로 알린다(16 IHB · MDB, 32 HDB, 64 HSB). 구분 칸은 16자 해시일 때만. 상세는 줄의 종류 상세 그대로. CSV `/signatures/all/export.csv`(칸 펼침)
- 검색어는 진단명(`카테고리/패밀리.변종.종류글자`, 단어 하나면 패밀리 포함 · 카테고리 일치) 또는 해시 전체값. 해석은 BE 가 한다
- 거르기: 예외 여부(전 종류), 배포 여부(HDB · IHB · MDB · 전체), 영역(MDB 탭), 등록일 · 마지막 관측일 기준 최근 N일
- 상세: 패턴 칸 · 근거 샘플(LDB 는 대표 샘플 + 서브시그) · 예외 이력, "진단명 복사" · "샘플 MD5 복사"(근거 샘플 있을 때)
- 예외 키 같이 보이기: 종류 탭 목록 · CSV 는 늘 `with_except_keys=true` 로 부른다. IHB · MDB 탭(과 전체 탭)에서 해시(16자 hex)로 찾을 때만(`utils/format` `isKeyedSearch`) 예외 키 표(exception_ihb · exception_mdb)도 같이 와서 맨 앞 "구분" 칸(패턴 · 예외 키)에 보인다. CSV 도 같은 칸 · 같은 값(등록일 · 관측 수는 예외 키 값), 끝에 패턴 등록일 · 패턴 관측 수. 같은 키(IHB 해시+함수 개수, MDB 해시+크기+영역)는 한 줄 "예외 키" — 진단명 · 마지막 관측 · 점수 · 예외 · 배포는 패턴 값, 등록일 · 관측 수는 예외 키 값. 예외 키만이면 패턴 칸 "-". 예외 · 배포 · 기간 거르기는 예외 키 든 줄에 안 걸리고 영역은 걸린다(BE). 상세는 `components/ExceptKeyDetail`(위 "예외 키 표 정보", 아래 패턴 상세 `SignatureDetail part`). 데몬이 예외 키로 무엇을 하는지는 화면에 적지 않는다
- HDB · HSB · LDB 탭 · 진단명 검색 · 기본 목록은 예전 그대로(패턴만, 구분 칸 없음)
- 통계 `/stats/*` (`stats/`, stats 기능): `등록` /stats/register · `패밀리` /stats/family · `근거 샘플` /stats/sample · `배포 · 예외` /stats/deploy, `/stats` → register(쿼리 유지). API 는 BE `/api/pattern/stats/*`(scheduler 가 채운 irms-db `stats_pattern_*`)
- 예외 · 등록 `/tools/*` (`tools/`, except 또는 register 기능): 사이드 메뉴 `예외 · 등록` 그룹.
  - `키 추출` /tools/extract: 파일 올리기 → phtracy 키 추출 → 결과 표에서 키를 골라 예외 창(except) · 등록 창(register). 작업은 만든 사람만 보고 24시간 뒤 지워진다
  - `진단명 예외` /tools/diag(except 만): 진단명을 줄마다 넣어 조회 → 조회된 패턴(호스트 전체 포함 선택)을 골라 예외 처리
  - API 는 BE `/api/pattern/jobs*` · `/api/pattern/register/*` · `/api/pattern/diag/*`
- 250 데몬 정책 화면("데몬 관리")은 이 앱에 두지 않는다 — 샘플 앱 `/sample/daemons`. 메뉴는 `패턴 검색` 그룹(Photon · Tachyon) + `예외 · 등록` 그룹(except 또는 register) + `통계` 그룹(stats 기능 있을 때만, `navigation.tsx`)

## 고유 규칙

- 독립 실행 시 Vite dev server 포트 3006, 게이트웨이 경로 `/pattern/`
- 화면 틀은 `components/PageShell`(앱 권한 + 메뉴), 목록은 `components/PagedTable`(tool 앱에서 복사, 칸이 많아 `dense` 로 좌우 여백을 줄인다) + common `usePagedNav`
- 탭 · 조건은 URL 쿼리(`kind · q · except · deployed · section · date_by · days`)가 정본. kind 가 없으면 전체 탭. 검색 버튼이 쿼리를 바꾸고 `usePagedNav` deps 는 쿼리 문자열. 탭을 바꾸면 그 탭에 없는 조건(배포 · 영역)은 쿼리에서 지운다 — BE 는 그런 조건을 400 으로 막는다(`utils/format.ts` `filtersFor`)
- 표 칸은 종류마다 다르다(목업 그대로, `SearchPage` `columnsFor`). HSB 전체 0건이면 표 대신 "등록된 HSB 패턴이 없습니다"
- BE 400 · 404 detail 은 표 · 상세 오류 문구로 그대로 보인다(`errorText`)
- 타입 `types/pattern.ts` 는 BE `schemas.py` 와 같은 이름 · 칸. 해시는 소문자 hex, 날짜는 ISO 문자열로 온다
- 검색 주소 쿼리 `from · to`(YYYY-MM-DD)는 통계 막대에서 넘어온 기간. 고르기에 없어 검색줄에 꼬리표로 보이고 × 로 지운다. 그대로 BE 목록 API 에 보낸다. 최근 N일(`days`)과 함께 쓰지 않는다 — 주소에 기간이 있으면 days 를 버리고, 기간 고르기를 바꾸면 from · to 를 지운다

## 통계 (`src/stats/`)

- 부품은 샘플 앱 `src/stats` 에서 필요한 것만 복사(EChart · SegmentedToggle · StatBody · useStat · view 유틸). 카드 · KPI · 가로 막대 · 표는 목업 모양으로 새로 둔다(`components/ChartCard · KpiCard · HBars · StatTable`)
- 보기 · 종류는 URL `?view=&kind=` 가 정본(`hooks/useStatsQuery`). view 가 없거나 틀리면 week 로 replace. 메뉴 링크에도 붙여 화면을 옮겨도 유지한다
- 급상승(`rising`)은 패밀리 순위만 `/stats/family/rising` 을 부르고, 다른 카드 · KPI 는 주간 값(`toApiView`) + "주간 기준"
- null(재관측 · 배포 · 배포율)은 "—" 로 보인다. 0 으로 바꾸지 않는다. id 0 이름은 BE 가 "알 수 없음" 으로 준다(패밀리 링크 없음)
- 일별 등록 막대 클릭 → `/?kind=<종류>&from=<날짜>&to=<날짜>`(전체 보기의 월 막대는 그 달 1일~말일), 패밀리 클릭 → `/?kind=<고른 종류>&q=<패밀리>`(종류를 안 골랐으면 kind 없이 → 전체 탭)
- 카테고리 비중의 "그 밖" 은 `HBars` `others` 로 막대 없이 마지막 줄, 막대 길이는 이름 있는 행 기준, `share` 로 비중(%)을 붙인다
- 카드 CSV 는 받은 값 그대로(`utils/csv.ts`, UTF-8 BOM, null 은 빈 칸, `= + - @` 탭 · CR 로 시작하는 문자열 칸은 앞에 `'`), 파일명 `pattern-stats-<카드>-<view>.csv`. export_csv 기능이 없으면 버튼을 숨긴다
- 통계 화면은 echarts 가 커서 lazy(`stats/pages/lazy.ts`) — stats 기능이 있으면 다른 화면에서 미리 받아 둔다
- 테스트: `npx vitest run src` (jsdom, `src/stats/test/setup.ts`)

## 예외 · 등록 (`src/tools/`)

- 서버에는 해시를 보내지 않는다. 키는 언제나 `KeyRef{file, node, key_id}`(`services/toolsService` `toRefs` 가 다른 칸을 버린다)
- 올리기는 multipart `files[]` + `root`, axios `onUploadProgress` 로 진행 막대, 기본 10초 한도는 끈다(`timeout: 0`)
- 작업은 URL `?job=<id>` 가 정본. "내 작업" 고르기(`GET /jobs`)로 24시간 안의 작업을 이어 연다
- `hooks/useJob`: 추출이나 예외 · 등록(`operation.state=running`)이 도는 동안만 1초마다 `GET /jobs/{id}`. 앞 요청이 끝난 뒤 다음을 걸고(겹치지 않음), 작업이 바뀌면 늦은 응답은 버린다
- 예외 창 · 등록 창은 모달, 단계 칸(✓ · ● · ! · ✕ · —, 툴팁 = tip) · [중지][닫기][시작]. 멈췄거나 중단된 작업이 있으면 그 줄을 보여 주고 "이어서 시작"(같은 키 묶음). 끝까지 반영한 줄의 키는 고르기에서 빠진다. 처리자는 로그인 이름 표시만
- 등록 창: 카테고리 · 패밀리를 정하면 미리보기(등록할 것 · 기등록 · 진단명 충돌 · 예외됨), 등록할 HSB 가 있으면 등록 사유 필수, IHB 줄은 ④ LDB 편입 체크
- 테스트는 서비스를 `vi.mock` 으로 바꿔 권한별 버튼 · KeyRef 만 보냄 · 진행 · 중지/이어서를 본다(`tools/pages/ExtractPage.test.tsx`)

## 앱·기능 권한 (필수)

- 페이지 진입은 `useAppAccess("/pattern")`, **API 를 부르는 메뉴·버튼은 모두 `useFeatures("/pattern").can(<기능 키>)` 로 숨긴다**
- 기능 키는 `src/features.ts` — BE `src/features.py` 와 같은 값. `view`(패턴 보기, Member~), `stats`(패턴 통계, 통계 메뉴), `export_csv`(CSV 내보내기, 카드 CSV 버튼), `except`(패턴 예외 — 예외 버튼 · 진단명 예외 메뉴), `register`(패턴 등록 — 등록 버튼). 키 추출 화면은 except 또는 register. view 가 없으면 "패턴을 볼 권한이 없습니다"
- 역할(`user.role === ...`)로 직접 분기하지 않는다 — 직위·팀 제한은 관리자가 admin 앱 → 앱 상세 → 기능 권한에서 정한다
- 새 기능이면 BE 에 먼저 추가한다
- FE 는 숨기기만 한다. 실제 차단은 BE `feature_dependency` 가 JWT·API 키 모두 같은 규칙으로 한다 (403). 상세: `common/docs/auth.md` "useFeatures"

## 근거 샘플 칸 (2026-12-17, 목업 sample-pools v2 ④)

- 모든 탭 검색바에 "근거 샘플"(MD5) 칸 — 주소 키 `sample`(`FILTER_KEYS`), 탭을 바꿔도 남고 × 로 지운다. 직접 넣으면 32자리 hex 만 받는다(아니면 요청 없이 "MD5 32자리")
- BE `?sample=` 를 목록 · CSV · 탭 숫자(`getSummary(sample)`) 모두에 보낸다. 예외 · 화이트 근거 샘플이면 BE 가 IHB · MDB(· 전체) 줄에 `source` 를 줘 구분 칸이 보인다(`isKeyedSearch || items.some(source)`). 예외 키 줄 · 상세는 해시 검색과 같다
- 샘플 앱 상세 "이 샘플이 근거인 패턴"이 `/pattern/?kind=<k>&sample=<md5>` · `/pattern/?sample=<md5>` 로 지금 탭을 넘겨 온다(뒤로 가기로 돌아감)
- 근거 샘플로 거른 HSB 0 은 "등록된 HSB 패턴이 없습니다" 가 아니라 빈 결과

## Tachyon 패턴 (`src/tachyon/`, 2026-12-17 목업 tachyon v3)

- 탭 6개(PE · P2E · P3E · PPE · Script · Binary, 기본 PE — 주소에 kind 없음). 탭 숫자는 조건이 없으면 BE `/tachyon/summary`(통계 표, 매일 갱신), 조건이 있으면 지금 탭만 목록 건수("1만+" · "?"), 오른쪽 글도 "조건이 있으면 지금 탭 숫자만 다시 셈"
- PPE · Script · Binary 는 하위 종류 칩(BE `/tachyon/subtypes` — 그 표에 실제 있는 타입만, 이름은 BE 가 줄인 것: VB · ELF · Delphi · .NET / VBS · CRC · CRC-JS · CRC-VBS · CRC-PHP / Binary 는 그대로, 원래 이름은 툴팁. 주소 `sub`)
- 검색 칸(두 줄): 조건 고르기 하나 — 샘플 MD5(여러 개, 붙여 넣은 줄바꿈은 `,` 로) · 진단명(분류 고르기 + 이름 앞부분, 주소 `diag`·`category`) · 타사 진단명(앞부분) · CRC 키(종류마다 형식) / 등록일(최근 N일 `days` → 부를 때 `from`) · 패턴 상태(`state` release_state `,`). 주소가 정본(뒤로 가기). 탭을 바꾸면 조건은 남고 CRC 키 · 하위 종류는 지운다(`format.toTParams`)
- 표 칸은 종류마다(`TachyonPage` `columnsFor`): PE 계열 CRC1~4 · 파일 크기, Script CRC · SHA256, Binary 패턴 MD5. 샘플 MD5 는 줄여 보이고 없으면 "샘플 없음". 진단명 이름을 못 찾으면 `분류.?`
- 정렬은 BE 가 정한다(응답 `order`): 진단명 조건이면 "진단명순"(진단명 인덱스 순서), 그 밖은 "최근 등록순"(등록일 조건이면 등록일 · id 역순) — 건수 줄 · 안내 문구가 이 말을 따른다
- 건수는 목록을 먼저 그린 뒤 따로 `GET /tachyon/{kind}/count`(첫 쪽에 다 들어오면 부르지 않음, 리뷰 M1). 건수 줄: 조건 없음 "최근 등록순"(바닥에 "탭 숫자 = 통계 표 값, 하루 늦을 수 있음 (PPE 는 10분마다 셈)"), 있으면 "세는 중…" → "N건" · "1만 건 넘음"(+ 파란 안내) · "건수를 세지 못했어요"(+ 안내). BE 408 too_slow 는 주황 안내 "검색이 10초를 넘어 멈췄어요. 분류나 등록일로 좁혀 주세요.", 429 busy 는 "검색이 몰려 있어요. 잠시 뒤 다시 해 주세요." 쪽 넘김은 자체 `Pager`(건수를 모르면 "N 쪽", 1만 넘음은 "+")
- 열린 상세는 주소 `id` 에 둔다(목록 쿼리 · 다시 마운트에는 안 섞음) — "샘플 앱에서 보기" 뒤 뒤로 가기로 돌아오면 서랍이 다시 열린다(리뷰 M12). 쪽 번호는 주소에 없다
- 상세 서랍(`TachyonDetail`): 패턴 · 진단명 · 근거 샘플 · 예외 이력. "샘플 받기 (ZIP)" 는 샘플 앱 `download` 권한(`SAMPLE_DOWNLOAD`)이 있을 때만 — 열 때 `/api/sample/tachyon/{id}/file` 로 파일이 있는지 보고 없으면 끄고 "서버에 파일이 없어요", 근거 샘플이 없으면 "근거 샘플이 없는 패턴이에요". 받기 실패는 `file_missing` "저장소에 파일이 없어요. 저장 서버에서 지워졌거나 옮겨졌어요." / `fetch_failed` "저장소에 연결하지 못했어요. 잠시 뒤 다시 받아 주세요."(샘플 앱과 같은 말), 상태 코드가 없거나 5xx 면 "받지 못했어요. 잠시 뒤 다시 해 주세요."(리뷰 M11). "MD5 복사", "샘플 앱에서 보기"(BE `in_photon` + 샘플 앱 search 권한, `goTo('/sample/?hash=<md5>')` 지금 탭 이동)
- 쓰기(패턴 수정 · 예외 처리 · 진단명 변경)는 없다(다음 차례). 테스트 `src/tachyon/TachyonPage.test.tsx`

## 사용 안내

- `pattern/search@4`: 종류 탭(전체가 기본, 숫자는 근거 샘플 기준) · 검색(진단명 형식 예, 종류 글자, 전체 탭 해시 길이, 해시면 예외 키도) · 근거 샘플 칸 · 거르기 · 표(구분 칸) · CSV · 상세(첫 줄, 예외 키 상세). 2026-12-17 근거 샘플 단계를 더해 @3 → @4(한 번 다시 뜬다). 화면에 기능을 더하면 안내 단계도 같이 고친다
- `pattern/tachyon@1`: Tachyon 종류 탭 · 하위 종류 · 검색(조건 고르기) · 거르기(1만 넘음 · 10초 멈춤) · 표 · 상세/샘플 받기(첫 줄). Photon 화면 guide id 는 그대로
- `pattern/tools-extract`: 파일 올리기 · 내 작업 · 진행 · 거르기 · 결과 표 · 예외 · 등록 (`tools/utils/guide.ts`)
- `pattern/stats-register` · `pattern/stats-family` · `pattern/stats-sample` · `pattern/stats-deploy`: 공통 앞 단계(메뉴 · 보기 · 종류 · 요약, `stats/utils/guide.ts`) + 화면 카드 + CSV
