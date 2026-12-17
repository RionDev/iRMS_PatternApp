/** tachyon 패턴 — BE pattern_service schemas.py Tachyon* 와 같은 칸 */
export type TKind = "pe" | "p2e" | "p3e" | "ppe" | "script" | "binary";

export interface TRow {
  id: number;
  kind: TKind;
  sub_type: number | null;
  sub_name: string | null;
  /** 분류.이름.크기.POLY — 이름을 못 찾으면 null */
  diagname: string | null;
  category: string | null;
  name: string | null;
  filesize: number | null;
  poly: string | null;
  release_state: number;
  release_name: string;
  /** PE 계열 CRC1~4 · script CRC (16진 8자리 대문자) */
  crc: string[] | null;
  pattern_size: number | null;
  sha256: string | null;
  hash: string | null;
  sample_md5: string | null;
  third_name: string | null;
  register_date: string | null;
}

export interface TPage {
  items: TRow[];
  next_cursor: string | null;
  has_more: boolean;
  /** 늘 null — 건수는 GET /tachyon/{kind}/count 로 따로 */
  total: number | null;
  total_capped: boolean;
  /** 정렬 — diag 진단명순(진단명 조건), reg 등록일 최근순, recent 최근 등록순 */
  order: "diag" | "reg" | "recent";
  snapshot_idx: number;
}

/** GET /tachyon/{kind}/count */
export interface TCount {
  /** 조건이 없으면 통계 표 값(PPE 는 센 값), 있으면 센 값(1만까지). 세다 10초를 넘으면 null */
  total: number | null;
  /** 1만 건을 넘음 */
  total_capped: boolean;
  total_from: "stats" | "count";
}

export interface TSummary {
  kinds: { kind: TKind; total: number | null }[];
}

export interface TOption {
  id: number;
  name: string;
  /** 하위 종류 — tachyon_filetype_desc 이름 그대로 (name 은 줄인 것) */
  full_name?: string;
}

export interface TSubtypes {
  ppe: TOption[];
  script: TOption[];
  binary: TOption[];
}

export interface TSample {
  id: number;
  md5: string;
  file_name: string | null;
  file_size: number;
  state: number;
  state_name: string;
  third_idx: number;
  third_vendor: string | null;
  third_name: string | null;
  locale_idx: number;
  register_date: string | null;
}

export interface TException {
  id: number;
  exception_date: string | null;
  action: number;
  action_name: string;
  rule: string | null;
  desc: string | null;
}

export interface TDetail {
  id: number;
  kind: TKind;
  sub_type: number | null;
  sub_name: string | null;
  release_state: number;
  release_name: string;
  register_date: string | null;
  crc: string[] | null;
  pattern_size: number | null;
  repair_state: number | null;
  hash_flag: number | null;
  cure_idx: number | null;
  except_flag: string | null;
  p3e_offset: string | null;
  p3e_size: number | null;
  p3e_crc: string | null;
  sha256: string | null;
  hash: string | null;
  diag: {
    diagname: string | null;
    category: string | null;
    category_id: number | null;
    name: string | null;
    filesize: number | null;
    poly: string | null;
    poly_value: number | null;
  };
  sample: TSample | null;
  exceptions: TException[];
  /** 같은 MD5 가 샘플 앱(photon)에 있다 */
  in_photon: boolean;
}

/** 샘플 앱 GET /api/sample/tachyon/{id}/file */
export interface TFileStatus {
  exists: boolean;
  size: number | null;
  reason: "not_stored" | "file_missing" | "fetch_failed" | null;
}

/** 조건 고르기 — 하나만 쓴다 */
export type TCond = "md5" | "diag" | "third" | "crc";

/** 주소 쿼리 = 화면 조건 (정본) */
export interface TFilters {
  md5?: string;
  diag?: string;
  category?: string;
  third?: string;
  crc?: string;
  /** 최근 N일 (등록일) — 부를 때 from 으로 바꾼다 */
  days?: string;
  /** 패턴 상태 고르기 (release_state , 로) */
  state?: string;
  sub?: string;
}
