// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import '../test/mocks';
import type { CategoryStats, FamilyNewStats, FamilyRisingStats, FamilyStats } from '../types/stats';

const range = { from: '2026-12-08', to: '2026-12-14' };
const family: FamilyStats = {
  view: 'week',
  range,
  computed_at: null,
  kpi: { families: 6, new_families: 2, categories: 4, top10_share: 0.5 },
  items: [{ family_id: 1, name: 'WeeklyTop', category: 'Trojan', period: 9, prev_period: 3, growth_pct: 200, total: 50, except: 1 }],
  others: { count: 0, period: 0, total: 0, except: 0 },
};
const rising: FamilyRisingStats = {
  view: 'rising',
  range,
  computed_at: null,
  prev_range: { from: '2026-12-01', to: '2026-12-07' },
  items: [{ family_id: 2, name: 'SurgeFam', category: 'Ransom', period: 30, prev_period: 0, growth_pct: null, total: 31, except: 0 }],
};
const category: CategoryStats = { view: 'week', range, computed_at: null, items: [{ id: 1, name: 'Trojan', count: 9 }], others: 0 };
const fresh: FamilyNewStats = { view: 'week', range, computed_at: null, count: 0, items: [] };

const svc = vi.hoisted(() => ({
  getFamily: vi.fn(),
  getFamilyRising: vi.fn(),
  getCategory: vi.fn(),
  getFamilyNew: vi.fn(),
}));
vi.mock('../services/statsService', () => svc);

import { FamilyPage } from './FamilyPage';

describe('FamilyPage', () => {
  it('FamilyPage switches to rising list when view=rising', async () => {
    svc.getFamily.mockResolvedValue(family);
    svc.getFamilyRising.mockResolvedValue(rising);
    svc.getCategory.mockResolvedValue(category);
    svc.getFamilyNew.mockResolvedValue(fresh);
    render(
      <MemoryRouter initialEntries={['/stats/family?view=rising']}>
        <FamilyPage />
      </MemoryRouter>,
    );
    expect(await screen.findByText('SurgeFam')).toBeInTheDocument();
    expect(screen.queryByText('WeeklyTop')).toBeNull();
    expect(svc.getFamilyRising).toHaveBeenCalledWith(null, 20);
    // KPI 는 급상승이 없어 주간 값
    expect(svc.getFamily).toHaveBeenCalledWith('week', null, 20);
    expect(screen.getByText('전주 12-01~12-07 · 이번 주 12-08~12-14')).toBeInTheDocument();
  });
});
