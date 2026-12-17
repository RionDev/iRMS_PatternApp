import { describe, expect, it } from 'vitest';
import { navItems } from './navigation';

const none = { canStats: false, canExcept: false, canRegister: false, view: 'week' as const, kind: null };

describe('navItems', () => {
  it('패턴 검색 group: Photon 패턴(/) · Tachyon 패턴(/tachyon)', () => {
    const g = navItems(none)[0];
    expect(g.label).toBe('패턴 검색');
    expect('children' in g && g.children.map((c) => [c.label, c.to])).toEqual([
      ['Photon 패턴', '/'],
      ['Tachyon 패턴', '/tachyon'],
    ]);
  });

  it('navigation shows stats group only with stats feature', () => {
    const without = navItems(none);
    expect(without.map((i) => i.label)).toEqual(['패턴 검색']);

    const withStats = navItems({ ...none, canStats: true, view: 'month', kind: 'hdb' });
    expect(withStats.map((i) => i.label)).toEqual(['패턴 검색', '통계']);
    const group = withStats[1];
    expect('children' in group && group.children.map((c) => [c.label, c.to])).toEqual([
      ['등록', '/stats/register?view=month&kind=hdb'],
      ['패밀리', '/stats/family?view=month&kind=hdb'],
      ['근거 샘플', '/stats/sample?view=month&kind=hdb'],
      ['배포 · 예외', '/stats/deploy?view=month&kind=hdb'],
    ]);
  });

  it('예외 · 등록 group with except or register, between search and stats', () => {
    const all = navItems({ ...none, canStats: true, canExcept: true, canRegister: true });
    expect(all.map((i) => i.label)).toEqual(['패턴 검색', '예외 · 등록', '통계']);
    const g = all[1];
    expect('children' in g && g.children.map((c) => [c.label, c.to])).toEqual([
      ['키 추출', '/tools/extract'],
      ['진단명 예외', '/tools/diag'],
    ]);

    // 등록만 — 키 추출은 보이고 진단명 예외(예외 기능)는 숨김
    const reg = navItems({ ...none, canRegister: true })[1];
    expect('children' in reg && reg.children.map((c) => c.label)).toEqual(['키 추출']);
    const ex = navItems({ ...none, canExcept: true })[1];
    expect('children' in ex && ex.children.map((c) => c.label)).toEqual(['키 추출', '진단명 예외']);
  });
});
