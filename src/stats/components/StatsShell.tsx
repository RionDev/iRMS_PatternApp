import { AppCenterMessage } from '@common/components/AppCenterMessage';
import type { GuideConfig } from '@common/components/GuideTour';
import { useFeatures } from '@common/hooks/useFeatures';
import { useThemeStore } from '@common/stores/themeStore';
import type { ReactNode } from 'react';
import { PageShell } from '../../components/PageShell';
import { PATTERN_APP, PatternFeature } from '../../features';
import type { Kind } from '../../types/pattern';
import { isKind } from '../../utils/format';
import { useStatsQuery } from '../hooks/useStatsQuery';
import { VIEWS } from '../utils/view';
import { SegmentedToggle } from './SegmentedToggle';
import { StatsContext, useStatsCtx } from './StatsContext';

/** 고르기 순서 · 이름 (목업 그대로) */
const KIND_OPTIONS: { value: Kind; label: string }[] = [
  { value: 'hdb', label: 'HDB' },
  { value: 'mdb', label: 'MDB' },
  { value: 'ihb', label: 'IHB' },
  { value: 'ldb', label: 'LDB' },
  { value: 'hsb', label: 'HSB' },
];

/** 통계 네 화면 공통 — 앱 권한 + 메뉴 + stats 기능 확인. 기능을 확인한 뒤에만 본문(통계 API)을 그린다 */
export function StatsShell({ title, guide, children }: { title: string; guide: GuideConfig; children: ReactNode }) {
  const { can, loaded } = useFeatures(PATTERN_APP);
  const query = useStatsQuery();
  return (
    <PageShell title={title} guide={guide}>
      {!loaded ? (
        <AppCenterMessage>권한 확인 중...</AppCenterMessage>
      ) : !can(PatternFeature.STATS) ? (
        <AppCenterMessage>통계를 볼 권한이 없습니다. 관리자에게 문의하세요.</AppCenterMessage>
      ) : (
        <StatsContext.Provider value={{ ...query, canCsv: can(PatternFeature.EXPORT_CSV) }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', paddingBottom: '24px' }}>{children}</div>
        </StatsContext.Provider>
      )}
    </PageShell>
  );
}

/** 위쪽 줄 — 보기 · 기간 문구 · (주간 기준) · 오른쪽 종류 고르기 (목업 .bar) */
export function StatsBar({ range, basis }: { range: string; basis?: string }) {
  const { theme } = useThemeStore();
  const c = theme.colors;
  const { view, setView, kind, setKind } = useStatsCtx();
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
      <span data-guide="stats-view" style={{ display: 'inline-flex' }}>
        <SegmentedToggle options={VIEWS} value={view} onChange={setView} ariaLabel="보기" />
      </span>
      <span style={{ fontWeight: 600, marginLeft: '6px', color: c.text, fontSize: theme.fontSize.lg }}>{range}</span>
      {basis && (
        <span style={{ fontSize: theme.fontSize.xs, color: c.textMuted, backgroundColor: c.surfaceMuted, borderRadius: theme.radius.sm, padding: '2px 6px', fontWeight: 600 }}>
          {basis}
        </span>
      )}
      <span style={{ flex: 1 }} />
      <select
        aria-label="종류"
        data-guide="stats-kind"
        value={kind ?? ''}
        onChange={(e) => setKind(isKind(e.target.value) ? e.target.value : null)}
        style={{
          fontFamily: theme.fontFamily,
          fontSize: theme.fontSize.base,
          border: `1px solid ${c.border}`,
          background: c.surface,
          color: c.text,
          padding: '6px 10px',
          borderRadius: '5px',
          minHeight: '32px',
        }}
      >
        <option value="">종류 전체</option>
        {KIND_OPTIONS.map((k) => (
          <option key={k.value} value={k.value}>
            {k.label}
          </option>
        ))}
      </select>
    </div>
  );
}
