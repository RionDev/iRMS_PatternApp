import axios from "axios";
import type { TCond, TFilters, TKind } from "./types";

/** 탭 순서 · 이름 · 설명 (목업 tachyon v3 ①) */
export const T_KINDS: { kind: TKind; label: string; desc: string }[] = [
  { kind: "pe", label: "PE", desc: "PE · CRC 4개 + 파일 크기로 찾는 Windows 실행 파일 패턴" },
  { kind: "p2e", label: "P2E", desc: "P2E · CRC 4개 + 파일 크기" },
  { kind: "p3e", label: "P3E", desc: "P3E · CRC 4개 + 파일 크기 + 오프셋 · 크기 · CRC" },
  { kind: "ppe", label: "PPE", desc: "PPE · VB · ELF · Delphi · .NET (CRC 4개 + 파일 크기)" },
  { kind: "script", label: "Script", desc: "Script · 스크립트 CRC (+ SHA256)" },
  { kind: "binary", label: "Binary", desc: "Binary · PDF · SWF · Office 같은 비PE 파일 MD5" },
];

export const T_KIND_LABEL: Record<TKind, string> = { pe: "PE", p2e: "P2E", p3e: "P3E", ppe: "PPE", script: "Script", binary: "Binary" };

/** 하위 종류 칩이 있는 탭 */
export const HAS_SUB: TKind[] = ["ppe", "script", "binary"];
/** CRC 4개 + 크기 칸 */
export const CRC4: TKind[] = ["pe", "p2e", "p3e", "ppe"];

export function isTKind(v: string | null): v is TKind {
  return v === "pe" || v === "p2e" || v === "p3e" || v === "ppe" || v === "script" || v === "binary";
}

/** 조건 고르기 (검색바 맨 앞) */
export const CONDS: { cond: TCond; label: string }[] = [
  { cond: "md5", label: "샘플 MD5" },
  { cond: "diag", label: "진단명" },
  { cond: "third", label: "타사 진단명" },
  { cond: "crc", label: "CRC 키" },
];

export function placeholderFor(cond: TCond, kind: TKind): string {
  switch (cond) {
    case "md5":
      return "MD5 여러 개는 , 또는 줄바꿈으로";
    case "diag":
      return "이름 앞부분 (예: Agent)";
    case "third":
      return "타사 진단명 앞부분 (예: HEUR:Trojan.Win32)";
    case "crc":
      if (kind === "script") return "CRC (16진 8자리)";
      if (kind === "binary") return "패턴 MD5 (32자리)";
      return "CRC1 CRC2 CRC3 CRC4 파일크기 (예: 0001A000 C077F533 E82C7A51 0000BA1B 429416)";
  }
}

/** 지금 주소에서 쓰는 조건 (하나) — 없으면 샘플 MD5 */
export function condOf(f: TFilters): TCond {
  if (f.diag) return "diag";
  if (f.third) return "third";
  if (f.crc) return "crc";
  return "md5";
}

/** 등록일 고르기 */
export const PERIODS: { value: string; label: string }[] = [
  { value: "", label: "전체 기간" },
  { value: "7", label: "최근 7일" },
  { value: "30", label: "최근 1개월" },
  { value: "90", label: "최근 3개월" },
  { value: "365", label: "최근 1년" },
];

/** 패턴 상태 고르기 (release_state) */
export const STATES: { value: string; label: string }[] = [
  { value: "", label: "전체" },
  { value: "0", label: "등록대기" },
  { value: "1,2", label: "등록(유효 · 영구)" },
  { value: "3,4", label: "예외(유효 · 영구)" },
  { value: "5,6,7,8", label: "테스트" },
  { value: "103,104", label: "해제" },
];

const KEYS: (keyof TFilters)[] = ["md5", "diag", "category", "third", "crc", "days", "state", "sub"];

export function readTFilters(params: URLSearchParams): TFilters {
  const f: TFilters = {};
  for (const k of KEYS) {
    const v = params.get(k);
    if (v) f[k] = v;
  }
  return f;
}

