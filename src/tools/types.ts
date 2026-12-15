/**
 * 패턴 도구(키 추출 · 예외 · 등록) 타입 — BE pattern_service `src/schemas.py` 와 같은 이름 · 칸.
 * FE 는 해시를 보내지 않는다. 키는 언제나 KeyRef(file · node · key_id) 로만 가리킨다.
 */

/** 작업 안의 키 하나 (schemas.KeyRef) */
export interface KeyRef {
  file: number;
  node: number;
  key_id: number;
}

export type KeyKind = "hsb" | "hdb" | "mdb" | "ihb";

/** 키 DB 상태 — todo(예외할 것) · excepted · except_only · absent, DB 를 읽지 못하면 unknown */
export type KeyState = "todo" | "excepted" | "except_only" | "absent" | "unknown";

export interface KeyDb {
  state: KeyState;
  signature_id?: number;
  diagname?: string;
}

export interface JobKey {
  key_id: number;
  kind: KeyKind;
  hash: string;
  size?: number;
  section_type?: string;
  count?: number;
  db: KeyDb;
}

export interface JobNode {
  id: number;
  /** 0 = 올린 파일 자체 */
  parent: number;
  role: string;
  label: string;
  format: string;
  size: number;
  keys: JobKey[];
}

export type FileStatus = "queued" | "running" | "ok" | "warn" | "fail";

export interface JobFile {
  seq: number;
  name: string;
  size: number;
  status: FileStatus;
  message: string;
  nodes: JobNode[];
}

export interface JobProgress {
  done: number;
  total: number;
}

/** 칸 하나 상태 — photon-tool 칸 상태 그대로 */
export type StepRun = "wait" | "run" | "ok" | "warn" | "fail" | "skip";

export interface StepState {
  state: StepRun;
  /** 칸에 보이는 글자 */
  detail: string;
  /** 자세히 (줄바꿈 구분) */
  tip?: string;
}

/** 예외 · 등록 진행 줄 (노드 하나 = 한 줄) */
export interface OperationRow {
  file: number;
  node: number;
  label: string;
  format: string;
  keys: number[];
  done: boolean;
  /** except: sample · exception_key · signature / register: sample · storage · signature · cluster */
  steps: Record<string, StepState>;
}

export type OperationType = "except" | "register";
export type OperationState = "running" | "stopped" | "done" | "interrupted";

export interface Operation {
  type: OperationType;
  state: OperationState;
  actor: string;
  reason?: string;
  started_at: string;
  finished_at?: string;
  stopping?: boolean;
  error?: string;
  rows: OperationRow[];
  /** register — Task 5 가 돌려줄 것으로 보는 값 (있으면 표시 · 이어 하기에 쓴다) */
  category_id?: number;
  family?: string;
  diagname?: string;
  ldb_nodes?: number[];
}

export interface JobDetail {
  job_id: string;
  created_at: string;
  root: boolean;
  progress: JobProgress;
  files: JobFile[];
  operation?: Operation;
}

export interface JobSummary {
  job_id: string;
  created_at: string;
  root: boolean;
  progress: JobProgress;
  file_count: number;
  operation?: Operation;
}

export interface KeyLookupItem extends JobKey {
  file: number;
  node: number;
}

/* ──── 등록 (Task 5 인터페이스 — plan 기준, BE 가 생기면 맞춰 본다) ──── */

export interface SignatureCategory {
  id: number;
  name: string;
}

/** GET /api/pattern/register/options — category 목록 + 등록 창을 열 수 없는 이유(score 정책 없음 · black 저장 위치 없음) */
export interface RegisterOptions {
  categories: SignatureCategory[];
  /** 등록할 수 없는 이유 (photon-tool open_register 문구). 없으면 등록 가능 */
  errors?: string[];
}

/** 미리보기 키 상태 — 등록할 것 · 기등록(같은 진단명) · 진단명 충돌 · 예외됨 */
export type RegisterKeyState = "register" | "registered" | "conflict" | "excepted";

export interface RegisterPreviewKey {
  key_id: number;
  kind: KeyKind;
  state: RegisterKeyState;
  /** 기등록 · 충돌이면 이미 있는 진단명 */
  diagname?: string;
}

export interface RegisterPreviewRow {
  file: number;
  node: number;
  label: string;
  format: string;
  /** 노드째 뺄 때 이유 (원본 · white · 기등록 샘플) */
  skip?: string;
  keys: RegisterPreviewKey[];
}

export interface RegisterPreview {
  rows: RegisterPreviewRow[];
}

export interface RegisterRequest {
  keys: KeyRef[];
  category_id: number;
  family: string;
  reason?: string;
  ldb_nodes: number[];
}
