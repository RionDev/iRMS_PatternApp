/** BE pattern_service src/schemas.py 통계 응답과 같은 이름 · 칸 (/api/pattern/stats/*) */
import type { Kind } from '../../types/pattern';

/** 화면 보기 — 급상승은 패밀리 순위만 따로 부르고, 나머지는 주간 값을 보인다 */
export type View = 'today' | 'day' | 'week' | 'month' | 'total' | 'rising';
/** API view 파라미터 (급상승 없음) */
export type ApiView = Exclude<View, 'rising'>;

export interface DateRange {
  from: string;
  to: string;
}

export interface StatsEnvelope {
  view: string;
  /** total 은 null */
  range: DateRange | null;
  computed_at: string | null;
}

export type KindCounts = Record<Kind, number>;

export interface RegisterStats extends StatsEnvelope {
  as_of: string | null;
  kpi: { total: number; period: number; seen: number | null; daily_avg: number | null };
  /** 빈 날도 0 으로 채워 온다. total 보기는 YYYY-MM */
  daily: { date: string; by_kind: KindCounts }[];
  seen_daily: { date: string; count: number | null }[];
  /** kind 를 고르면 그 종류 한 줄 */
  kinds: { kind: Kind; total: number; period: number; seen: number | null }[];
}

export interface FamilyItem {
  family_id: number;
  name: string;
  category: string;
  period: number;
  /** total 보기는 null */
  prev_period: number | null;
  /** prev_period 0 · null 이면 null */
  growth_pct: number | null;
  total: number;
  except: number;
}

export interface FamilyStats extends StatsEnvelope {
  kpi: { families: number; new_families: number; categories: number; top10_share: number | null };
  items: FamilyItem[];
  others: { count: number; period: number; total: number; except: number };
}

export interface FamilyRisingStats extends StatsEnvelope {
  prev_range: DateRange;
  items: FamilyItem[];
}

export interface FamilyNewStats extends StatsEnvelope {
  count: number;
  items: { family_id: number; name: string; category: string; first_date: string; total: number }[];
}

export interface NamedCount {
  id: number;
  name: string;
  count: number;
}

export interface CategoryStats extends StatsEnvelope {
  items: NamedCount[];
  others: number;
}

export interface SampleStats extends StatsEnvelope {
  kpi: { period: number; samples_daily_distinct_sum: number; per_sample: number | null; pe_share: number | null };
  format: NamedCount[];
  source: NamedCount[];
  /** bucket = 진단율 // 10 (100% → 10) */
  ratio: { bucket: number; count: number }[];
}

export interface DeployStats extends StatsEnvelope {
  /** 배포 · 슬롯 · 예외 패턴 수의 기준 snapshot 날짜 */
  as_of: string | null;
  kpi: { deployed: number | null; not_deployed: number | null; except_total: number; period_except: number; period_release: number };
  /** ldb · hsb 는 deployed · rate null */
  kinds: { kind: Kind; total: number; deployed: number | null; rate: number | null; except: number }[];
  slots: { slot: number; count: number }[];
  exception_daily: { date: string; except: number; release: number }[];
  reasons: NamedCount[];
  actors: { actor: string; count: number }[];
}
