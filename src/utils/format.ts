import axios from "axios";
import type { Kind, SignatureFilters, Tab } from "../types/pattern";

/** 탭 순서 · 이름 · 설명 (목업 그대로) */
export const KINDS: { kind: Kind; label: string; desc: string }[] = [
  { kind: "hdb", label: "HDB", desc: "파일 MD5 + 크기" },
  { kind: "hsb", label: "HSB", desc: "파일 SHA256 + 크기" },
  { kind: "ihb", label: "IHB", desc: "import 해시 + 함수 개수" },
  { kind: "mdb", label: "MDB", desc: "PE 섹션 해시 + 크기" },
  { kind: "ldb", label: "LDB", desc: "서브시그 AND 조합" },
];

export const KIND_LABEL: Record<Kind, string> = { hdb: "HDB", hsb: "HSB", ihb: "IHB", mdb: "MDB", ldb: "LDB" };

/** 전체 탭 — 맨 앞, 주소에 kind 가 없으면 이 탭 */
export const ALL_TAB = { label: "전체", desc: "다섯 종류를 등록일 순으로 함께" };

/** 배포 거르기가 있는 종류 (BE HAS_DEPLOY) */
export const HAS_DEPLOY: Kind[] = ["hdb", "ihb", "mdb"];
/** 영역 거르기가 있는 종류 (BE HAS_SECTION) */
export const HAS_SECTION: Kind[] = ["mdb"];
/** 예외 키 표가 있는 종류 (BE EXC_MODEL) */
export const HAS_EXCEPT_KEYS: Kind[] = ["ihb", "mdb"];

/** 예외 키도 같이 찾는 검색인가 — IHB · MDB(전체 탭 포함)에서 검색어가 해시(16자 hex) 전체값일 때
 *  (BE query.parse_q · key_hash_query · search_all.is_keyed 와 같은 판단) */
export function isKeyedSearch(tab: Tab, q: string | undefined): boolean {
  return (tab === "all" || HAS_EXCEPT_KEYS.includes(tab)) && /^[0-9a-fA-F]{16}$/.test((q ?? "").trim());
}

/** 구분 칸을 보일까 — BE 와 같은 규칙 (리뷰 반영 2026-12-17, 화면 · CSV 같게 · 쪽마다 바뀌지 않게)
 *  - IHB · MDB(· 전체 탭) 16자 해시 검색
 *  - 근거 샘플로 거른 IHB · MDB 탭, 또는 전체 탭(해시가 32 · 64자라 HDB · HSB 만 찾는 경우 빼고) */
export function showsSourceColumn(tab: Tab, f: { q?: string; sample?: string }): boolean {
  if (isKeyedSearch(tab, f.q)) return true;
  if (!f.sample) return false;
  if (tab === "all") {
    const len = hashLength(f.q);
    return len !== 32 && len !== 64;
  }
  return HAS_EXCEPT_KEYS.includes(tab);
}

/** 근거 샘플 칸 — MD5 32자리 16진수 */
export function isMd5(v: string | undefined): boolean {
  return /^[0-9a-fA-F]{32}$/.test((v ?? "").trim());
}

/** 전체 탭 해시 검색 — 길이로 종류를 고른다 (BE search_all.hash_kinds: 16 → IHB · MDB, 32 → HDB, 64 → HSB) */
export function hashLength(q: string | undefined): 16 | 32 | 64 | null {
  const s = (q ?? "").trim();
  if (!/^[0-9a-fA-F]+$/.test(s)) return null;
  return s.length === 16 || s.length === 32 || s.length === 64 ? s.length : null;
}

export const SECTIONS = ["code", "dotnet_strings", "dotnet_blob"];

export function isKind(v: string | null): v is Kind {
  return v === "hdb" || v === "hsb" || v === "ihb" || v === "mdb" || v === "ldb";
}

/** 그 탭에 없는 조건을 지운다 (BE 는 400 으로 막는다). 전체 탭: 배포는 남기고(HSB · LDB 는 BE 가 뺀다) 영역은 없다 */
export function filtersFor(tab: Tab, f: SignatureFilters): SignatureFilters {
  const out: SignatureFilters = { ...f };
  if (tab !== "all" && !HAS_DEPLOY.includes(tab)) delete out.deployed;
  if (tab === "all" || !HAS_SECTION.includes(tab)) delete out.section;
  if (out.date_by === "reg") delete out.date_by; // 기본값
  for (const k of Object.keys(out) as (keyof SignatureFilters)[]) if (!out[k]) delete out[k];
  return out;
}

export function fmtNum(n: number | null | undefined): string {
  return n == null ? "-" : n.toLocaleString("ko-KR");
}

export function fmtDate(iso: string | null | undefined): string {
  return iso ? iso.slice(0, 10) : "-";
}

export function fmtDateTime(iso: string | null | undefined): string {
  return iso ? iso.slice(0, 16).replace("T", " ") : "-";
}

/** 서브시그 범위 — null 은 정해지지 않음, 0 은 정확 */
export function rangeLabel(r: number | null): string {
  if (r == null) return "-";
  return r === 0 ? "정확" : `±${r}`;
}

/** API 에러를 표 오류 문구로. BE 400 · 404 detail 은 그대로 보인다. */
export function errorText(e: unknown): string {
  if (axios.isAxiosError(e)) {
    const detail = e.response?.data?.detail;
    if (typeof detail === "string") return detail;
    if (Array.isArray(detail)) return "검색 조건 형식이 맞지 않습니다";
    if (!e.response) return "서버에 연결하지 못했습니다";
    if (e.response.status === 403) return "권한이 없습니다";
    if (e.response.status >= 500) return "서버가 응답하지 않습니다. 잠시 후 다시 시도하세요";
  }
  return "요청을 처리하지 못했습니다. 잠시 후 다시 시도하세요";
}

/** CSV 내보내기 줄 수 상한 — BE export.csv 와 같은 값 */
export const EXPORT_CSV_MAX_ROWS = 100000;
