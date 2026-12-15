import type { ReactNode } from 'react';
import { useThemeStore } from '@common/stores/themeStore';

export interface StatColumn<T> {
  label: string;
  /** 숫자 칸 — 오른쪽 정렬 */
  num?: boolean;
  render: (row: T) => ReactNode;
}

/** 카드 안 작은 표 (목업 table) — 마지막에 합계 줄 등 footer 를 붙일 수 있다 */
export function StatTable<T>({ columns, rows, rowKey, footer }: { columns: StatColumn<T>[]; rows: T[]; rowKey: (r: T) => string | number; footer?: ReactNode[] }) {
  const { theme } = useThemeStore();
  const c = theme.colors;
  const cell = (num?: boolean) => ({
    padding: '8px',
    borderBottom: `1px solid ${c.border}`,
    textAlign: num ? ('right' as const) : ('left' as const),
    fontVariantNumeric: num ? 'tabular-nums' : undefined,
  });
  return (
    <div style={{ overflowX: 'auto' }}>
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: theme.fontSize.base, color: c.text }}>
        <thead>
          <tr>
            {columns.map((col) => (
              <th key={col.label} style={{ ...cell(col.num), color: c.textMuted, fontWeight: 500, whiteSpace: 'nowrap' }}>
                {col.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={rowKey(r)}>
              {columns.map((col) => (
                <td key={col.label} style={cell(col.num)}>
                  {col.render(r)}
                </td>
              ))}
            </tr>
          ))}
          {footer && (
            <tr>
              {footer.map((f, i) => (
                <td key={i} style={{ ...cell(columns[i]?.num), color: c.text }}>
                  {f}
                </td>
              ))}
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
