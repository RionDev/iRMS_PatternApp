import apiClient from "@common/services/apiClient";
import type { Page } from "@common/types/pagination";
import type { ExceptKeyDetail, Kind, SearchRow, SignatureDetail, SignatureFilters, SignatureSummary } from "../types/pattern";

const BASE = "/api/pattern";

export async function listSignatures(
  kind: Kind,
  f: SignatureFilters,
  cursor?: string,
  snapshotIdx?: number,
  size = 50,
): Promise<Page<SearchRow>> {
  const filters = Object.fromEntries(Object.entries(f).filter(([, v]) => v));
  // with_except_keys: IHB · MDB 해시 검색이면 예외 키 표도 같이 찾는다 (줄마다 source · except_key)
  const res = await apiClient.get<Page<SearchRow>>(`${BASE}/signatures/${kind}`, {
    params: { ...filters, with_except_keys: true, cursor, snapshot_idx: snapshotIdx, size },
  });
  return res.data;
}

export async function getSignature(kind: Kind, id: number): Promise<SignatureDetail> {
  return (await apiClient.get<SignatureDetail>(`${BASE}/signatures/${kind}/${id}`)).data;
}

export async function getExceptKey(kind: Kind, id: number): Promise<ExceptKeyDetail> {
  return (await apiClient.get<ExceptKeyDetail>(`${BASE}/signatures/${kind}/except-keys/${id}`)).data;
}

export async function getSummary(): Promise<SignatureSummary> {
  return (await apiClient.get<SignatureSummary>(`${BASE}/signatures/summary`)).data;
}

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

function fallbackName(kind: Kind): string {
  const d = new Date();
  return `pattern-${kind}-${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}.csv`;
}

function nameFromDisposition(header: unknown): string | null {
  if (typeof header !== "string") return null;
  const star = /filename\*=UTF-8''([^;]+)/i.exec(header);
  if (star) {
    try {
      return decodeURIComponent(star[1].trim());
    } catch {
      /* 아래 일반 이름으로 */
    }
  }
  const plain = /filename="?([^";]+)"?/i.exec(header);
  return plain ? plain[1].trim() : null;
}

function readText(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(r.error);
    r.readAsText(blob);
  });
}

/** 지금 탭 종류 · 조건 그대로 CSV 를 받는다 (토큰은 apiClient 가 붙인다). */
export async function exportSignaturesCsv(kind: Kind, f: SignatureFilters): Promise<{ blob: Blob; filename: string }> {
  const filters = Object.fromEntries(Object.entries(f).filter(([, v]) => v));
  try {
    const res = await apiClient.get<Blob>(`${BASE}/signatures/${kind}/export.csv`, {
      params: { ...filters, with_except_keys: true }, // 맨 앞 구분 칸 · 예외 키 줄 (목록과 같은 줄)
      responseType: "blob",
      timeout: 120000, // 최대 10만 줄 — 기본 10초로는 모자란다
    });
    return { blob: res.data, filename: nameFromDisposition(res.headers?.["content-disposition"]) ?? fallbackName(kind) };
  } catch (e) {
    // blob 으로 받은 오류 본문(JSON)을 풀어 errorText 가 detail 을 읽게 한다
    const resp = (e as { response?: { data?: unknown } }).response;
    if (resp?.data instanceof Blob) {
      try {
        resp.data = JSON.parse(await readText(resp.data));
      } catch {
        /* 본문이 JSON 이 아니면 그대로 */
      }
    }
    throw e;
  }
}
