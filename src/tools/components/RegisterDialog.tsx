import { useEffect, useMemo, useRef, useState } from "react";
import { errorText } from "../../utils/format";
import { getRegisterOptions, previewRegister, startRegister, stopOperation } from "../services/toolsService";
import type { JobDetail, NodeRef, OperationRow, RegisterKeyState, RegisterPreview, RegisterPreviewRow, SignatureCategory } from "../types";
import { KIND_LABEL, type PickedNode } from "../utils/tree";
import { RegStateBadge, StepCell } from "./Marks";
import { NodeName, OpStatus, boundOp, opRefs, otherRunning, startLabel } from "./opShared";
import { Button, Caption, Dialog, ErrorLine, Field, useInputStyle, useTableStyles } from "./ui";

const PREVIEW_DELAY = 400;

const rowId = (r: { file: number; node: number }) => `${r.file}:${r.node}`;

/** 줄에 등록할 키가 없을 때 그 이유 (목업: "이미 다른 진단명(…)으로 등록 — 이 키는 뺍니다") */
function skipText(r: RegisterPreviewRow): string | null {
  if (r.skip) return r.skip;
  if (r.keys.some((k) => k.state === "register")) return null;
  const k = r.keys[0];
  if (!k) return "등록할 키가 없습니다";
  if (k.state === "conflict") return `이미 다른 진단명(${k.diagname ?? "?"})으로 등록 — 이 키는 뺍니다`;
  if (k.state === "registered") return `이미 같은 진단명${k.diagname ? `(${k.diagname})` : ""}으로 등록 — 바꾸지 않습니다`;
  return "예외된 키 — 뺍니다";
}

/** ④ 클러스터(LDB) 를 고를 수 있는 줄 — BE 가 준 ldb_able (노드째 빼는 줄은 빼고) */
const ldbAble = (r: RegisterPreviewRow) => r.ldb_able && !r.skip;

/**
 * 등록 창 (photon-tool 등록 창) — 진단명 하나(카테고리 + 패밀리)로 고른 키를 등록.
 * ① 샘플 ② 저장소 ③ 패턴 등록 ④ 클러스터(LDB). 서버에는 KeyRef · category_id · family · 사유 · LDB 줄만 보낸다.
 */
