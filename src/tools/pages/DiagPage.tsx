import { AppCenterMessage } from "@common/components/AppCenterMessage";
import { useFeatures } from "@common/hooks/useFeatures";
import { useAuthStore } from "@common/stores/authStore";
import { useEffect, useMemo, useRef, useState } from "react";
import { PageShell } from "../../components/PageShell";
import { PATTERN_APP, PatternFeature } from "../../features";
import { KIND_LABEL, errorText } from "../../utils/format";
import { DiagExceptDialog } from "../components/DiagExceptDialog";
import { KeyStateBadge, Pill } from "../components/Marks";
import { Button, Caption, Card, DangerButton, ErrorLine, useTableStyles } from "../components/ui";
import { getDiagOp, lookupDiag } from "../services/toolsService";
import type { DiagOp, DiagState } from "../types";
import { DIAG_MAX_LINES, countText, pickedRefs, refKeyOf, splitLines, stateCounts, tableRows, todoRefs } from "../utils/diag";
import { DIAG_GUIDE } from "../utils/guide";

const POLL_MS = 1000;

function StateBadge({ state }: { state: DiagState }) {
  if (state === "invalid") return <Pill tone="amber">형식 오류</Pill>;
  return <KeyStateBadge state={state} />;
}

/** 진단명 예외 — 진단명 줄을 찾아 패턴을 예외한다 (photon-tool 진단명 예외 탭) */
export function DiagPage() {
  const { can, loaded } = useFeatures(PATTERN_APP);
  const allowed = can(PatternFeature.EXCEPT);
  return (
    <PageShell title="진단명 예외" guide={allowed ? DIAG_GUIDE : undefined}>
      {!loaded ? null : allowed ? <Diag /> : <AppCenterMessage>패턴 예외 권한이 없습니다</AppCenterMessage>}
    </PageShell>
  );
}

