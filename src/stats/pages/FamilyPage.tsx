import { useThemeStore } from '@common/stores/themeStore';
import { CardGrid, ChartCard } from '../components/ChartCard';
import { HBars } from '../components/HBars';
import { KpiCard, KpiRow } from '../components/KpiCard';
import { CatTag, NewTag, SearchLink } from '../components/Marks';
import { StatBody } from '../components/StatBody';
import { StatsBar, StatsShell } from '../components/StatsShell';
import { useStatsCtx } from '../components/StatsContext';
import { StatTable, type StatColumn } from '../components/StatTable';
import { useStat, type StatState } from '../hooks/useStat';
import { getCategory, getFamily, getFamilyNew, getFamilyRising } from '../services/statsService';
import type { FamilyItem, FamilyRisingStats, FamilyStats } from '../types/stats';
import { formatCount, formatGrowth, formatRange, formatRatio, formatRising } from '../utils/format';
import { statsGuide } from '../utils/guide';
import { searchUrl } from '../utils/kinds';

const GUIDE = statsGuide('family', [
  { target: 'family-rank', title: '패밀리 순위', body: '기간 등록이 많은 패밀리 상위 20개와 나머지 합입니다. 급상승 보기에서는 전주보다 크게 늘어난 순서로 바뀝니다. 패밀리를 누르면 그 패밀리로 패턴 검색을 엽니다. 종류를 고르지 않았으면 HDB 탭으로 엽니다.' },
  { target: 'family-new', title: '새로 나타난 패밀리', body: '기간 안에 처음 생긴 패밀리입니다.' },
]);

const LIMIT = 20;
const SIDE_LIMIT = 10;
/** 이만큼 넘게 늘면 빨간 글씨 */
const UP_MARK = 10;

function Growth({ item }: { item: FamilyItem }) {
  const { theme } = useThemeStore();
  if (item.growth_pct != null) {
    const up = item.growth_pct >= UP_MARK;
    return <span style={up ? { color: theme.colors.danger, fontWeight: 600 } : undefined}>{formatGrowth(item.growth_pct)}</span>;
  }
  return item.prev_period === 0 ? <NewTag /> : <>—</>;
}

function rankCsv(items: FamilyItem[], others: FamilyStats['others'] | null) {
  const rows: (string | number | null)[][] = items.map((f, i) => [i + 1, f.family_id, f.name, f.category, f.period, f.prev_period, f.growth_pct, f.total, f.except]);
  if (others && others.count > 0) rows.push([null, null, `나머지 ${others.count}개`, null, others.period, null, null, others.total, others.except]);
  return { card: 'family-rank', header: ['순위', '패밀리 id', '패밀리', '카테고리', '기간 등록', '전주 기간 등록', '전주 대비(%)', '전체 패턴', '예외'], rows };
}

