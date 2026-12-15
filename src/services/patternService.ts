import apiClient from "@common/services/apiClient";
import type { Page } from "@common/types/pagination";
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
