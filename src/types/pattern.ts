/** BE pattern_service src/schemas.py 와 같은 이름 · 칸 */

export type Kind = "hdb" | "hsb" | "ihb" | "mdb" | "ldb";

/** 검색 탭 — 종류 다섯 + 전체(다섯 종류를 한 목록으로, BE GET /signatures/all) */
export type Tab = Kind | "all";

export type SectionType = "code" | "dotnet_strings" | "dotnet_blob";

export interface SignatureRow {
  id: number;
  kind: Kind;
  diagname: string;
  category: string;
  family: string;
  poly: number;
  /** 소문자 hex (ldb 는 null) */
  hash: string | null;
  size: number | null;
  /** ihb: import 함수 개수 */
  count: number | null;
  /** mdb */
  section_type: SectionType | null;
  /** ldb */
  cluster_id: number | null;
  /** ldb: 클러스터 멤버 수 */
  member_count: number | null;
  /** ldb */
  subsig_count: number | null;
  register_date: string;
  latest_date: string;
  /** hsb */
  expire_date: string | null;
  /** hsb · ldb 는 null */
  seen_count: number | null;
  score: number;
  /** ldb 는 null */
  detect_ratio: number | null;
  is_except: boolean;
  /** hsb · ldb 는 null */
  deployed: boolean | null;
}

/** 예외 키 표(exception_ihb · exception_mdb) 한 행 — 검색 줄에 붙는다 */
export interface ExceptKeyRef {
  id: number;
  register_date: string;
  seen_count: number;
  sample_id: number | null;
  sample_pool: "white" | "exception" | null;
}

/** 검색 목록 한 줄 (BE SearchRow). IHB · MDB 해시 검색이면 예외 키 줄도 온다.
 *  - pattern: 패턴만 · both: 같은 키가 예외 키 표에도 있음 · exception: 예외 키만 (패턴 칸은 null) */
export interface SearchRow extends Omit<SignatureRow, "id" | "diagname" | "category" | "family" | "poly" | "register_date" | "latest_date" | "score" | "is_except"> {
  id: number | null;
  diagname: string | null;
  category: string | null;
  family: string | null;
  poly: number | null;
  register_date: string | null;
  latest_date: string | null;
  score: number | null;
  is_except: boolean | null;
  /** IHB · MDB 해시 검색일 때만 온다 (그 밖은 없음 = 패턴) */
  source?: "pattern" | "exception" | "both";
  except_key?: ExceptKeyRef | null;
}

export interface SampleRef {
  id: number;
  md5: string;
  sha256: string | null;
  file_size: number;
}

export interface Subsig {
  subsig_idx: number;
  offset_value: number;
  offset_range: number | null;
  signature: string;
}

export interface ExceptionEvent {
  created_date: string;
  /** 1=예외, 0=해제 */
  action: number;
  reason: number;
  reason_name: string | null;
  actor: string;
  desc: string | null;
}

export interface SignatureDetail extends SignatureRow {
  /** hdb · hsb · ihb · mdb 근거 샘플 (없으면 null) */
  sample: SampleRef | null;
  /** ldb 대표 샘플 */
  representative_sample: SampleRef | null;
  /** ldb */
  subsigs: Subsig[];
  exceptions: ExceptionEvent[];
}

/** 예외 키 한 건 (BE ExceptKeyDetail). sample 은 sample_pool 이 exception 일 때만 */
export interface ExceptKeyDetail {
  id: number;
  kind: Kind;
  hash: string;
  count: number | null;
  size: number | null;
  section_type: SectionType | null;
  register_date: string;
  seen_count: number;
  sample_id: number | null;
  sample_pool: "white" | "exception" | null;
  sample: SampleRef | null;
}

export interface KindCount {
  kind: Kind;
  total: number;
}

export interface SignatureSummary {
  kinds: KindCount[];
  cached_at: string;
}

/** 검색 조건 — URL 쿼리와 같은 이름 · 문자열 값 */
export interface SignatureFilters {
  q?: string;
  except?: "0" | "1";
  deployed?: "0" | "1";
  section?: string;
  date_by?: "reg" | "seen";
  days?: string;
  /** 기간 시작 · 끝 YYYY-MM-DD (통계 막대에서 넘어올 때). date_by 기준 */
  from?: string;
  to?: string;
  /** 근거 샘플 MD5 (32자리 hex) — 그 샘플이 근거인 패턴만 (예외 · 화이트 샘플이면 IHB · MDB 예외 키 줄). 탭을 바꿔도 남는다 */
  sample?: string;
}
