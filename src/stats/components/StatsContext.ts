import { createContext, useContext } from 'react';
import type { StatsQuery } from '../hooks/useStatsQuery';

export interface StatsCtx extends StatsQuery {
  /** export_csv 기능 — 없으면 카드 CSV 버튼을 숨긴다 */
  canCsv: boolean;
}

export const StatsContext = createContext<StatsCtx | null>(null);

export function useStatsCtx(): StatsCtx {
  const ctx = useContext(StatsContext);
  if (!ctx) throw new Error('StatsShell 안에서만 쓴다');
  return ctx;
}
