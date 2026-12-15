import apiClient from "@common/services/apiClient";
import type {
  DiagOp,
  JobDetail,
  JobSummary,
  KeyLookupItem,
  KeyRef,
  Operation,
  OperationType,
  RegisterOptions,
  RegisterPreview,
  RegisterRequest,
  SignatureRef,
} from "../types";

const BASE = "/api/pattern";

/** 서버에 보내는 키는 file · node · key_id 세 칸뿐 — 해시 · 크기 같은 다른 칸이 섞여 와도 버린다 */
export function toRefs(keys: readonly KeyRef[]): KeyRef[] {
  return keys.map(({ file, node, key_id }) => ({ file, node, key_id }));
}

export interface UploadProgress {
  loaded: number;
  total: number;
}

/** 파일 올리기 → 작업 만들기 (multipart `files[]` + `root`). 올리는 동안 onProgress 로 보낸 바이트를 알린다 */
export async function createJob(files: File[], root: boolean, onProgress?: (p: UploadProgress) => void): Promise<string> {
  const form = new FormData();
  for (const f of files) form.append("files[]", f, f.name);
  form.append("root", root ? "true" : "false");
  const total = files.reduce((s, f) => s + f.size, 0);
  const res = await apiClient.post<{ job_id: string }>(`${BASE}/jobs`, form, {
    timeout: 0, // 큰 파일은 10초 기본 한도를 넘는다
    onUploadProgress: (e) => onProgress?.({ loaded: e.loaded, total: e.total ?? total }),
  });
  return res.data.job_id;
}

export async function listJobs(): Promise<JobSummary[]> {
  return (await apiClient.get<JobSummary[]>(`${BASE}/jobs`)).data;
}

export async function getJob(jobId: string): Promise<JobDetail> {
  return (await apiClient.get<JobDetail>(`${BASE}/jobs/${jobId}`)).data;
}

export async function deleteJob(jobId: string): Promise<void> {
  await apiClient.delete(`${BASE}/jobs/${jobId}`);
}

/** 고른 키의 DB 상태를 지금 값으로 다시 읽는다 (작업에도 반영) — 예외 창 열 때 */
export async function lookupKeys(jobId: string, keys: readonly KeyRef[]): Promise<KeyLookupItem[]> {
  return (await apiClient.post<{ items: KeyLookupItem[] }>(`${BASE}/jobs/${jobId}/lookup`, { keys: toRefs(keys) })).data.items;
}

export async function startExcept(jobId: string, keys: readonly KeyRef[], reason: string): Promise<Operation> {
  return (await apiClient.post<Operation>(`${BASE}/jobs/${jobId}/except`, { keys: toRefs(keys), reason: reason.trim() })).data;
}

/** 지금 하던 키까지 하고 멈춘다 */
export async function stopOperation(jobId: string, type: OperationType): Promise<Operation> {
  return (await apiClient.post<Operation>(`${BASE}/jobs/${jobId}/${type}/stop`)).data;
}

export async function getRegisterOptions(): Promise<RegisterOptions> {
  return (await apiClient.get<RegisterOptions>(`${BASE}/register/options`)).data;
}

export async function previewRegister(jobId: string, keys: readonly KeyRef[], categoryId: number, family: string): Promise<RegisterPreview> {
  return (
    await apiClient.post<RegisterPreview>(`${BASE}/jobs/${jobId}/register/preview`, {
      keys: toRefs(keys),
      category_id: categoryId,
      family: family.trim(),
    })
  ).data;
}

export async function startRegister(jobId: string, req: RegisterRequest): Promise<Operation> {
  const body: RegisterRequest = { keys: toRefs(req.keys), category_id: req.category_id, family: req.family.trim(), ldb_nodes: req.ldb_nodes };
  const reason = req.reason?.trim();
  if (reason) body.reason = reason;
  return (await apiClient.post<Operation>(`${BASE}/jobs/${jobId}/register`, body)).data;
}

/* ──── 진단명 예외 ──── */

/** 진단명 줄을 찾는다 (읽기만) — 결과는 서버가 op 로 보관한다 */
export async function lookupDiag(lines: string[], hostAll: boolean): Promise<DiagOp> {
  return (await apiClient.post<DiagOp>(`${BASE}/diag/lookup`, { lines, host_all: hostAll })).data;
}

/** 서버에는 op_id · {kind,id} · 사유만 보낸다 (이름 · 해시는 보내지 않는다) */
export async function startDiagExcept(opId: string, refs: readonly SignatureRef[], reason: string): Promise<DiagOp> {
  const signature_refs = refs.map(({ kind, id }) => ({ kind, id }));
  return (await apiClient.post<DiagOp>(`${BASE}/diag/except`, { op_id: opId, signature_refs, reason: reason.trim() })).data;
}

export async function getDiagOp(opId: string): Promise<DiagOp> {
  return (await apiClient.get<DiagOp>(`${BASE}/diag/except/${opId}`)).data;
}

export async function stopDiagExcept(opId: string): Promise<DiagOp> {
  return (await apiClient.post<DiagOp>(`${BASE}/diag/except/${opId}/stop`)).data;
}