function Diag() {
  const { theme, table, th, td } = useTableStyles();
  const c = theme.colors;
  const user = useAuthStore((s) => s.user);
  const actor = (user?.name || user?.id || "").slice(0, 64);
  const [text, setText] = useState("");
  const [hostAll, setHostAll] = useState(false);
  const [op, setOp] = useState<DiagOp | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dialog, setDialog] = useState(false);
  const lastLines = useRef<string[]>([]);

  const rows = useMemo(() => tableRows(op?.rows ?? []), [op]);
  const todo = useMemo(() => todoRefs(op?.rows ?? []), [op]);
  const picked = useMemo(() => (op ? pickedRefs(op.rows, selected) : []), [op, selected]);
  const sc = op ? stateCounts(op) : { todo: 0, excepted: 0 };

  // 도는 동안 1초마다 읽는다 — 앞 요청이 끝난 뒤에 다음을 건다 (겹치지 않음)
  const opId = op?.op_id;
  const running = op?.operation?.state === "running";
  useEffect(() => {
    if (!opId || !running) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;
    const tick = async () => {
      let again = true;
      try {
        const next = await getDiagOp(opId);
        if (cancelled) return;
        setOp(next);
        again = next.operation?.state === "running";
      } catch (e) {
        if (cancelled) return;
        setError(errorText(e));
      }
      if (again && !cancelled) timer = setTimeout(() => void tick(), POLL_MS);
    };
    timer = setTimeout(() => void tick(), POLL_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [opId, running]);

  const find = async (lines: string[], all: boolean) => {
    setBusy(true);
    setError(null);
    try {
      const next = await lookupDiag(lines, all);
      lastLines.current = lines;
      setOp(next);
      setSelected(new Set(todoRefs(next.rows).map((r) => refKeyOf(r.kind, r.id)))); // 목업처럼 예외할 것은 처음에 모두 체크
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  const lines = splitLines(text);
  const nonEmpty = lines.some((l) => l.trim());
  const tooMany = lines.length > DIAG_MAX_LINES;

  const onFind = () => {
    if (!nonEmpty || tooMany) return;
    void find(lines, hostAll);
  };

  // 같은 샘플의 패턴 전부를 바꾸면 서버 조회 결과가 달라진다 — 보이는 표와 같은 줄로 다시 찾는다
  const onHostAll = (v: boolean) => {
    setHostAll(v);
    if (op && !running) void find(lastLines.current, v);
  };

  const allPicked = todo.length > 0 && picked.length === todo.length;
  const somePicked = picked.length > 0 && !allPicked;
  const toggleAll = () => setSelected(allPicked ? new Set() : new Set(todo.map((r) => refKeyOf(r.kind, r.id))));
  const toggle = (k: string) =>
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(k)) n.delete(k);
      else n.add(k);
      return n;
    });

  const canOpen = !!op && (picked.length > 0 || (op.operation != null && op.operation.state !== "done"));

  return (
    <div style={{ overflowY: "auto", flex: 1, minHeight: 0 }}>
      <Card>
        <div style={{ display: "flex", gap: "16px", alignItems: "flex-start", flexWrap: "wrap" }}>
          <div style={{ flex: 1, minWidth: "320px" }} data-guide="diag-input">
            <textarea
              aria-label="진단명 목록"
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={6}
              placeholder={"Trojan/Agent.3402.H\nTrojan/Generic.88.M\nBackdoor/Mirai.I"}
              style={{ width: "100%", boxSizing: "border-box", font: "inherit", fontSize: theme.fontSize.lg, border: `1px solid ${c.border}`, background: c.surface, color: c.text, padding: "7px 10px", borderRadius: "6px", resize: "vertical" }}
            />
            <Caption>
              한 줄에 하나 · <code>카테고리/패밀리[.변형].종류</code> (종류 S=HSB H=HDB M=MDB I=IHB L=LDB, 변형 생략 = 0)
            </Caption>
            {tooMany && <ErrorLine>{`한 번에 ${DIAG_MAX_LINES}줄까지 찾을 수 있습니다 (지금 ${lines.length}줄)`}</ErrorLine>}
          </div>
          <div style={{ display: "grid", gap: "8px" }}>
            <label data-guide="diag-host-all" style={{ display: "flex", gap: "6px", alignItems: "center", color: c.text, fontSize: theme.fontSize.base }}>
              <input type="checkbox" checked={hostAll} disabled={busy || running} onChange={(e) => onHostAll(e.target.checked)} /> 같은 샘플의 패턴 전부(LDB 제외)
            </label>
            <span data-guide="diag-find">
              <Button onClick={onFind} disabled={busy || !nonEmpty || tooMany}>
                {busy ? "찾는 중…" : "찾기"}
              </Button>
            </span>
          </div>
        </div>
        <ErrorLine>{error}</ErrorLine>
      </Card>

      {op && (
        <Card guide="diag-table">
          <div style={{ display: "flex", gap: "10px", alignItems: "center", marginBottom: "10px" }}>
            <span style={{ color: c.textMuted, fontSize: theme.fontSize.base }}>{countText(op.counts, sc.todo, sc.excepted)}</span>
            <span style={{ flex: 1 }} />
            <span data-guide="diag-except">
              <DangerButton onClick={() => setDialog(true)} disabled={!canOpen}>
                예외… ({picked.length})
              </DangerButton>
            </span>
          </div>
          <div style={{ overflowX: "auto" }}>
            <table style={table}>
              <thead>
                <tr>
                  <th style={{ ...th, width: "28px" }}>
                    <input
                      type="checkbox"
                      aria-label="전체 선택"
                      checked={allPicked}
                      ref={(el) => {
                        if (el) el.indeterminate = somePicked;
                      }}
                      disabled={todo.length === 0 || running}
                      onChange={toggleAll}
                    />
                  </th>
                  <th style={th}>진단명</th>
                  <th style={th}>종류</th>
                  <th style={th}>상태</th>
                  <th style={th}>패턴 id</th>
                  <th style={th}>근거 샘플 id</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const k = r.ref ? refKeyOf(r.ref.kind, r.ref.id) : null;
                  return (
                    <tr key={r.key} style={r.child ? { background: c.surfaceMuted } : undefined}>
                      <td style={td}>
                        {k && <input type="checkbox" aria-label={r.item.diagname} checked={selected.has(k)} disabled={running} onChange={() => toggle(k)} />}
                      </td>
                      <td style={td}>
                        <span style={{ paddingLeft: r.child ? "10px" : 0 }}>{r.child ? `└ ${r.item.diagname}` : r.item.diagname}</span>
                      </td>
                      <td style={td}>{r.item.kind ? KIND_LABEL[r.item.kind] : "—"}</td>
                      <td style={td}>
                        <StateBadge state={r.item.state} />
                      </td>
                      <td style={td}>{r.item.signature_id ?? "—"}</td>
                      <td style={td}>{r.item.sample_id ?? "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {dialog && op && (
        <DiagExceptDialog
          op={op}
          picked={picked}
          actor={actor}
          onClose={() => setDialog(false)}
          onOp={(next) => setOp(next)}
        />
      )}
    </div>
  );
}
