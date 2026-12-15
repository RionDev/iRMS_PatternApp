import type { JobDetail, JobFile, JobKey, JobNode, KeyRef, KeyState, Operation } from "../types";

/** 고른 키 묶음의 원소 — "file:node:key_id" */
export function refKey(r: KeyRef): string {
  return `${r.file}:${r.node}:${r.key_id}`;
}

export function parseRefKey(s: string): KeyRef {
  const [file, node, key_id] = s.split(":").map(Number);
  return { file, node, key_id };
}

/** 고른 키 → KeyRef 목록 (파일 · 노드 · 키 순) */
export function refsOf(selected: Iterable<string>): KeyRef[] {
  return [...selected].map(parseRefKey).sort((a, b) => a.file - b.file || a.node - b.node || a.key_id - b.key_id);
}

export const KIND_LABEL: Record<string, string> = { hsb: "HSB", hdb: "HDB", mdb: "MDB", ihb: "IHB" };

/** 결과 표 한 줄 — 키 하나(키가 없는 노드 · 아직 노드가 없는 파일은 키 없이 한 줄) */
export interface TreeRow {
  id: string;
  file: JobFile;
  node?: JobNode;
  key?: JobKey;
  depth: number;
  /** 그 노드의 첫 줄 — 이름 · 형식 · 크기를 이 줄에만 쓴다 */
  first: boolean;
}

export type TreeFilter = "all" | "keys" | "picked" | "issue";

export const TREE_FILTERS: { value: TreeFilter; label: string }[] = [
  { value: "all", label: "전체" },
  { value: "keys", label: "키 있음" },
  { value: "picked", label: "고른 것" },
  { value: "issue", label: "경고 · 실패" },
];

function depthOf(nodes: JobNode[]): Map<number, number> {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const out = new Map<number, number>();
  const walk = (n: JobNode, guard = 0): number => {
    if (out.has(n.id)) return out.get(n.id)!;
    const p = byId.get(n.parent);
    const d = n.parent === 0 || !p || guard > 32 ? 0 : walk(p, guard + 1) + 1;
    out.set(n.id, d);
    return d;
  };
  nodes.forEach((n) => walk(n));
  return out;
}

export function treeRows(job: JobDetail | null, filter: TreeFilter, selected: ReadonlySet<string>): TreeRow[] {
  if (!job) return [];
  const rows: TreeRow[] = [];
  for (const f of job.files) {
    const issue = f.status === "warn" || f.status === "fail";
    if (filter === "issue" && !issue) continue;
    if (f.nodes.length === 0) {
      if (filter === "all" || filter === "issue") rows.push({ id: `f${f.seq}`, file: f, depth: 0, first: true });
      continue;
    }
    const depth = depthOf(f.nodes);
    for (const n of f.nodes) {
      let first = true;
      const push = (key?: JobKey) => {
        rows.push({ id: key ? refKey({ file: f.seq, node: n.id, key_id: key.key_id }) : `n${f.seq}:${n.id}`, file: f, node: n, key, depth: depth.get(n.id) ?? 0, first });
        first = false;
      };
      if (n.keys.length === 0) {
        if (filter === "all" || filter === "issue") push();
        continue;
      }
      for (const k of n.keys) {
        if (filter === "picked" && !selected.has(refKey({ file: f.seq, node: n.id, key_id: k.key_id }))) continue;
        push(k);
      }
    }
  }
  return rows;
}

/** 작업의 모든 키 (머리 체크 · 비우기 확인에 쓴다) */
export function allRefKeys(job: JobDetail | null): string[] {
  if (!job) return [];
  return job.files.flatMap((f) => f.nodes.flatMap((n) => n.keys.map((k) => refKey({ file: f.seq, node: n.id, key_id: k.key_id }))));
}

export interface JobCounts {
  done: number;
  total: number;
  nodes: number;
  keys: number;
  warn: number;
  fail: number;
}

export function jobCounts(job: JobDetail | null): JobCounts {
  if (!job) return { done: 0, total: 0, nodes: 0, keys: 0, warn: 0, fail: 0 };
  return {
    done: job.progress.done,
    total: job.progress.total,
    nodes: job.files.reduce((s, f) => s + f.nodes.length, 0),
    keys: job.files.reduce((s, f) => s + f.nodes.reduce((t, n) => t + n.keys.length, 0), 0),
    warn: job.files.filter((f) => f.status === "warn").length,
    fail: job.files.filter((f) => f.status === "fail").length,
  };
}

export function extracting(job: JobDetail | null): boolean {
  return !!job && job.files.some((f) => f.status === "queued" || f.status === "running");
}

export function opRunning(op: Operation | undefined | null): boolean {
  return !!op && op.state === "running";
}

/** 추출이나 예외 · 등록이 서버에서 도는 중 — 이때만 1초마다 다시 읽는다 */
export function jobBusy(job: JobDetail | null): boolean {
  return extracting(job) || opRunning(job?.operation);
}

/** 고른 키를 노드별로 묶는다 (창의 줄 = 노드) */
export interface PickedNode {
  file: JobFile;
  node: JobNode;
  keys: JobKey[];
}

export function pickedNodes(job: JobDetail | null, selected: ReadonlySet<string>): PickedNode[] {
  if (!job) return [];
  const out: PickedNode[] = [];
  for (const f of job.files)
    for (const n of f.nodes) {
      const keys = n.keys.filter((k) => selected.has(refKey({ file: f.seq, node: n.id, key_id: k.key_id })));
      if (keys.length) out.push({ file: f, node: n, keys });
    }
  return out;
}

/** 지금 작업에 없는 키는 고르기에서 뺀다 (다른 작업을 열었거나 작업이 바뀜) */
export function keepExisting(job: JobDetail | null, selected: ReadonlySet<string>): Set<string> {
  const all = new Set(allRefKeys(job));
  return new Set([...selected].filter((k) => all.has(k)));
}

export function countStates(keys: { db: { state: KeyState } }[]): Record<KeyState, number> {
  const out: Record<KeyState, number> = { todo: 0, excepted: 0, except_only: 0, absent: 0, unknown: 0 };
  for (const k of keys) out[k.db.state] = (out[k.db.state] ?? 0) + 1;
  return out;
}

export function fmtSize(n: number | undefined | null): string {
  if (n == null) return "—";
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`;
  if (n < 1024 * 1024 * 1024) return `${(n / 1024 / 1024).toFixed(1)} MB`;
  return `${(n / 1024 / 1024 / 1024).toFixed(2)} GB`;
}

/** 키 값 칸 — 해시 · 크기 대신 해시 + (MDB 영역 · IHB 개수) */
export function keyValue(k: JobKey): string {
  if (k.kind === "mdb" && k.section_type) return `${k.hash} · ${k.section_type}`;
  if (k.kind === "ihb" && k.count != null) return `${k.hash} · ${k.count}`;
  return k.hash;
}
