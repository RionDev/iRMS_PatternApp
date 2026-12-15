import { useThemeStore } from '@common/stores/themeStore';
import { formatCount } from '../utils/format';
import { ChartState } from './ChartCard';

export interface HBarRow {
  key: string | number;
  label: string;
  value: number;
}

/** 가로 막대 목록 — 이름 · 막대 · 값 (목업 .hb). 가장 큰 값이 꽉 찬 막대 */
export function HBars({ rows, unit = '', empty = '해당 기간 데이터가 없습니다', labelWidth = 110 }: { rows: HBarRow[]; unit?: string; empty?: string; labelWidth?: number }) {
  const { theme } = useThemeStore();
  const c = theme.colors;
  if (rows.length === 0) return <ChartState height={120}>{empty}</ChartState>;
  const max = Math.max(...rows.map((r) => r.value), 1);
  return (
    <div>
      {rows.map((r) => (
        <div
          key={r.key}
          style={{ display: 'grid', gridTemplateColumns: `${labelWidth}px minmax(0, 1fr) 80px`, gap: '10px', alignItems: 'center', margin: '8px 0', fontSize: theme.fontSize.base, color: c.text }}
        >
          <span title={r.label} style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {r.label}
          </span>
          <div style={{ height: '14px', background: c.surfaceMuted, borderRadius: '3px', overflow: 'hidden' }}>
            <div style={{ height: '100%', width: `${(r.value / max) * 100}%`, background: c.primary }} />
          </div>
          <span style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
            {formatCount(r.value)}
            {unit}
          </span>
        </div>
      ))}
    </div>
  );
}
