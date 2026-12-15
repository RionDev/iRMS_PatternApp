import type { DiagOp, DiagOperation } from "../types";

/** 조회 결과 — HDB(자식 MDB · IHB) · MDB · 예외됨 IHB · 없음 · 형식 오류 */
export function diagFixture(over: Partial<DiagOp> = {}): DiagOp {
  return {
    op_id: "op1",
    created_at: "2026-12-15T09:00:00Z",
    host_all: true,
    counts: { lines: 6, names: 5, invalid: 1, dup: 0, found: 3, absent: 1 },
    rows: [
      { line: 1, diagname: "Trojan/Agent.3402.H", kind: "hdb", state: "todo", signature_id: 1203381, sample_id: 88231, children: [
        { diagname: "Trojan/Agent.200.M", kind: "mdb", state: "todo", signature_id: 402219, sample_id: 88231 },
        { diagname: "Trojan/Agent.100.I", kind: "ihb", state: "excepted", signature_id: 402220, sample_id: 88231 },
      ] },
      { line: 2, diagname: "Trojan/Generic.88.M", kind: "mdb", state: "todo", signature_id: 399120, sample_id: 70110, children: [] },
      { line: 3, diagname: "Backdoor/Mirai.I", kind: "ihb", state: "excepted", signature_id: 101233, sample_id: 51002, children: [] },
      { line: 4, diagname: "Trojan/Nope.1.H", kind: "hdb", state: "absent", signature_id: null, sample_id: null, children: null },
      { line: 5, diagname: "garbage line", kind: null, state: "invalid", signature_id: null, sample_id: null, children: null },
    ],
    operation: null,
    ...over,
  };
}

export function diagOperation(state: DiagOperation["state"], over: Partial<DiagOperation> = {}): DiagOperation {
  return {
    type: "diag_except", state, actor: "Dev Admin", reason: "오탐", started_at: "2026-12-15T09:01:00Z",
    rows: [
      { diagname: "Trojan/Agent.3402.H", kind: "hdb", signature_id: 1203381, parent: true, step: { state: "ok", detail: "예외 완료", tip: "is_except=1 + 이력" } },
      { diagname: "Trojan/Agent.200.M", kind: "mdb", signature_id: 402219, parent: false, step: state === "running" ? { state: "run", detail: "" } : { state: "ok", detail: "예외됨" } },
      { diagname: "Trojan/Generic.88.M", kind: "mdb", signature_id: 399120, parent: true, step: { state: "wait", detail: "" } },
    ],
    ...over,
  };
}
