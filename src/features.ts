/**
 * 패턴 앱 기능 키 — BE pattern_service src/features.py 와 같은 값.
 * 관리자가 admin 앱 → 앱 상세 → 기능 권한에서 기능별 최소 등급·허용 팀을 정한다.
 * 화면은 useFeatures(PATTERN_APP).can(키) 로 화면·버튼을 숨기고, 실제 차단은 BE 가 한다.
 */
export const PATTERN_APP = "/pattern";

export const PatternFeature = {
  /** 패턴 검색 · 상세 보기 */
  VIEW: "view",
  /** 데몬 관리 화면 · 메뉴 — 데몬 정책 조회 (Member~) */
  DAEMON_VIEW: "daemon_view",
  /** 데몬 정책 저장 · 되돌리기 버튼, 입력 칸 (Lead~) */
  DAEMON_EDIT: "daemon_edit",
} as const;