/** 탭 + 조건 → 주소. 하위 종류는 그 탭에서만, 다른 조건은 탭을 바꿔도 남긴다 (CRC 키는 종류마다 형식이 달라 지운다) */
export function toTParams(kind: TKind, f: TFilters, keepKindOnly = false): URLSearchParams {
  const p = new URLSearchParams(kind === "pe" ? {} : { kind });
  for (const k of KEYS) {
    const v = f[k];
    if (!v) continue;
    if (keepKindOnly && (k === "sub" || k === "crc")) continue;
    p.set(k, v);
  }
  return p;
}

/** 조건이 있나 — 없으면 탭 숫자는 통계 표 값 (하위 종류만 고른 것은 조건 아님) */
export function hasCondition(f: TFilters): boolean {
  return Boolean(f.md5 || f.diag || f.third || f.crc || f.days || f.state);
}

export function shortMd5(md5: string): string {
  return md5.length > 16 ? `${md5.slice(0, 8)}…${md5.slice(-4)}` : md5;
}

/** 목록 · 상세 오류 문구 — too_slow 는 좁혀 달라는 말 */
export const TOO_SLOW = "검색이 10초를 넘어 멈췄어요. 분류나 등록일로 좁혀 주세요.";

/** 동시 실행 자리가 없을 때 (BE 429 busy) */
export const BUSY = "검색이 몰려 있어요. 잠시 뒤 다시 해 주세요.";

export function tErrorText(e: unknown): string {
  if (axios.isAxiosError(e)) {
    const detail = e.response?.data?.detail;
    if (detail === "too_slow" || e.response?.status === 408) return TOO_SLOW;
    if (detail === "busy") return BUSY;
    if (typeof detail === "string") return detail;
    if (Array.isArray(detail)) return "검색 조건 형식이 맞지 않아요";
    if (e.code === "ECONNABORTED") return TOO_SLOW;
    if (!e.response) return "서버에 연결하지 못했어요";
    if (e.response.status === 403) return "권한이 없어요";
    if (e.response.status >= 500) return "서버가 응답하지 않아요. 잠시 뒤 다시 해 주세요";
  }
  return "요청을 처리하지 못했어요. 잠시 뒤 다시 해 주세요";
}

/** 샘플 받기 실패 문구 (목업 ⑤ — 샘플 앱과 같은 말) */
export const DOWNLOAD_FAIL: Record<string, string> = {
  file_missing: "저장소에 파일이 없어요. 저장 서버에서 지워졌거나 옮겨졌어요.",
  fetch_failed: "저장소에 연결하지 못했어요. 잠시 뒤 다시 받아 주세요.",
  not_stored: "보관 서버가 달라 받을 수 없는 샘플이에요.",
  not_found: "근거 샘플을 찾지 못했어요.",
};

/** 상태 코드가 없거나(연결 끊김 · 시간 초과) 5xx 면 저장소 탓이 아닐 수 있다 — 일반 문구 (리뷰 M11) */
export const DOWNLOAD_FAIL_GENERIC = "받지 못했어요. 잠시 뒤 다시 해 주세요.";

export function downloadFailText(e: unknown): string {
  const detail = axios.isAxiosError(e) ? e.response?.data?.detail : undefined;
  if (typeof detail === "string" && DOWNLOAD_FAIL[detail]) return DOWNLOAD_FAIL[detail];
  if (axios.isAxiosError(e) && e.response?.status === 403) return "샘플을 받을 권한이 없어요";
  return DOWNLOAD_FAIL_GENERIC;
}

/** 최근 N일 → 등록일 시작 (YYYY-MM-DD, 오늘 포함 N일) */
export function daysToFrom(days: string | undefined, today = new Date()): string | undefined {
  const n = Number(days);
  if (!days || !Number.isFinite(n) || n <= 0) return undefined;
  const d = new Date(today);
  d.setDate(d.getDate() - (n - 1));
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** 화면 조건 → API 쿼리 */
export function toApiParams(f: TFilters): Record<string, string> {
  const out: Record<string, string> = {};
  for (const k of ["md5", "diag", "category", "third", "crc", "state", "sub"] as const) {
    const v = f[k];
    if (v) out[k] = v;
  }
  const from = daysToFrom(f.days);
  if (from) out.from = from;
  return out;
}
