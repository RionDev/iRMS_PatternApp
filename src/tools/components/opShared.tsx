import { useThemeStore } from "@common/stores/themeStore";
import type { JobDetail, KeyRef, Operation, OperationType } from "../types";

/** 자식 노드면 "└ " 를 붙인다 (결과 표와 같은 모양) */
export function isChildNode(job: JobDetail | null, file: number, node: number): boolean {
  const n = job?.files.find((f) => f.seq === file)?.nodes.find((x) => x.id === node);
  return !!n && n.parent !== 0;
}

export function NodeName({ job, file, node, label }: { job: JobDetail | null; file: number; node: number; label: string }) {
  const child = isChildNode(job, file, node);
  return <span style={{ paddingLeft: child ? "10px" : 0 }}>{child ? `└ ${label}` : label}</span>;
}

/** 진행 줄의 키 → KeyRef (이어서 시작할 때 같은 묶음을 다시 보낸다) */
export function opRefs(op: Operation): KeyRef[] {
  return op.rows.flatMap((r) => r.keys.map((key_id) => ({ file: r.file, node: r.node, key_id })));
}

export const OP_NAME: Record<OperationType, string> = { except: "예외", register: "등록" };

/** 창이 이 작업의 진행을 보여 줄지 — 내 종류이고, 이 창에서 시작했거나 아직 안 끝났을 때 */
export function boundOp(job: JobDetail | null, type: OperationType, startedHere: boolean): Operation | null {
  const op = job?.operation;
  if (!op || op.type !== type) return null;
  if (startedHere || op.state !== "done") return op;
  return null;
}

/** 다른 종류가 도는 중이면 시작할 수 없다 (작업 하나에 동시에 하나만) */
export function otherRunning(job: JobDetail | null, type: OperationType): string | null {
  const op = job?.operation;
  if (op && op.type !== type && op.state === "running") return `${OP_NAME[op.type]}이 진행 중입니다. 끝난 뒤에 시작하세요`;
  return null;
}

/** 예외 · 등록 · 진단명 예외 진행이 모두 쓰는 최소 칸 */
export type OpLike = Pick<Operation, "state" | "actor"> & { stopping?: boolean | null; error?: string | null };

export function OpStatus({ op, name }: { op: OpLike | null; name: string }) {
  const { theme } = useThemeStore();
  if (!op) return null;
  const c = theme.colors;
  let text = "";
  let color = c.textMuted;
  if (op.state === "running") {
    text = op.stopping ? "멈추는 중 — 지금 키까지 하고 멈춥니다" : `${name} 중 — 키 하나씩 반영합니다`;
    color = c.primary;
  } else if (op.state === "done") {
    text = `끝났습니다${op.actor ? ` (처리자 ${op.actor})` : ""}`;
    color = c.success;
  } else if (op.state === "stopped") {
    text = op.error ? `멈춤 — ${op.error}. 이어서 시작하면 남은 것만 합니다` : "멈췄습니다. 이어서 시작하면 남은 것만 합니다";
    color = op.error ? c.danger : c.warning;
  } else if (op.state === "interrupted") {
    text = "서비스가 다시 시작되어 멈췄습니다. 이어서 시작하면 남은 것만 합니다";
    color = c.warning;
  }
  return (
    <div role="status" style={{ fontSize: theme.fontSize.sm, color, margin: "8px 0" }}>
      {text}
    </div>
  );
}

export function startLabel(op: Pick<Operation, "state"> | null): string {
  return op && (op.state === "stopped" || op.state === "interrupted") ? "이어서 시작" : "시작";
}
