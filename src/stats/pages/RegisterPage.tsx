import { useThemeStore } from '@common/stores/themeStore';
import { useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { CardGrid, ChartCard, ChartState, Legend } from '../components/ChartCard';
import { EChart, stackedBarOption, type ChartClickParams } from '../components/EChart';
import { KpiCard, KpiRow } from '../components/KpiCard';
import { StatBody } from '../components/StatBody';
import { StatsBar, StatsShell } from '../components/StatsShell';
import { useStatsCtx } from '../components/StatsContext';
import { StatTable } from '../components/StatTable';
import { useStat } from '../hooks/useStat';
import { getRegister } from '../services/statsService';
import type { RegisterStats } from '../types/stats';
import { dateSpan, formatCount, formatRange, periodDays, periodLabel, shortDate } from '../utils/format';
import { statsGuide } from '../utils/guide';
import { KIND_TEXT, STAT_KINDS, searchUrl } from '../utils/kinds';

const GUIDE = statsGuide('register', [
  { target: 'register-daily', title: '일별 패턴 등록', body: '날마다 처음 등록된 패턴 수를 종류별로 쌓아 보입니다. 막대를 누르면 그날 그 종류의 등록분을 패턴 검색에서 엽니다.' },
  { target: 'register-kinds', title: '종류별 현황', body: '종류마다 전체 패턴 수, 기간 등록, 재관측입니다. 재관측은 이틀 연속 집계가 있어야 나오고, 없으면 — 입니다.' },
]);

const CHART_H = 220;
const SEEN_COLOR = '#64748b';

function Content() {
  const { theme } = useThemeStore();
  const navigate = useNavigate();
  const { view, apiView, kind } = useStatsCtx();
  const state = useStat(() => getRegister(apiView, kind), [apiView, kind]);
  const d = state.data;

  // 종류를 고르면 그 종류만, 아니면 HDB · MDB · IHB · LDB (HSB 는 등록이 있을 때만)
  const shown = useMemo(
    () => STAT_KINDS.filter((k) => (kind ? k.kind === kind : k.kind !== 'hsb' || (d?.daily ?? []).some((x) => x.by_kind.hsb > 0))),
    [kind, d],
  );
  const labels = useMemo(() => (d?.daily ?? []).map((x) => shortDate(x.date)), [d]);
  const dailyOption = useMemo(
    () => stackedBarOption(theme, labels, shown.map((k) => ({ name: k.label, color: k.color, data: (d?.daily ?? []).map((x) => x.by_kind[k.kind]) }))),
    [theme, labels, shown, d],
  );
  const seenOption = useMemo(
    () => stackedBarOption(theme, (d?.seen_daily ?? []).map((x) => shortDate(x.date)), [{ name: '재관측', color: SEEN_COLOR, data: (d?.seen_daily ?? []).map((x) => x.count) }]),
    [theme, d],
  );
  const openDay = useCallback(
    (p: ChartClickParams) => {
      const day = d?.daily[p.dataIndex];
      const k = STAT_KINDS.find((x) => x.label === p.seriesName)?.kind ?? kind;
      if (day) navigate(searchUrl(k, dateSpan(day.date)));
    },
    [d, kind, navigate],
  );
  const days = periodDays(view);

  return (
    <>
      <StatsBar range={d ? formatRange(apiView, d.range) : ''} basis={view === 'rising' ? '주간 기준' : undefined} />
      <KpiRow>
        <KpiCard label="전체 패턴" value={formatCount(d?.kpi.total)} sub={kind ? KIND_TEXT[kind] : '5종 합'} />
        <KpiCard label="기간 등록" value={formatCount(d?.kpi.period)} sub={periodLabel(view)} />
        <KpiCard label="재관측" value={formatCount(d?.kpi.seen)} sub="이미 있던 패턴을 다시 본 횟수" />
        <KpiCard
          label="하루 평균"
          value={d?.kpi.daily_avg == null ? '—' : d.kpi.daily_avg.toLocaleString('ko-KR', { maximumFractionDigits: 1 })}
          sub={days ? `기간 등록 ÷ ${days}` : '기간 등록 ÷ 일수'}
        />
      </KpiRow>
      <CardGrid>
        <ChartCard
          title="일별 패턴 등록"
          wide
          guide="register-daily"
          extra={<Legend items={shown.map((k) => ({ name: k.label, color: k.color }))} />}
          csv={d ? dailyCsv(d) : undefined}
          note="처음 등록일 기준. LDB 는 매월 한 번 만들어져 그날만 솟습니다. 막대를 누르면 그날 등록분을 패턴 검색에서 엽니다."
        >
          <StatBody state={state} height={CHART_H} isEmpty={(x) => x.daily.length === 0}>
            {() => <EChart option={dailyOption} height={CHART_H} onClick={openDay} />}
          </StatBody>
        </ChartCard>
        <ChartCard
          title="일별 재관측"
          csv={d ? { card: 'register-seen', header: ['날짜', '재관측'], rows: d.seen_daily.map((x) => [x.date, x.count]) } : undefined}
          note="이미 있던 패턴이 다시 들어온 횟수 — 같은 악성코드가 계속 유입되는지 봅니다."
        >
          <StatBody state={state} height={CHART_H}>
            {(x) =>
              x.seen_daily.every((s) => s.count == null) ? (
                <ChartState height={CHART_H}>재관측 값이 아직 없습니다 (이틀 연속 집계된 뒤에 나옵니다)</ChartState>
              ) : (
                <EChart option={seenOption} height={CHART_H} />
              )
            }
          </StatBody>
        </ChartCard>
        <ChartCard
          title="종류별 현황"
          guide="register-kinds"
          csv={d ? { card: 'register-kinds', header: ['종류', '전체', '기간 등록', '재관측'], rows: d.kinds.map((k) => [KIND_TEXT[k.kind], k.total, k.period, k.seen]) } : undefined}
        >
          <StatBody state={state} height={CHART_H}>
            {(x) => (
              <StatTable
                rows={x.kinds}
                rowKey={(k) => k.kind}
                columns={[
                  { label: '종류', render: (k) => KIND_TEXT[k.kind] },
                  { label: '전체', num: true, render: (k) => formatCount(k.total) },
                  { label: '기간 등록', num: true, render: (k) => formatCount(k.period) },
                  { label: '재관측', num: true, render: (k) => formatCount(k.seen) },
                ]}
              />
            )}
          </StatBody>
        </ChartCard>
      </CardGrid>
    </>
  );
}

function dailyCsv(d: RegisterStats) {
  return {
    card: 'register-daily',
    header: ['날짜', ...STAT_KINDS.map((k) => k.label)],
    rows: d.daily.map((x) => [x.date, ...STAT_KINDS.map((k) => x.by_kind[k.kind])]),
  };
}

export function RegisterPage() {
  return (
    <StatsShell title="등록" guide={GUIDE}>
      <Content />
    </StatsShell>
  );
}
