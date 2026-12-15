# iRMS 패턴 App

iRMS 패턴 앱. photon 패턴(HDB · HSB · IHB · MDB · LDB)을 종류 탭으로 검색하고, 행을 누르면 오른쪽 창에 패턴 상세 · 근거 샘플 · LDB 서브시그 · 예외 이력을 보여 준다. 통계 메뉴(등록 · 패밀리 · 근거 샘플 · 배포 · 예외)는 보기(오늘 ~ 전체 · 급상승)와 종류를 골라 요약 숫자 · 차트 · 표를 보고, 카드마다 CSV 로 내려받는다. API 는 BE `pattern-service`(`/api/pattern/*`).

## 개발

```bash
npm install
npm run dev
```

기본 포트: 3006, 경로: `/pattern/`

## 빌드

```bash
npm run build   # tsc 타입 검사 + vite build
npx vitest run src
```