export function RegisterDialog({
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
  onChanged: () => void;
}) {
  const { table, th, td, theme } = useTableStyles();
  const input = useInputStyle();
  const [startedHere, setStartedHere] = useState(false);
  const op = boundOp(job, "register", startedHere);
  const [categories, setCategories] = useState<SignatureCategory[]>([]);
  const [optErrors, setOptErrors] = useState<string[]>([]);
  const [categoryId, setCategoryId] = useState<number | null>(op?.category_id ?? null);
  const [family, setFamily] = useState(op?.family ?? "");
  const [reason, setReason] = useState(op?.reason ?? "");
  const [previewData, setPreviewData] = useState<RegisterPreview | null>(null);
  const preview = previewData?.rows ?? null;
  const [previewing, setPreviewing] = useState(false);
  const [ldb, setLdb] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const seq = useRef(0);

  const refs = useMemo(() => picked.flatMap((p) => p.keys.map((k) => ({ file: p.file.seq, node: p.node.id, key_id: k.key_id }))), [picked]);
  const keyCount = refs.length;
  // 작업을 다시 읽을 때마다 picked 가 새 배열이 된다 — 내용이 같으면 미리보기를 다시 부르지 않는다
  const refsKey = JSON.stringify(refs);

  useEffect(() => {
    getRegisterOptions()
      .then((o) => {
        setCategories(o.categories ?? []);
        setOptErrors(o.errors ?? []);
      })
      .catch((e) => setOptErrors([errorText(e)]));
  }, []);

  // 카테고리 · 패밀리를 바꾸면 키 상태(등록할 것 · 기등록 · 충돌 · 예외됨)를 다시 본다
  const fam = family.trim();
  useEffect(() => {
    const keys = JSON.parse(refsKey) as typeof refs;
    if (op || categoryId == null || !fam || !keys.length) {
      setPreviewData(null);
      return;
    }
    const my = ++seq.current;
    setPreviewing(true);
    const t = setTimeout(() => {
      previewRegister(job.job_id, keys, categoryId, fam)
        .then((p) => {
          if (my !== seq.current) return;
          setPreviewData(p);
          setError(null);
        })
        .catch((e) => {
          if (my === seq.current) setError(errorText(e));
        })
        .finally(() => {
          if (my === seq.current) setPreviewing(false);
        });
    }, PREVIEW_DELAY);
    return () => clearTimeout(t);
  }, [!!op, categoryId, fam, refsKey, job.job_id]);

  const running = op?.state === "running";
  const finished = op?.state === "done";
  const blocked = otherRunning(job, "register");
  const previewById = new Map((preview ?? []).map((r) => [rowId(r), r]));
  const toRegister = (preview ?? []).filter((r) => !skipText(r));
  // 사유 필수 여부는 BE 판정(reason_required)만 따른다 — HSB 가 기등록이어도 필수 (photon-tool)
  const needReason = !!previewData?.reason_required;
  const ldbRows = (preview ?? []).filter(ldbAble);
  const allLdb = ldbRows.length > 0 && ldbRows.every((r) => ldb.has(rowId(r)));
  const locked = !!op; // 첫 시작 뒤에는 진단명 · LDB 를 바꾸지 않는다

  const resuming = !!op && !running && !finished;
  const ready = resuming
    ? true
    : categoryId != null && fam.length > 0 && !previewing && toRegister.length > 0 && (!needReason || reason.trim().length > 0);
  const canStart = !busy && !running && !finished && !blocked && optErrors.length === 0 && ready;

  // ④ LDB 편입 줄 — {file, node} 쌍 (노드 id 는 파일마다 1부터라 쌍으로 보낸다)
  const ldbNodes = (rows: NodeRef[]): NodeRef[] => rows.filter((r) => ldb.has(rowId(r))).map((r) => ({ file: r.file, node: r.node }));

  const start = async () => {
    setBusy(true);
    setError(null);
    try {
      if (resuming && op) {
        await startRegister(job.job_id, {
          keys: opRefs(op),
          category_id: op.category_id ?? categoryId ?? 0,
          family: op.family ?? fam,
          reason,
          ldb_nodes: op.ldb_nodes ?? op.rows.filter((r) => r.ldb).map((r) => ({ file: r.file, node: r.node })),
        });
      } else {
        await startRegister(job.job_id, { keys: refs, category_id: categoryId as number, family: fam, reason, ldb_nodes: ldbNodes(preview ?? []) });
      }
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
      await stopOperation(job.job_id, "register");
    } catch (e) {
      setError(errorText(e));
    }
    onChanged();
  };

  const toggleAll = () => setLdb(allLdb ? new Set() : new Set(ldbRows.map(rowId)));
  const toggleRow = (id: string) =>
    setLdb((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  const kinds = (r: { keys: { kind: string }[] }) => [...new Set(r.keys.map((k) => KIND_LABEL[k.kind] ?? k.kind))].join(" · ");
  const badge = (r?: RegisterPreviewRow) => {
    if (!r) return null;
    const reg = r.keys.find((k) => k.state === "register");
    return <RegStateBadge state={reg ? "register" : (r.keys[0]?.state ?? "registered")} />;
  };

  const opBadge = (r: OperationRow) => {
    const states = Object.values(r.states ?? {}) as RegisterKeyState[];
    if (!states.length) return null;
    return <RegStateBadge state={states.includes("register") ? "register" : states[0]} />;
  };

  const opRow = (r: OperationRow) => {
    const p = previewById.get(rowId(r));
    const keyKinds = p ? kinds(p) : kinds({ keys: r.keys.map((id) => ({ kind: job.files.find((f) => f.seq === r.file)?.nodes.find((n) => n.id === r.node)?.keys.find((k) => k.key_id === id)?.kind ?? "" })) });
    return (
      <tr key={rowId(r)}>
        <td style={td}>
          <NodeName job={job} file={r.file} node={r.node} label={r.label} />
        </td>
        <td style={td}>{keyKinds}</td>
        <td style={td}>{p ? badge(p) : opBadge(r)}</td>
        <StepCell step={r.steps.sample} />
        <StepCell step={r.steps.storage} />
        <StepCell step={r.steps.signature} />
        {r.steps.cluster ? <StepCell step={r.steps.cluster} /> : <td style={{ ...td, color: theme.colors.textMuted }}>—</td>}
      </tr>
    );
  };

  const previewRow = (r: RegisterPreviewRow) => {
    const skip = skipText(r);
    const id = rowId(r);
    return (
      <tr key={id}>
        <td style={td}>
          <NodeName job={job} file={r.file} node={r.node} label={r.label} />
        </td>
        <td style={td}>{kinds(r)}</td>
        <td style={td}>{badge(r)}</td>
        {skip ? (
          <td colSpan={4} style={{ ...td, color: theme.colors.textMuted, fontSize: theme.fontSize.sm }}>
            {skip}
          </td>
        ) : (
          <>
            <StepCell />
            <StepCell />
            <StepCell />
            <td style={td}>
              {ldbAble(r) ? (
                <label style={{ display: "inline-flex", gap: "6px", alignItems: "center", fontSize: "12px", color: theme.colors.textMuted }}>
                  <input type="checkbox" aria-label={`${r.label} LDB 편입`} checked={ldb.has(id)} disabled={locked} onChange={() => toggleRow(id)} />
                  대기
                </label>
              ) : (
                <span style={{ color: theme.colors.textMuted }}>—</span>
              )}
            </td>
          </>
        )}
      </tr>
    );
  };

  const title = op ? `등록 — ${op.diagname ?? "진단명 하나로"} 키 ${op.rows.reduce((s, r) => s + r.keys.length, 0)}개` : `등록 — 진단명 하나로 고른 키 ${keyCount}개`;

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
          <Button onClick={start} disabled={!canStart}>
            {startLabel(op)}
          </Button>
        </>
      }
    >
      {optErrors.map((m) => (
        <ErrorLine key={m}>{m}</ErrorLine>
      ))}
      <Field label="카테고리 *" htmlFor="reg-category">
        <select
          id="reg-category"
          style={input}
          value={categoryId ?? ""}
          disabled={locked}
          onChange={(e) => setCategoryId(e.target.value ? Number(e.target.value) : null)}
        >
          <option value="">고르세요</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </Field>
      <Field label="패밀리 *" htmlFor="reg-family">
        <input id="reg-family" style={input} value={family} maxLength={45} placeholder="예: Agent" disabled={locked} onChange={(e) => setFamily(e.target.value)} />
      </Field>
      <Field label="처리자" htmlFor="reg-actor">
        <input id="reg-actor" style={input} value={`${actor} (로그인 사용자)`} disabled />
      </Field>
      <Field label="등록 사유" htmlFor="reg-reason">
        <input
          id="reg-reason"
          style={input}
          value={reason}
          maxLength={255}
          placeholder={needReason ? "HSB 키가 있어 필수입니다" : "HSB 키가 있을 때만 필수"}
          disabled={running}
          onChange={(e) => setReason(e.target.value)}
        />
      </Field>
      <label style={{ display: "inline-flex", gap: "6px", alignItems: "center", fontSize: theme.fontSize.base, marginBottom: "8px" }}>
        <input type="checkbox" checked={allLdb} disabled={locked || ldbRows.length === 0} onChange={toggleAll} />
        LDB 편입 전부(IHB 가 있는 줄)
      </label>
      {!op && previewData && (
        <div style={{ fontSize: theme.fontSize.sm, color: theme.colors.textMuted, margin: "4px 0 8px" }}>
          진단명 {previewData.diagname}
          {previewData.diagname_id == null ? " (새로 만듦)" : ""} · 등록할 것 {previewData.counts.register} · 기등록 {previewData.counts.registered} · 진단명 충돌 {previewData.counts.conflict} · 예외됨{" "}
          {previewData.counts.excepted}
          {previewData.score != null ? ` · score ${previewData.score}` : ""}
        </div>
      )}
      <OpStatus op={op} name="등록" />
      {op?.cluster_pending && (
        <div style={{ fontSize: theme.fontSize.sm, color: op.cluster_stalled ? theme.colors.danger : theme.colors.textMuted, margin: "4px 0" }}>
          {op.cluster_stalled ? "sigext 가 큐를 가져가지 않습니다 (120초 동안 변화 없음)" : "④ 클러스터 편입을 기다리는 줄이 있습니다 — 창을 열어 두면 상태를 계속 봅니다"}
        </div>
      )}
      <ErrorLine>{blocked || error}</ErrorLine>
      <div style={{ overflowX: "auto" }}>
        <table style={table}>
          <thead>
            <tr>
              <th style={th}>노드</th>
              <th style={th}>키</th>
              <th style={th}>상태</th>
              <th style={th}>① 샘플</th>
              <th style={th}>② 저장소</th>
              <th style={th}>③ 패턴 등록</th>
              <th style={th}>④ 클러스터(LDB)</th>
            </tr>
          </thead>
          <tbody>
            {op
              ? op.rows.map(opRow)
              : preview
                ? preview.map(previewRow)
                : picked.map((p) => (
                    <tr key={`${p.file.seq}:${p.node.id}`}>
                      <td style={td}>
                        <NodeName job={job} file={p.file.seq} node={p.node.id} label={p.node.label} />
                      </td>
                      <td style={td}>{kinds(p)}</td>
                      <td colSpan={5} style={{ ...td, color: theme.colors.textMuted, fontSize: theme.fontSize.sm }}>
                        {previewing ? "상태를 보는 중…" : "카테고리와 패밀리를 정하면 키마다 등록할지 봅니다"}
                      </td>
                    </tr>
                  ))}
          </tbody>
        </table>
      </div>
      <Caption>score 는 NpSigExt 정책(SIG_SCORE_*)대로 매깁니다. 이미 등록된 키는 바꾸지 않습니다. 되돌리기는 없습니다. 창을 닫아도 서버에서 계속합니다.</Caption>
    </Dialog>
  );
}
