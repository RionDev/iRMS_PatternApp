/** BE pattern_service src/schemas.py 와 같은 이름 · 칸 */

export type Kind = "hdb" | "hsb" | "ihb" | "mdb" | "ldb";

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
}