function Content() {
  const { view, apiView, kind } = useStatsCtx();
  const rising = view === 'rising';
  const fam = useStat(() => getFamily(apiView, kind, LIMIT), [apiView, kind]);
  const rise = useStat<FamilyRisingStats | null>(() => (rising ? getFamilyRising(kind, LIMIT) : Promise.resolve(null)), [rising, kind]);
  const cat = useStat(() => getCategory(apiView, kind, SIDE_LIMIT), [apiView, kind]);
  const fresh = useStat(() => getFamilyNew(apiView, kind, SIDE_LIMIT), [apiView, kind]);
  const k = fam.data?.kpi;

  const rankState: StatState<{ items: FamilyItem[] } | null> = rising ? rise : fam;
  const columns: StatColumn<FamilyItem & { rank: number }>[] = [
    { label: '순위', render: (f) => f.rank },
    { label: '패밀리', render: (f) => (f.family_id === 0 ? f.name : <SearchLink to={searchUrl(kind, { q: f.name })}>{f.name}</SearchLink>) },
    { label: '카테고리', render: (f) => <CatTag>{f.category}</CatTag> },
    { label: '기간 등록', num: true, render: (f) => formatCount(f.period) },
    { label: '전주 대비', num: true, render: (f) => <Growth item={f} /> },
    { label: '전체 패턴', num: true, render: (f) => formatCount(f.total) },
    { label: '예외', num: true, render: (f) => formatCount(f.except) },
  ];
  const range = rising ? (rise.data ? formatRising(rise.data.prev_range, rise.data.range) : '') : fam.data ? formatRange(apiView, fam.data.range) : '';

  return (
    <>
      <StatsBar range={range} />
      <KpiRow>
        <KpiCard label="패밀리 수" value={formatCount(k?.families)} sub="기간 패턴이 하나 이상" />
        <KpiCard label="기간 새 패밀리" value={formatCount(k?.new_families)} sub="처음 나타난 패밀리" />
        <KpiCard label="카테고리 수" value={formatCount(k?.categories)} />
        <KpiCard label="상위 10 비중" value={formatRatio(k?.top10_share)} sub="기간 등록 중" />
      </KpiRow>
      <CardGrid>
        <ChartCard
          title="패밀리 순위"
          wide
          guide="family-rank"
          csv={rankState.data ? rankCsv(rankState.data.items, rising ? null : (fam.data?.others ?? null)) : undefined}
          note={`상위 20개와 나머지 합. 급상승 보기에서는 전주 대비 증가가 큰 순서로 바뀝니다. 패밀리를 누르면 패턴 검색을 엽니다${kind ? '' : '(종류를 고르지 않았으면 HDB 탭)'}.`}
        >
          <StatBody state={rankState} height={200} isEmpty={(x) => (x?.items.length ?? 0) === 0} emptyText={rising ? '급상승 패밀리가 없습니다' : '해당 기간 데이터가 없습니다'}>
            {(x) => {
              const others = !rising && fam.data && fam.data.others.count > 0 ? fam.data.others : null;
              return (
                <StatTable
                  rows={(x?.items ?? []).map((f, i) => ({ ...f, rank: i + 1 }))}
                  rowKey={(f) => f.family_id}
                  columns={columns}
                  footer={others ? ['', `나머지 ${others.count.toLocaleString('ko-KR')}개`, '', formatCount(others.period), '', formatCount(others.total), formatCount(others.except)] : undefined}
                />
              );
            }}
          </StatBody>
        </ChartCard>
        <ChartCard
          title="카테고리 비중 (기간 등록)"
          csv={
            cat.data
              ? { card: 'family-category', header: ['카테고리 id', '카테고리', '기간 등록'], rows: [...cat.data.items.map((c) => [c.id, c.name, c.count]), ...(cat.data.others > 0 ? [[null, '그 밖', cat.data.others]] : [])] }
              : undefined
          }
        >
          <StatBody state={cat} height={200}>
            {(x) => <HBars share rows={x.items.map((c) => ({ key: c.id, label: c.name, value: c.count }))} others={x.others} />}
          </StatBody>
        </ChartCard>
        <ChartCard
          title="새로 나타난 패밀리"
          guide="family-new"
          csv={fresh.data ? { card: 'family-new', header: ['패밀리 id', '패밀리', '카테고리', '처음 등록', '패턴'], rows: fresh.data.items.map((f) => [f.family_id, f.name, f.category, f.first_date, f.total]) } : undefined}
          note={`기간 안에 패밀리가 처음 생긴 것.${fresh.data && fresh.data.count > fresh.data.items.length ? ` 모두 ${fresh.data.count.toLocaleString('ko-KR')}개 중 ${fresh.data.items.length}개.` : ''}`}
        >
          <StatBody state={fresh} height={200} isEmpty={(x) => x.items.length === 0} emptyText="기간 안에 새로 나타난 패밀리가 없습니다">
            {(x) => (
              <StatTable
                rows={x.items}
                rowKey={(f) => f.family_id}
                columns={[
                  {
                    label: '패밀리',
                    render: (f) => (
                      <>
                        <SearchLink to={searchUrl(kind, { q: f.name })}>{f.name}</SearchLink>
                        <NewTag />
                      </>
                    ),
                  },
                  { label: '카테고리', render: (f) => f.category },
                  { label: '처음 등록', render: (f) => (apiView === 'total' ? f.first_date : f.first_date.slice(5)) },
                  { label: '패턴', num: true, render: (f) => formatCount(f.total) },
                ]}
              />
            )}
          </StatBody>
        </ChartCard>
      </CardGrid>
    </>
  );
}

export function FamilyPage() {
  return (
    <StatsShell title="패밀리" guide={GUIDE}>
      <Content />
    </StatsShell>
  );
}
