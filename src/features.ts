/**
 * 패턴 앱 기능 키 — BE pattern_service src/features.py 와 같은 값.
 * 관리자가 admin 앱 → 앱 상세 → 기능 권한에서 기능별 최소 등급·허용 팀을 정한다.
 * 화면은 useFeatures(PATTERN_APP).can(키) 로 화면·버튼을 숨기고, 실제 차단은 BE 가 한다.
 */
export const PATTERN_APP = "/pattern";

export const PatternFeature = {
  /** 패턴 검색 · 상세 보기 */
  VIEW: "view",
  /** 통계 메뉴 (등록 · 패밀리 · 근거 샘플 · 배포 · 예외) */
  STATS: "stats",
  /** CSV 내보내기 — 통계 카드 CSV · 패턴 검색 결과 CSV */
  EXPORT_CSV: "export_csv",
  /** 키 예외 · 진단명 예외 (키 추출 화면은 except 또는 register 중 하나라도 있으면) */
  EXCEPT: "except",
  /** 수동 등록(+클러스터 편입) */
  REGISTER: "register",
} as const;

/** 샘플 앱 — 패턴 상세 "샘플 앱에서 보기" 는 샘플 앱 search 권한이 있을 때만 보인다 (값은 샘플 앱 features.ts 와 같음) */
export const SAMPLE_APP = "/sample";
export const SAMPLE_SEARCH = "search";
/** 샘플 앱 다운로드 — Tachyon 패턴 상세 "샘플 받기 (ZIP)" 는 이 권한이 있을 때만 (BE 샘플 서비스가 같은 기능으로 막는다) */
export const SAMPLE_DOWNLOAD = "download";
