/* 페이지 테스트 공통 — 권한 · 틀 · 차트를 가볍게 바꾼다 */
import { vi } from 'vitest';

export const perms = { keys: new Set<string>(['view', 'stats', 'export_csv']) };

vi.mock('@common/hooks/useFeatures', () => ({
  useFeatures: () => ({ can: (k: string) => perms.keys.has(k), loaded: true, features: [...perms.keys] }),
}));

vi.mock('../../components/PageShell', () => ({
  PageShell: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

vi.mock('../components/EChart', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../components/EChart')>();
  return {
    ...actual,
    // 차트 대신 x 축 칸 수 · 시리즈 이름을 남긴다
    EChart: ({ option }: { option: { xAxis?: { data?: string[] }; series?: { name?: string }[] } }) => (
      <div data-testid="echart" data-x={JSON.stringify(option.xAxis?.data ?? [])} data-series={JSON.stringify((option.series ?? []).map((s) => s.name))} />
    ),
  };
});
