import { useEffect, useState } from "react";
import { errorText } from "../../utils/format";
import { startDiagExcept, stopDiagExcept } from "../services/toolsService";
import type { DiagOp, SignatureRef } from "../types";
import { Button, Caption, DangerButton, Dialog, ErrorLine, Field, useInputStyle, useTableStyles } from "./ui";
import { StepCell } from "./Marks";
import { OpStatus, startLabel } from "./opShared";

const KIND = { hsb: "HSB", hdb: "HDB", mdb: "MDB", ihb: "IHB", ldb: "LDB" } as const;

/** 창 합계 — photon-tool "고른 시그니처 · 예외 완료 · 예외됨 · 이미 반영 · 실패" (칸 글자로 센다) */
export function opTotals(op: DiagOp["operation"]) {
  const t = { total: 0, done: 0, already: 0, skipped: 0, fail: 0 };
  for (const r of op?.rows ?? []) {
    t.total += 1;
    if (r.step.state === "fail") t.fail += 1;
    else if (r.step.detail === "예외 완료") t.done += 1;
    else if (r.step.detail === "예외됨") t.already += 1;
    else if (r.step.detail === "이미 반영") t.skipped += 1;
  }
  return t;
}

/**
 * 진단명 예외 창 — 고른 시그니처에 사유를 달아 예외한다. 서버에는 op_id · {kind,id} · 사유만 보낸다.
 * 진행은 부모(page)가 op 를 폴링해서 내려 준다. 창을 닫아도 서버에서 계속한다.
 */
export function DiagExceptDialog({
  op,
  picked,
  actor,
  onClose,
  onOp,
}: {
  op: DiagOp;
  picked: SignatureRef[];
  actor: string;
  onClose: () => void;
  /** 시작 · 중지 응답으로 받은 op 를 부모에 알린다 */
  onOp: (op: DiagOp) => void;
}) {
  const { table, th, td, theme } = useTableStyles();
  const input = useInputStyle();
  const [startedHere, setStartedHere] = useState(false);
  const run = op.operation;
  // 끝난 지난 반영은 이 창에서 새로 시작한 것이 아니면 보이지 않는다
  const shown = run && (startedHere || run.state !== "done") ? run : null;
  const [reason, setReason] = useState(shown?.reason ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (shown?.reason && !reason) setReason(shown.reason);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shown?.reason]);

  const running = shown?.state === "running";
  const finished = shown?.state === "done";
  const resume = shown && !running ? shown.rows.map((r) => ({ kind: r.kind, id: r.signature_id })) : null;
  const sendRefs = resume ?? picked;
  const canStart = !busy && !running && !finished && reason.trim().length > 0 && sendRefs.length > 0;

  const start = async () => {
    setBusy(true);
    setError(null);
    try {
      onOp(await startDiagExcept(op.op_id, sendRefs, reason));
      setStartedHere(true);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  const stop = async () => {
    setError(null);
    try {
      onOp(await stopDiagExcept(op.op_id));
    } catch (e) {
      setError(errorText(e));
    }
  };

  const t = opTotals(shown);
  const count = shown ? shown.rows.length : picked.length;

  return (
    <Dialog
      title={`진단명 예외 — ${count}개`}
      onClose={onClose}
      foot={
        <>
          <Button variant="secondary" onClick={stop} disabled={!running || !!shown?.stopping}>
            중지
          </Button>
          <Button variant="secondary" onClick={onClose}>
            닫기
          </Button>
          <DangerButton onClick={start} disabled={!canStart}>
            {startLabel(shown)}
          </DangerButton>
        </>
      }
    >
      <Field label="처리자" htmlFor="diag-actor">
        <input id="diag-actor" style={input} value={`${actor} (로그인 사용자)`} disabled />
      </Field>
      <Field label="예외 사유 *" htmlFor="diag-reason">
        <input id="diag-reason" style={input} value={reason} maxLength={191} placeholder="예: 정상파일 오탐 처리" disabled={running} onChange={(e) => setReason(e.target.value)} />
      </Field>
      <OpStatus op={shown} name="예외" />
      {shown && (
        <div style={{ fontSize: theme.fontSize.sm, color: theme.colors.textMuted, margin: "4px 0 8px" }}>
          고른 시그니처 {t.total} · 예외 완료 {t.done} · 예외됨 {t.already} · 이미 반영 {t.skipped} · 실패 {t.fail}
        </div>
      )}
      <ErrorLine>{error}</ErrorLine>
      {shown && (
        <div style={{ overflowX: "auto", maxHeight: "300px", overflowY: "auto" }}>
          <table style={table}>
            <thead>
              <tr>
                <th style={th}>진단명</th>
                <th style={th}>종류</th>
                <th style={th}>패턴 예외</th>
              </tr>
            </thead>
            <tbody>
              {shown.rows.map((r) => (
                <tr key={`${r.kind}:${r.signature_id}`}>
                  <td style={td}>
                    <span style={{ paddingLeft: r.parent ? 0 : "10px" }}>{r.parent ? r.diagname : `└ ${r.diagname}`}</span>
                  </td>
                  <td style={td}>{KIND[r.kind]}</td>
                  <StepCell step={r.step} />
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Caption>패턴만 예외로 표시하고 이력을 남깁니다(근거 샘플 · 예외 키는 넣지 않음). 되돌리기는 없습니다. 멈춘 뒤 다시 시작하면 이어서 합니다. 창을 닫아도 서버에서 계속합니다.</Caption>
    </Dialog>
  );
}
