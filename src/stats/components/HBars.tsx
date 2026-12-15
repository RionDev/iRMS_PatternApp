import { useThemeStore } from '@common/stores/themeStore';
import type { ReactNode } from 'react';
import { formatCount } from '../utils/format';
import { ChartState } from './ChartCard';

export interface HBarRow {
  key: string | number;
  label: string;
  value: number;
}

interface HBarsProps {
  rows: HBarRow[];
  /** 상위 밖 합 — 막대 없이 마지막 줄 "그 밖" 으로 보인다. 막대 길이(최댓값)에는 넣지 않는다 */
  others?: number;
  /** 값 옆에 비중(행 ÷ (rows 합 + others)) 을 붙인다 */
  share?: boolean;
  unit?: string;
  empty?: string;
  labelWidth?: number;
}

function pct(value: number, total: number): string {
  return total > 0 ? `${((value / total) * 100).toFixed(1)}%` : '—';
}

/** 가로 막대 목록 — 이름 · 막대 · 값 (· 비중) (목업 .hb). 이름 있는 행 중 가장 큰 값이 꽉 찬 막대 */
export function HBars({ rows, others, share = false, unit = '', empty = '해당 기간 데이터가 없습니다', labelWidth = 110 }: HBarsProps) {
  const { theme } = useThemeStore();
  const c = theme.colors;
  const rest = others && others > 0 ? others : 0;
  if (rows.length === 0 && rest === 0) return <ChartState height={120}>{empty}</ChartState>;
  const max = Math.max(...rows.map((r) => r.value), 1);
  const total = rows.reduce((s, r) => s + r.value, 0) + rest;
  const columns = `${labelWidth}px minmax(0, 1fr) 80px${share ? ' 56px' : ''}`;
  const line = (key: string | number, label: string, bar: ReactNode, value: number, muted: boolean) => (
    <div
      key={key}
      style={{ display: 'grid', gridTemplateColumns: columns, gap: '10px', alignItems: 'center', margin: '8px 0', fontSize: theme.fontSize.base, color: muted ? c.textMuted : c.text }}
    >
      <span title={label} style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
        {label}
      </span>
      {bar}
      <span style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
        {formatCount(value)}
        {unit}
      </span>
      {share && <span style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums', color: c.textMuted }}>{pct(value, total)}</span>}
    </div>
  );
  return (
    <div>
      {rows.map((r) =>
        line(
          r.key,
          r.label,
          <div style={{ height: '14px', background: c.surfaceMuted, borderRadius: '3px', overflow: 'hidden' }}>
            <div style={{ height: '100%', width: `${(r.value / max) * 100}%`, background: c.primary }} />
          </div>,
          r.value,
          false,
        ),
      )}
      {rest > 0 && line('__others', '그 밖', <span />, rest, true)}
    </div>
  );
}
