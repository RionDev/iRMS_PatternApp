import { useThemeStore } from "@common/stores/themeStore";
import type { SignatureSummary, Tab } from "../types/pattern";
import { ALL_TAB, KINDS, fmtNum } from "../utils/format";

/** 종류 탭 — 맨 앞 전체(숫자 = 다섯 종류 합), 탭 옆 숫자는 종류별 전체 행 수(summary), 오른쪽에 고른 탭의 설명 */
export function KindTabs({ kind, summary, onChange }: { kind: Tab; summary: SignatureSummary | null; onChange: (k: Tab) => void }) {
  const { theme } = useThemeStore();
  const c = theme.colors;
  const totals = new Map<Tab, number>(summary?.kinds.map((k) => [k.kind, k.total]) ?? []);
  if (summary) totals.set("all", summary.kinds.reduce((n, k) => n + k.total, 0));
  const tabs: { kind: Tab; label: string; desc: string }[] = [{ kind: "all", ...ALL_TAB }, ...KINDS];
  const current = tabs.find((k) => k.kind === kind);
  return (
    <div
      role="tablist"
      aria-label="패턴 종류"
      data-guide="pattern-kinds"
      style={{ display: "flex", gap: "4px", borderBottom: `1px solid ${c.border}`, marginBottom: "12px", flexShrink: 0, alignItems: "stretch" }}
    >
      {tabs.map((k) => {
        const on = k.kind === kind;
        return (
          <button
            key={k.kind}
            type="button"
            role="tab"
            aria-selected={on}
            onClick={() => onChange(k.kind)}
            style={{
              background: "none",
              border: 0,
              borderBottom: `2px solid ${on ? c.primary : "transparent"}`,
              marginBottom: "-1px",
              padding: "10px 16px",
              fontFamily: theme.fontFamily,
              fontSize: theme.fontSize.base,
              fontWeight: 600,
              color: on ? c.primary : c.textMuted,
              cursor: "pointer",
              whiteSpace: "nowrap",
            }}
          >
            {k.label}
            {totals.has(k.kind) && <small style={{ fontWeight: 400, marginLeft: "6px", color: c.textMuted, fontSize: theme.fontSize.sm }}>{fmtNum(totals.get(k.kind))}</small>}
          </button>
        );
      })}
      <span style={{ marginLeft: "auto", alignSelf: "center", color: c.textMuted, fontSize: theme.fontSize.sm, padding: "0 4px", whiteSpace: "nowrap" }}>{current?.desc}</span>
    </div>
  );
}
