import { useEffect, useState } from "react";
import { errorText } from "../../utils/format";
import { lookupKeys, startExcept, stopOperation } from "../services/toolsService";
import type { JobDetail } from "../types";
import { countStates, type PickedNode } from "../utils/tree";
import { Button, Caption, DangerButton, Dialog, ErrorLine, Field, useInputStyle, useTableStyles } from "./ui";
import { StepCell } from "./Marks";
import { NodeName, OpStatus, boundOp, opRefs, otherRunning, startLabel } from "./opShared";

/**
 * 예외 창 (photon-tool 예외 창) — 노드 하나 = 한 줄, ① 근거 샘플 ② 예외 키 적재 ③ 패턴 예외.
 * 서버에는 KeyRef 와 사유만 보낸다. 처리자는 로그인 이름(표시만).
 */
export function ExceptDialog({
  job,
  picked,
  actor,
  onClose,
  onChanged,
}: {
  job: JobDetail;
  picked: PickedNode[];
  actor: string;
  onClose: () => void;
  /** 시작 · 중지 · 조회 뒤 작업을 다시 읽게 한다 */
  onChanged: () => void;
}) {
  const { table, th, td, theme } = useTableStyles();
  const input = useInputStyle();
  const [startedHere, setStartedHere] = useState(false);
  const op = boundOp(job, "except", startedHere);
  const [reason, setReason] = useState(op?.reason ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const keyCount = picked.reduce((s, p) => s + p.keys.length, 0);
  const refs = picked.flatMap((p) => p.keys.map((k) => ({ file: p.file.seq, node: p.node.id, key_id: k.key_id })));

  // 창을 열 때 고른 키 DB 상태를 지금 값으로 다시 읽는다 (photon-tool 예외 창 ① 조회)
  useEffect(() => {
    if (!refs.length || op) return;
    lookupKeys(job.job_id, refs)
      .then(() => onChanged())
      .catch((e) => setError(errorText(e)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (op?.reason && !reason) setReason(op.reason);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [op?.reason]);

  const running = op?.state === "running";
  const blocked = otherRunning(job, "except");
  const finished = !!op && op.state === "done";
  const sendRefs = op && !running ? opRefs(op) : refs;
  const canStart = !busy && !running && !finished && !blocked && reason.trim().length > 0 && sendRefs.length > 0;

  const start = async () => {
    setBusy(true);
    setError(null);
    try {
      await startExcept(job.job_id, sendRefs, reason);
      setStartedHere(true);
      onChanged();
    } catch (e) {
      setError(errorText(e));
      onChanged();
    } finally {
      setBusy(false);
    }
  };

  const stop = async () => {
    setError(null);
    try {
      await stopOperation(job.job_id, "except");
    } catch (e) {
      setError(errorText(e));
    }
    onChanged();
  };

  const states = countStates(picked.flatMap((p) => p.keys));
  const title = op ? `예외 — 키 ${op.rows.reduce((s, r) => s + r.keys.length, 0)}개 (노드 ${op.rows.length})` : `예외 — 고른 키 ${keyCount}개 (노드 ${picked.length})`;

  return (
    <Dialog
      title={title}
      onClose={onClose}
      foot={
        <>
          <Button variant="secondary" onClick={stop} disabled={!running || !!op?.stopping}>
            중지
          </Button>
          <Button variant="secondary" onClick={onClose}>
            닫기
          </Button>
          <DangerButton onClick={start} disabled={!canStart}>
            {startLabel(op)}
          </DangerButton>
        </>
      }
    >
      <Field label="처리자" htmlFor="except-actor">
        <input id="except-actor" style={input} value={`${actor} (로그인 사용자)`} disabled />
      </Field>
      <Field label="예외 사유 *" htmlFor="except-reason">
        <input
          id="except-reason"
          style={input}
          value={reason}
          maxLength={191}
          placeholder="예: 정상파일 오탐 처리"
          disabled={running}
          onChange={(e) => setReason(e.target.value)}
        />
      </Field>
      {!op && (
        <div style={{ fontSize: theme.fontSize.sm, color: theme.colors.textMuted, margin: "4px 0 8px" }}>
          예외할 것 {states.todo} · 예외됨 {states.excepted} · 예외 키에만 {states.except_only} · DB 에 없음 {states.absent}
          {states.unknown ? ` · 확인 못 함 ${states.unknown}` : ""}
        </div>
      )}
      <OpStatus op={op} name="예외" />
      <ErrorLine>{blocked || error}</ErrorLine>
      <div style={{ overflowX: "auto" }}>
        <table style={table}>
          <thead>
            <tr>
              <th style={th}>노드</th>
              <th style={th}>형식</th>
              <th style={th}>① 근거 샘플(whitelist)</th>
              <th style={th}>② 예외 키 적재</th>
              <th style={th}>③ 패턴 예외</th>
            </tr>
          </thead>
          <tbody>
            {op
              ? op.rows.map((r) => (
                  <tr key={`${r.file}:${r.node}`}>
                    <td style={td}>
                      <NodeName job={job} file={r.file} node={r.node} label={r.label} />
                    </td>
                    <td style={td}>{r.format}</td>
                    <StepCell step={r.steps.sample} />
                    <StepCell step={r.steps.exception_key} />
                    <StepCell step={r.steps.signature} />
                  </tr>
                ))
              : picked.map((p) => (
                  <tr key={`${p.file.seq}:${p.node.id}`}>
                    <td style={td}>
                      <NodeName job={job} file={p.file.seq} node={p.node.id} label={p.node.label} />
                    </td>
                    <td style={td}>{p.node.format}</td>
                    <StepCell />
                    <StepCell />
                    <StepCell />
                  </tr>
                ))}
          </tbody>
        </table>
      </div>
      <Caption>키 하나씩 반영합니다. 되돌리기는 없습니다 — 멈춘 뒤 다시 시작하면 이어서 합니다. 예외된 패턴은 다음 배포 빌드에서 빠집니다. 창을 닫아도 서버에서 계속합니다.</Caption>
    </Dialog>
  );
}
