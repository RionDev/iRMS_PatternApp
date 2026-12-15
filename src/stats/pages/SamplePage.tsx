import { CardGrid, ChartCard } from '../components/ChartCard';
import { HBars } from '../components/HBars';
import { KpiCard, KpiRow } from '../components/KpiCard';
import { StatBody } from '../components/StatBody';
import { StatsBar, StatsShell } from '../components/StatsShell';
import { useStatsCtx } from '../components/StatsContext';
import { useStat } from '../hooks/useStat';
import { getSample } from '../services/statsService';
import type { NamedCount } from '../types/stats';
import { formatCount, formatDecimal, formatRange, formatRatio } from '../utils/format';
import { statsGuide } from '../utils/guide';

const GUIDE = statsGuide('sample', [
  { target: 'stats-cards', title: '근거 샘플', body: '패턴을 낸 근거 샘플의 파일 형식 · 수집 경로 · 등록 시점 진단율 구간별 패턴 수입니다. 근거 샘플 수는 날짜마다 고유한 샘플을 센 합이라, 여러 날에 걸친 같은 샘플은 날마다 셉니다.' },
]);

const H = 160;

/** 진단율 구간 — 0 → "0~9%", 10 → "100%" */
export function bucketLabel(b: number): string {
  return b >= 10 ? '100%' : `${b * 10}~${b * 10 + 9}%`;
}

const namedRows = (items: NamedCount[]) => items.map((x) => ({ key: x.id, label: x.name, value: x.count }));
const namedCsv = (card: string, label: string, items: NamedCount[]) => ({ card, header: [`${label} id`, label, '패턴'], rows: items.map((x) => [x.id, x.name, x.count]) });

function Content() {
  const { view, apiView, kind } = useStatsCtx();
  const state = useStat(() => getSample(apiView, kind), [apiView, kind]);
  const d = state.data;
  return (
    <>
      <StatsBar range={d ? formatRange(apiView, d.range) : ''} basis={view === 'rising' ? '주간 기준' : undefined} />
      <KpiRow>
        <KpiCard label="기간 등록" value={formatCount(d?.kpi.period)} />
        <KpiCard label="근거 샘플 수 (날짜별 고유 합)" value={formatCount(d?.kpi.samples_daily_distinct_sum)} sub="패턴을 낸 샘플" />
        <KpiCard label="샘플당 패턴" value={formatDecimal(d?.kpi.per_sample)} sub="평균" />
        <KpiCard label="PE 비중" value={formatRatio(d?.kpi.pe_share)} sub="기간 등록 중" />
      </KpiRow>
      <CardGrid>
        <ChartCard title="파일 형식별 패턴" csv={d ? namedCsv('sample-format', '파일 형식', d.format) : undefined} note="패턴을 낸 근거 샘플의 파일 형식(샘플 앱 파일 타입과 같은 분류).">
          <StatBody state={state} height={H}>
            {(x) => <HBars rows={namedRows(x.format)} />}
          </StatBody>
        </ChartCard>
        <ChartCard title="수집 경로별 패턴" csv={d ? namedCsv('sample-source', '수집 경로', d.source) : undefined} note="근거 샘플이 어디서 들어왔는지(샘플 source).">
          <StatBody state={state} height={H}>
            {(x) => <HBars rows={namedRows(x.source)} />}
          </StatBody>
        </ChartCard>
        <ChartCard
          title="등록 시점 진단율 구간"
          wide
          csv={d ? { card: 'sample-ratio', header: ['구간', '진단율', '패턴'], rows: d.ratio.map((r) => [r.bucket, bucketLabel(r.bucket), r.count]) } : undefined}
          note="패턴이 등록될 때 근거 샘플의 VT 진단율. 낮은 구간이 늘면 black 기준(데몬 BLACK_RATIO)을 볼 때입니다."
        >
          <StatBody state={state} height={H}>
            {(x) => <HBars unit="건" rows={x.ratio.map((r) => ({ key: r.bucket, label: bucketLabel(r.bucket), value: r.count }))} />}
          </StatBody>
        </ChartCard>
      </CardGrid>
    </>
  );
}

export function SamplePage() {
  return (
    <StatsShell title="근거 샘플" guide={GUIDE}>
      <Content />
    </StatsShell>
  );
}
