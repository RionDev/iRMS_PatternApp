import type { CSSProperties, ReactNode } from 'react';
import { useThemeStore } from '@common/stores/themeStore';
import { csvFileName, downloadCsv, toCsv, type CsvCell } from '../utils/csv';
import { useStatsCtx } from './StatsContext';

export interface CardCsv {
  /** 파일 이름의 카드 부분 — pattern-stats-<card>-<view>.csv */
  card: string;
  header: string[];
  rows: CsvCell[][];
}

interface ChartCardProps {
  title: string;
  /** 제목 오른쪽, CSV 앞 (범례 등) */
  extra?: ReactNode;
  /** 받은 데이터 그대로의 CSV — 데이터가 없으면 undefined (버튼 안 보임) */
  csv?: CardCsv;
  note?: ReactNode;
  /** 두 칸 차지 */
  wide?: boolean;
  guide?: string;
  children: ReactNode;
}

/** 통계 카드 — 제목 · (범례) · CSV 버튼 · 본문 · 아래 설명 (목업 .card) */
export function ChartCard({ title, extra, csv, note, wide, guide, children }: ChartCardProps) {
  const { theme } = useThemeStore();
  const { canCsv, view } = useStatsCtx();
  const c = theme.colors;
  const style: CSSProperties = {
    backgroundColor: c.surface,
    border: `1px solid ${c.border}`,
    borderRadius: theme.radius.md,
    boxShadow: theme.shadow.card,
    padding: '18px 20px',
    boxSizing: 'border-box',
    display: 'flex',
    flexDirection: 'column',
    minWidth: 0,
    gridColumn: wide ? 'span 2' : undefined,
  };
  return (
    <section style={style} data-guide={guide}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px', flexWrap: 'wrap', minHeight: '30px' }}>
        <h3 style={{ margin: 0, fontSize: theme.fontSize.lg, fontWeight: 700, color: c.text, flex: 1 }}>{title}</h3>
        {extra}
        {canCsv && csv && (
          <button
            type="button"
            data-guide="stats-csv"
            onClick={() => downloadCsv(csvFileName(csv.card, view), toCsv(csv.header, csv.rows))}
            style={{
              fontFamily: theme.fontFamily,
              fontSize: theme.fontSize.sm,
              border: `1px solid ${c.border}`,
              background: c.surface,
              color: c.text,
              padding: '5px 10px',
              borderRadius: '5px',
              cursor: 'pointer',
              minHeight: '30px',
            }}
          >
            CSV
          </button>
        )}
      </div>
      {children}
      {note && <div style={{ fontSize: theme.fontSize.sm, color: c.textMuted, marginTop: '10px' }}>{note}</div>}
    </section>
  );
}

/** 카드 두 칸 격자 (목업 .grid) */
export function CardGrid({ children }: { children: ReactNode }) {
  return <div data-guide="stats-cards" style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '16px' }}>{children}</div>;
}

/** 카드 머리 범례 — 색 상자 + 이름 */
export function Legend({ items }: { items: { name: string; color: string }[] }) {
  const { theme } = useThemeStore();
  return (
    <div style={{ display: 'flex', gap: '12px', fontSize: theme.fontSize.sm, color: theme.colors.textMuted, flexWrap: 'wrap' }}>
      {items.map((i) => (
        <span key={i.name} style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
          <span style={{ width: '12px', height: '10px', borderRadius: '2px', background: i.color, display: 'inline-block' }} />
          {i.name}
        </span>
      ))}
    </div>
  );
}

/** 카드 본문 로딩 · 실패 · 빈 상태 — 본문 높이를 유지한다 */
export function ChartState({ height, children }: { height: number; children: ReactNode }) {
  const { theme } = useThemeStore();
  return (
    <div style={{ height: `${height}px`, display: 'flex', alignItems: 'center', justifyContent: 'center', color: theme.colors.textMuted, fontSize: theme.fontSize.base, textAlign: 'center' }}>
      {children}
    </div>
  );
}
