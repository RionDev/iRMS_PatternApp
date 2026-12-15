import type { ReactNode } from 'react';
import { useThemeStore } from '@common/stores/themeStore';

/** KPI 한 칸 — 이름 · 큰 숫자 · 아래 설명 (목업 .kpi) */
export function KpiCard({ label, value, sub }: { label: string; value: ReactNode; sub?: ReactNode }) {
  const { theme } = useThemeStore();
  const c = theme.colors;
  return (
    <div
      style={{
        backgroundColor: c.surface,
        border: `1px solid ${c.border}`,
        borderRadius: theme.radius.md,
        boxShadow: theme.shadow.card,
        padding: '18px 20px',
        boxSizing: 'border-box',
        minWidth: 0,
      }}
    >
      <div style={{ fontSize: theme.fontSize.sm, color: c.textMuted }}>{label}</div>
      <div style={{ fontSize: '26px', fontWeight: 800, lineHeight: 1.3, marginTop: '4px', color: c.text }}>{value}</div>
      <div style={{ fontSize: theme.fontSize.sm, color: c.textMuted, minHeight: '18px' }}>{sub}</div>
    </div>
  );
}

export function KpiRow({ children }: { children: ReactNode }) {
  return (
    <div data-guide="stats-kpi" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '14px' }}>
      {children}
    </div>
  );
}
