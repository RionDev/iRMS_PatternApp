// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { perms } from '../test/mocks';
import type { RegisterStats } from '../types/stats';

const days = ['2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13', '2026-12-14'];
const zero = { hdb: 0, mdb: 0, ihb: 0, ldb: 0, hsb: 0 };
const register: RegisterStats = {
  view: 'week',
  range: { from: days[0], to: days[6] },
  computed_at: '2026-12-15T05:40:00',
  as_of: '2026-12-15',
  kpi: { total: 235, period: 5, seen: null, daily_avg: 0.7 },
  // 12-11 · 12-12 는 등록 0 건
  daily: days.map((d, i) => ({ date: d, by_kind: i === 3 || i === 4 ? zero : { ...zero, hdb: 1 } })),
  seen_daily: days.map((d) => ({ date: d, count: null })),
  kinds: [
    { kind: 'hdb', total: 130, period: 5, seen: null },
    { kind: 'mdb', total: 45, period: 0, seen: null },
    { kind: 'ihb', total: 40, period: 0, seen: null },
    { kind: 'ldb', total: 20, period: 0, seen: null },
    { kind: 'hsb', total: 0, period: 0, seen: null },
  ],
};

vi.mock('../services/statsService', () => ({
  getRegister: vi.fn(() => Promise.resolve(register)),
}));

import { RegisterPage } from './RegisterPage';

function renderAt(url: string) {
  return render(
    <MemoryRouter initialEntries={[url]}>
      <RegisterPage />
    </MemoryRouter>,
  );
}

describe('RegisterPage', () => {
  beforeEach(() => {
    perms.keys = new Set(['view', 'stats', 'export_csv']);
  });

  it('RegisterPage renders 7 bars for week with zero days', async () => {
    renderAt('/stats/register?view=week');
    const charts = await screen.findAllByTestId('echart');
    expect(JSON.parse(charts[0].dataset.x ?? '[]')).toEqual(['12-08', '12-09', '12-10', '12-11', '12-12', '12-13', '12-14']);
    expect(screen.getByText('2026-12-08 ~ 12-14')).toBeInTheDocument();
    // 재관측 null 은 0 이 아니라 —
    expect(screen.getAllByText('—').length).toBeGreaterThan(0);
    expect(screen.getAllByRole('button', { name: 'CSV' }).length).toBe(3);
  });

  it('CSV button hidden without export_csv', async () => {
    perms.keys = new Set(['view', 'stats']);
    renderAt('/stats/register?view=week');
    await screen.findAllByTestId('echart');
    expect(screen.queryByRole('button', { name: 'CSV' })).toBeNull();
  });
});
