import type { DiagChild, DiagCounts, DiagOp, DiagRow, SignatureRef } from "../types";

export const DIAG_MAX_LINES = 1000;

/** 표 한 줄(부모 또는 자식)을 가리키는 키 — 같은 (종류, id) 는 BE 가 한 번만 준다 */
export const refKeyOf = (kind: string, id: number) => `${kind}:${id}`;

export interface DiagTableRow {
  key: string;
  /** 입력 줄 번호 — 자식은 null */
  line: number | null;
  child: boolean;
  item: DiagChild;
  /** 체크할 수 있는 줄(todo) 만 값을 가진다 */
  ref: SignatureRef | null;
}

function toRef(item: DiagChild): SignatureRef | null {
  return item.state === "todo" && item.kind && item.signature_id != null ? { kind: item.kind, id: item.signature_id } : null;
}

/** 부모 줄 다음에 자식 줄을 펼친 표 줄 */
export function tableRows(rows: readonly DiagRow[]): DiagTableRow[] {
  const out: DiagTableRow[] = [];
  for (const r of rows) {
    out.push({ key: `L${r.line}`, line: r.line, child: false, item: r, ref: toRef(r) });
    for (const c of r.children ?? []) {
      out.push({ key: `C${r.line}:${c.kind}:${c.signature_id}`, line: null, child: true, item: c, ref: toRef(c) });
    }
  }
  return out;
}

/** 체크할 수 있는 줄(todo)의 ref — 같은 ref 는 한 번 */
export function todoRefs(rows: readonly DiagRow[]): SignatureRef[] {
  const seen = new Set<string>();
  const out: SignatureRef[] = [];
  for (const t of tableRows(rows)) {
    if (!t.ref) continue;
    const k = refKeyOf(t.ref.kind, t.ref.id);
    if (!seen.has(k)) {
      seen.add(k);
      out.push(t.ref);
    }
  }
  return out;
}

/** 고른 것 중 아직 todo 인 것만 (반영이 끝난 줄은 빠진다) */
export function pickedRefs(rows: readonly DiagRow[], selected: ReadonlySet<string>): SignatureRef[] {
  return todoRefs(rows).filter((r) => selected.has(refKeyOf(r.kind, r.id)));
}

/** 입력창 → 서버에 보낼 줄 (줄바꿈 \r\n · \n · \r 모두) */
export function splitLines(text: string): string[] {
  return text.split(/\r\n|\n|\r/);
}

export function countText(c: DiagCounts, todo: number, excepted: number): string {
  const parts = [`${c.lines}줄`, `예외할 것 ${todo}`, `예외됨 ${excepted}`, `없음 ${c.absent}`];
  if (c.invalid) parts.push(`형식 오류 ${c.invalid}`);
  if (c.dup) parts.push(`중복 ${c.dup}`);
  return parts.join(" · ");
}

export function stateCounts(op: DiagOp): { todo: number; excepted: number } {
  let todo = 0;
  let excepted = 0;
  for (const t of tableRows(op.rows)) {
    if (t.item.state === "todo") todo += 1;
    else if (t.item.state === "excepted") excepted += 1;
  }
  return { todo, excepted };
}
