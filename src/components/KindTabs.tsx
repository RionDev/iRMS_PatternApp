import { useThemeStore } from "@common/stores/themeStore";
import type { Kind, SignatureSummary } from "../types/pattern";
import { KINDS, fmtNum } from "../utils/format";

/** 종류 탭 — 탭 옆 숫자는 종류별 전체 행 수(summary), 오른쪽에 고른 종류의 설명 */
export function KindTabs({ kind, summary, onChange }: { kind: Kind; summary: SignatureSummary | null; onChange: (k: Kind) => void }) {
  const { theme } = useThemeStore();
  const c = theme.colors;
  const totals = new Map(summary?.kinds.map((k) => [k.kind, k.total]) ?? []);
  const current = KINDS.find((k) => k.kind === kind);
  return (
    <div
      role="tablist"
      aria-label="패턴 종류"
      data-guide="pattern-kinds"
      style={{ display: "flex", gap: "4px", borderBottom: `1px solid ${c.border}`, marginBottom: "12px", flexShrink: 0, alignItems: "stretch" }}
    >
      {KINDS.map((k) => {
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
