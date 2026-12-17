import apiClient from "@common/services/apiClient";
import { toApiParams } from "./format";
import type { TCount, TDetail, TFileStatus, TFilters, TKind, TOption, TPage, TSubtypes, TSummary } from "./types";

const BASE = "/api/pattern/tachyon";
/** 샘플 받기는 샘플 앱 서비스 (샘플 앱 download 권한, 같은 ZIP 비밀번호) */
const SAMPLE = "/api/sample/tachyon";
/** 목록 · 건수는 서버가 10초에서 끊는다 — 그보다 길게 기다린다 */
const LIST_TIMEOUT = 30000;

export async function listTachyon(kind: TKind, f: TFilters, cursor?: string, snapshotIdx?: number, size = 50): Promise<TPage> {
  const res = await apiClient.get<TPage>(`${BASE}/${kind}`, {
    params: { ...toApiParams(f), cursor, snapshot_idx: snapshotIdx, size },
    timeout: LIST_TIMEOUT,
  });
  return res.data;
}

/** 건수 — 목록을 먼저 그린 뒤 따로 (서버가 10초에서 끊고 total null) */
export async function countTachyon(kind: TKind, f: TFilters, snapshotIdx?: number): Promise<TCount> {
  const res = await apiClient.get<TCount>(`${BASE}/${kind}/count`, {
    params: { ...toApiParams(f), snapshot_idx: snapshotIdx },
    timeout: LIST_TIMEOUT,
  });
  return res.data;
}

export async function getTachyon(kind: TKind, id: number): Promise<TDetail> {
  return (await apiClient.get<TDetail>(`${BASE}/${kind}/${id}`, { timeout: LIST_TIMEOUT })).data;
}

export async function getTachyonSummary(): Promise<TSummary> {
  return (await apiClient.get<TSummary>(`${BASE}/summary`)).data;
}

export async function getTachyonCategories(): Promise<TOption[]> {
  return (await apiClient.get<TOption[]>(`${BASE}/categories`)).data;
}

export async function getTachyonSubtypes(): Promise<TSubtypes> {
  return (await apiClient.get<TSubtypes>(`${BASE}/subtypes`)).data;
}

/** 근거 샘플 파일이 저장 서버에 있는지 (SFTP stat 만) */
export async function getSampleFile(sampleId: number): Promise<TFileStatus> {
  return (await apiClient.get<TFileStatus>(`${SAMPLE}/${sampleId}/file`)).data;
}

/** 근거 샘플 ZIP (<md5>.zip). 실패하면 detail(file_missing · fetch_failed · not_stored · not_found)을 담은 Error */
export async function downloadTachyonSample(sampleId: number): Promise<Blob> {
  try {
    const res = await apiClient.get<Blob>(`${SAMPLE}/${sampleId}/download`, { responseType: "blob", timeout: 120000 });
    return res.data;
  } catch (e) {
    // blob 으로 받은 오류 본문(JSON)을 풀어 detail 을 읽게 한다
    const resp = (e as { response?: { data?: unknown } }).response;
    if (resp?.data instanceof Blob) {
      try {
        resp.data = JSON.parse(await resp.data.text());
      } catch {
        /* JSON 이 아니면 그대로 */
      }
    }
    throw e;
  }
}
