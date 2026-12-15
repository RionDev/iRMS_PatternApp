import type { DateRange, View } from '../types/stats';

/** 개수 — null 은 "—" (0 이 아니다) */
export function formatCount(n: number | null | undefined): string {
  return n == null ? '—' : n.toLocaleString('ko-KR');
}

/** 0..1 → "71.2%" */
export function formatRatio(r: number | null | undefined): string {
  return r == null ? '—' : `${(r * 100).toFixed(1)}%`;
}

/** 평균 — 소수 둘째 자리 */
export function formatDecimal(n: number | null | undefined, digits = 2): string {
  return n == null ? '—' : n.toLocaleString('ko-KR', { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

/** 전주 대비 — +12% · −4% (음수는 목업처럼 긴 빼기표) */
export function formatGrowth(g: number): string {
  const r = Math.round(g);
  return r >= 0 ? `+${r.toLocaleString('ko-KR')}%` : `−${Math.abs(r).toLocaleString('ko-KR')}%`;
}

/** 기간 문구 — 주간 "2026-12-08 ~ 12-14", 하루 "2026-12-14", 전체 "전체 기간" */
export function formatRange(view: View, range: DateRange | null): string {
  if (view === 'total') return '전체 기간';
  if (!range) return '';
  if (range.from === range.to) return view === 'today' ? `오늘 (${range.from})` : range.from;
  return `${range.from} ~ ${range.to.slice(5)}`;
}

/** 급상승 창 — "전주 12-01~12-07 · 이번 주 12-08~12-14" */
export function formatRising(prev: DateRange, cur: DateRange | null): string {
  const md = (d: string) => d.slice(5);
  const now = cur ? ` · 이번 주 ${md(cur.from)}~${md(cur.to)}` : '';
  return `전주 ${md(prev.from)}~${md(prev.to)}${now}`;
}

/** 축 · 표의 날짜 — 일별은 MM-DD, 전체(월별)는 YYYY-MM 그대로 */
export function shortDate(d: string): string {
  return d.length === 10 ? d.slice(5) : d;
}

/** KPI "기간 등록" 아래 문구 */
export function periodLabel(view: View): string {
  switch (view) {
    case 'today':
      return '오늘';
    case 'day':
      return '어제';
    case 'week':
    case 'rising':
      return '지난 7일';
    case 'month':
      return '지난 30일';
    case 'total':
      return '전체 기간';
  }
}

/** 그 기간의 날짜 수 (하루 평균 문구) — 전체는 null */
export function periodDays(view: View): number | null {
  switch (view) {
    case 'today':
    case 'day':
      return 1;
    case 'week':
    case 'rising':
      return 7;
    case 'month':
      return 30;
    case 'total':
      return null;
  }
}

/** 막대 날짜 → 패턴 검색 from · to. 월(YYYY-MM)은 그 달 첫날 ~ 마지막 날 */
export function dateSpan(d: string): { from: string; to: string } {
  if (d.length === 10) return { from: d, to: d };
  const [y, m] = d.split('-').map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return { from: `${d}-01`, to: `${d}-${String(last).padStart(2, '0')}` };
}
