import { useThemeStore } from '@common/stores/themeStore';
import { useMemo } from 'react';
import { CardGrid, ChartCard, Legend } from '../components/ChartCard';
import { EChart, stackedBarOption } from '../components/EChart';
import { HBars } from '../components/HBars';
import { KpiCard, KpiRow } from '../components/KpiCard';
import { StatBody } from '../components/StatBody';
import { StatsBar, StatsShell } from '../components/StatsShell';
import { useStatsCtx } from '../components/StatsContext';
import { StatTable } from '../components/StatTable';
import { useStat } from '../hooks/useStat';
import { getDeploy } from '../services/statsService';
import { formatCount, formatRange, formatRatio, shortDate } from '../utils/format';
import { statsGuide } from '../utils/guide';
import { KIND_TEXT } from '../utils/kinds';

const GUIDE = statsGuide('deploy', [
  { target: 'deploy-kinds', title: '종류별 배포', body: '종류마다 전체 · 배포 · 배포율 · 예외 패턴 수입니다. 배포 표가 없는 LDB · HSB 는 — 로 보입니다. 마지막 집계 날짜 기준입니다.' },
  { target: 'deploy-exception', title: '일별 예외 · 해제', body: '예외 이력에서 날마다 예외한 수와 해제한 수입니다. 아래에 예외 사유와 처리 주체가 있습니다.' },
]);

const H = 160;
const CHART_H = 220;
const EXCEPT_COLOR = '#dc2626';
const RELEASE_COLOR = '#16a34a';
const NO_DEPLOY_TABLE = new Set(['ldb', 'hsb']);

function Content() {
  const { theme } = useThemeStore();
  const { view, apiView, kind } = useStatsCtx();
  const state = useStat(() => getDeploy(apiView, kind), [apiView, kind]);
  const d = state.data;
  const exOption = useMemo(
    () =>
      stackedBarOption(
        theme,
        (d?.exception_daily ?? []).map((x) => shortDate(x.date)),
        [
          { name: '예외', color: EXCEPT_COLOR, data: (d?.exception_daily ?? []).map((x) => x.except) },
          { name: '해제', color: RELEASE_COLOR, data: (d?.exception_daily ?? []).map((x) => x.release) },
        ],
      ),
    [theme, d],
  );
  const asOf = d?.as_of ? ` (${d.as_of} 기준)` : '';

  return (
    <>
      <StatsBar range={d ? formatRange(apiView, d.range) : ''} basis={view === 'rising' ? '주간 기준' : undefined} />
      <KpiRow>
        <KpiCard label="현재 배포" value={formatCount(d?.kpi.deployed)} sub="HDB · MDB · IHB" />
        <KpiCard label="배포 안 됨" value={formatCount(d?.kpi.not_deployed)} sub="배포 표에 없음" />
        <KpiCard label="예외 패턴" value={formatCount(d?.kpi.except_total)} sub="전체" />
        <KpiCard label="기간 예외 · 해제" value={d ? `${formatCount(d.kpi.period_except)} · ${formatCount(d.kpi.period_release)}` : '—'} sub="이력 기준" />
      </KpiRow>
      <CardGrid>
        <ChartCard
          title="종류별 배포"
          guide="deploy-kinds"
          csv={d ? { card: 'deploy-kinds', header: ['종류', '전체', '배포', '배포율', '예외'], rows: d.kinds.map((k) => [KIND_TEXT[k.kind], k.total, k.deployed, k.rate, k.except]) } : undefined}
          note={`배포 = 배포 표에 있음. LDB · HSB 는 전량 재생성이라 배포 표가 없습니다.${asOf}`}
        >
          <StatBody state={state} height={H}>
            {(x) => (
              <StatTable
                rows={x.kinds}
                rowKey={(k) => k.kind}
                columns={[
                  { label: '종류', render: (k) => KIND_TEXT[k.kind] },
                  { label: '전체', num: true, render: (k) => formatCount(k.total) },
                  { label: '배포', num: true, render: (k) => formatCount(k.deployed) },
                  { label: '배포율', num: true, render: (k) => formatRatio(k.rate) },
                  { label: '예외', num: true, render: (k) => formatCount(k.except) },
                ]}
              />
            )}
          </StatBody>
        </ChartCard>
        <ChartCard
          title="슬롯별 배포"
          csv={d ? { card: 'deploy-slots', header: ['슬롯', '배포'], rows: d.slots.map((s) => [s.slot, s.count]) } : undefined}
          note="슬롯마다 비슷해야 정상입니다."
        >
          <StatBody state={state} height={H}>
            {(x) => (
              <HBars
                rows={x.slots.map((s) => ({ key: s.slot, label: `슬롯 ${s.slot}`, value: s.count }))}
                empty={kind && NO_DEPLOY_TABLE.has(kind) ? `${KIND_TEXT[kind]} 는 배포 표가 없습니다` : '배포 기록이 없습니다'}
              />
            )}
          </StatBody>
        </ChartCard>
        <ChartCard
          title="일별 예외 · 해제"
          wide
          guide="deploy-exception"
          extra={<Legend items={[{ name: '예외', color: EXCEPT_COLOR }, { name: '해제', color: RELEASE_COLOR }]} />}
          csv={d ? { card: 'deploy-exception', header: ['날짜', '예외', '해제'], rows: d.exception_daily.map((x) => [x.date, x.except, x.release]) } : undefined}
          note="예외 이력 기준."
        >
          <StatBody state={state} height={CHART_H} isEmpty={(x) => x.exception_daily.length === 0}>
            {() => <EChart option={exOption} height={CHART_H} />}
          </StatBody>
        </ChartCard>
        <ChartCard title="예외 사유" csv={d ? { card: 'deploy-reasons', header: ['사유 id', '예외 사유', '건수'], rows: d.reasons.map((r) => [r.id, r.name, r.count]) } : undefined}>
          <StatBody state={state} height={H}>
            {(x) => <HBars unit="건" labelWidth={140} rows={x.reasons.map((r) => ({ key: r.id, label: r.name, value: r.count }))} empty="기간 안에 예외가 없습니다" />}
          </StatBody>
        </ChartCard>
        <ChartCard
          title="처리 주체"
          csv={d ? { card: 'deploy-actors', header: ['처리 주체', '건수'], rows: d.actors.map((a) => [a.actor, a.count]) } : undefined}
          note="데몬이 자동으로 했는지 사람이 했는지."
        >
          <StatBody state={state} height={H}>
            {(x) => <HBars unit="건" labelWidth={140} rows={x.actors.map((a) => ({ key: a.actor, label: a.actor, value: a.count }))} empty="기간 안에 예외 · 해제가 없습니다" />}
          </StatBody>
        </ChartCard>
      </CardGrid>
    </>
  );
}

export function DeployPage() {
  return (
    <StatsShell title="배포 · 예외" guide={GUIDE}>
      <Content />
    </StatsShell>
  );
}
