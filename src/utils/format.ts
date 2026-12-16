import axios from "axios";
import type { Kind, SignatureFilters } from "../types/pattern";

/** 탭 순서 · 이름 · 설명 (목업 그대로) */
export const KINDS: { kind: Kind; label: string; desc: string }[] = [
  { kind: "hdb", label: "HDB", desc: "파일 MD5 + 크기" },
  { kind: "hsb", label: "HSB", desc: "파일 SHA256 + 크기" },
  { kind: "ihb", label: "IHB", desc: "import 해시 + 함수 개수" },
  { kind: "mdb", label: "MDB", desc: "PE 섹션 해시 + 크기" },
  { kind: "ldb", label: "LDB", desc: "서브시그 AND 조합" },
];

export const KIND_LABEL: Record<Kind, string> = { hdb: "HDB", hsb: "HSB", ihb: "IHB", mdb: "MDB", ldb: "LDB" };

/** 배포 거르기가 있는 종류 (BE HAS_DEPLOY) */
export const HAS_DEPLOY: Kind[] = ["hdb", "ihb", "mdb"];
/** 영역 거르기가 있는 종류 (BE HAS_SECTION) */
export const HAS_SECTION: Kind[] = ["mdb"];
/** 예외 키 표가 있는 종류 (BE EXC_MODEL) */
export const HAS_EXCEPT_KEYS: Kind[] = ["ihb", "mdb"];

/** 예외 키도 같이 찾는 검색인가 — IHB · MDB 에서 검색어가 해시(16자 hex) 전체값일 때 (BE query.parse_q · key_hash_query 와 같은 판단) */
export function isKeyedSearch(kind: Kind, q: string | undefined): boolean {
  return HAS_EXCEPT_KEYS.includes(kind) && /^[0-9a-fA-F]{16}$/.test((q ?? "").trim());
}

export const SECTIONS = ["code", "dotnet_strings", "dotnet_blob"];

export function isKind(v: string | null): v is Kind {
  return v === "hdb" || v === "hsb" || v === "ihb" || v === "mdb" || v === "ldb";
}

/** 그 종류에 없는 조건을 지운다 (BE 는 400 으로 막는다) */
export function filtersFor(kind: Kind, f: SignatureFilters): SignatureFilters {
  const out: SignatureFilters = { ...f };
  if (!HAS_DEPLOY.includes(kind)) delete out.deployed;
  if (!HAS_SECTION.includes(kind)) delete out.section;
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
