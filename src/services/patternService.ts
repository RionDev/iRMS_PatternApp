import apiClient from "@common/services/apiClient";
import type { Page } from "@common/types/pagination";
import type { DaemonPolicies, PolicyEdits } from "../types/daemon";
import type { Kind, SignatureDetail, SignatureFilters, SignatureRow, SignatureSummary } from "../types/pattern";

const BASE = "/api/pattern";

export async function listSignatures(
  kind: Kind,
  f: SignatureFilters,
  cursor?: string,
  snapshotIdx?: number,
  size = 50,
): Promise<Page<SignatureRow>> {
  const filters = Object.fromEntries(Object.entries(f).filter(([, v]) => v));
  const res = await apiClient.get<Page<SignatureRow>>(`${BASE}/signatures/${kind}`, {
    params: { ...filters, cursor, snapshot_idx: snapshotIdx, size },
  });
  return res.data;
}

export async function getSignature(kind: Kind, id: number): Promise<SignatureDetail> {
  return (await apiClient.get<SignatureDetail>(`${BASE}/signatures/${kind}/${id}`)).data;
}

export async function getSummary(): Promise<SignatureSummary> {
  return (await apiClient.get<SignatureSummary>(`${BASE}/signatures/summary`)).data;
}

/** 데몬 정책 — 250 데몬 3개(NpClusmal · NpRegiMal · NpSigExt) 값 · 편집 명세 */
export async function listDaemonPolicies(): Promise<DaemonPolicies> {
  return (await apiClient.get<DaemonPolicies>(`${BASE}/daemon-policies`)).data;
}

/** 바꿀 키만 보낸다. 데몬이 못 읽는 값 · 어긋난 짝은 BE 400 */
export async function updateDaemonPolicies(changes: PolicyEdits): Promise<DaemonPolicies> {
  return (await apiClient.put<DaemonPolicies>(`${BASE}/daemon-policies`, { changes })).data;
}
