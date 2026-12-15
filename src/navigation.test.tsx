import { describe, expect, it } from 'vitest';
import { navItems } from './navigation';

describe('navItems', () => {
  it('navigation shows stats group only with stats feature', () => {
    const without = navItems({ canStats: false, view: 'week', kind: null });
    expect(without.map((i) => i.label)).toEqual(['패턴 검색']);

    const withStats = navItems({ canStats: true, view: 'month', kind: 'hdb' });
    expect(withStats.map((i) => i.label)).toEqual(['패턴 검색', '통계']);
    const group = withStats[1];
    expect('children' in group && group.children.map((c) => [c.label, c.to])).toEqual([
      ['등록', '/stats/register?view=month&kind=hdb'],
      ['패밀리', '/stats/family?view=month&kind=hdb'],
      ['근거 샘플', '/stats/sample?view=month&kind=hdb'],
      ['배포 · 예외', '/stats/deploy?view=month&kind=hdb'],
    ]);
  });
});
