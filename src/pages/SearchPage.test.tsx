// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { perms } from '../stats/test/mocks';

const svc = vi.hoisted(() => ({
  listSignatures: vi.fn(),
  getSummary: vi.fn(),
  exportSignaturesCsv: vi.fn(),
  getSignature: vi.fn(),
  getExceptKey: vi.fn(),
}));
vi.mock('../services/patternService', () => svc);
const saver = vi.hoisted(() => ({ saveBlob: vi.fn() }));
vi.mock('../utils/saveBlob', () => saver);

import { SearchPage } from './SearchPage';

const page = (total: number) => ({ items: [], next_cursor: null, has_more: false, total, snapshot_idx: 1 });

function renderPage(url = '/?kind=mdb&q=PerfAgent&section=code') {
  return render(
    <MemoryRouter initialEntries={[url]}>
      <SearchPage />
    </MemoryRouter>,
  );
}

describe('SearchPage CSV export', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    perms.keys = new Set(['view', 'stats', 'export_csv']);
    svc.getSummary.mockResolvedValue({ kinds: [] });
    svc.listSignatures.mockResolvedValue(page(120));
    svc.exportSignaturesCsv.mockResolvedValue({ blob: new Blob(['x']), filename: 'pattern-mdb-20261215-1030.csv' });
  });

  it('export button hidden without feature', async () => {
    perms.keys = new Set(['view']);
    renderPage();
    await waitFor(() => expect(svc.listSignatures).toHaveBeenCalled());
    expect(screen.queryByRole('button', { name: 'CSV 내보내기' })).toBeNull();
  });

  it('export calls export.csv with current filters', async () => {
    renderPage();
    const btn = await screen.findByRole('button', { name: 'CSV 내보내기' });
    fireEvent.click(btn);
    await waitFor(() => expect(saver.saveBlob).toHaveBeenCalled());
    expect(svc.exportSignaturesCsv).toHaveBeenCalledWith('mdb', { q: 'PerfAgent', section: 'code' });
    expect(saver.saveBlob.mock.calls[0][1]).toBe('pattern-mdb-20261215-1030.csv');
  });

  it('disables the button and shows progress while downloading', async () => {
    let done: (v: unknown) => void = () => undefined;
    svc.exportSignaturesCsv.mockReturnValue(new Promise((r) => (done = r)));
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'CSV 내보내기' }));
    const busy = await screen.findByRole('button', { name: '내려받는 중…' });
    expect(busy).toBeDisabled();
    done({ blob: new Blob(['x']), filename: 'a.csv' });
    await screen.findByRole('button', { name: 'CSV 내보내기' });
  });

  it('shows the error detail when export fails', async () => {
    svc.exportSignaturesCsv.mockRejectedValue(new Error('boom'));
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'CSV 내보내기' }));
    expect(await screen.findByRole('alert')).toBeInTheDocument();
  });

  it('shows cap notice when total > 100000', async () => {
    svc.listSignatures.mockResolvedValue(page(100001));
    renderPage();
    expect(await screen.findByText('최대 100,000줄')).toBeInTheDocument();
  });

  it('hides cap notice when total <= 100000', async () => {
    renderPage();
    await screen.findByRole('button', { name: 'CSV 내보내기' });
    expect(screen.queryByText('최대 100,000줄')).toBeNull();
  });
});

describe('SearchPage except keys (IHB hash search)', () => {
  const base = {
    kind: 'ihb', category: null, family: null, poly: null, size: null, section_type: null, cluster_id: null, member_count: null,
    subsig_count: null, expire_date: null, detect_ratio: null,
  };
  const merged = {
    ...base, id: 90000710, diagname: 'UiTestTrojan/UiTestReg.0.I', category: 'UiTestTrojan', family: 'UiTestReg', poly: 0,
    hash: 'f2d51a2671d997a4', count: 93, register_date: '2026-12-15T09:00:00', latest_date: '2026-12-14T09:00:00',
    seen_count: 5, score: 20, is_except: true, deployed: false, source: 'both',
    except_key: { id: 80000002, register_date: '2026-12-16T10:26:51', seen_count: 1, sample_id: 23, sample_pool: 'exception' },
  };
  const excOnly = {
    ...base, id: null, diagname: null, hash: 'f2d51a2671d997a4', count: 86, register_date: null, latest_date: null,
    seen_count: null, score: null, is_except: null, deployed: null, source: 'exception',
    except_key: { id: 80000001, register_date: '2026-12-15T17:39:13', seen_count: 3, sample_id: null, sample_pool: null },
  };
  const detail = { ...merged, sample: null, representative_sample: null, subsigs: [], exceptions: [] };

  beforeEach(() => {
    vi.clearAllMocks();
    perms.keys = new Set(['view']);
    svc.getSummary.mockResolvedValue({ kinds: [] });
    svc.listSignatures.mockResolvedValue({ items: [merged, excOnly], next_cursor: null, has_more: false, total: 2, snapshot_idx: 1 });
    svc.getSignature.mockResolvedValue(detail);
    svc.getExceptKey.mockResolvedValue({
      id: 80000002, kind: 'ihb', hash: 'f2d51a2671d997a4', count: 93, size: null, section_type: null,
      register_date: '2026-12-16T10:26:51', seen_count: 1, sample_id: 23, sample_pool: 'exception',
      sample: { id: 23, md5: '15662fb6cf1e64fea70216bca2d5bbb9', sha256: null, file_size: 91680 },
    });
  });

  it('shows 구분 column, merged values and dashes for exception-only rows', async () => {
    renderPage('/?kind=ihb&q=f2d51a2671d997a4');
    expect(await screen.findByText('UiTestTrojan/UiTestReg.0.I')).toBeInTheDocument();
    expect(screen.getByText('구분')).toBeInTheDocument();
    expect(screen.getAllByText('예외 키')).toHaveLength(2);
    // 합친 줄: 등록일 · 관측 수는 예외 키 값, 마지막 관측은 패턴 값
    const rows = screen.getAllByRole('row');
    expect(rows[1]).toHaveTextContent('2026-12-16');
    expect(rows[1]).toHaveTextContent('2026-12-14');
    expect(rows[1]).not.toHaveTextContent('2026-12-15');
    // 예외 키만: 패턴 칸은 -
    expect(rows[2]).toHaveTextContent('2026-12-15');
    expect(rows[2].textContent).toContain('-');
  });

  it('ihb default list and diagnosis search have no 구분 column', async () => {
    svc.listSignatures.mockResolvedValue({ items: [{ ...merged, source: undefined, except_key: undefined }], next_cursor: null, has_more: false, total: 1, snapshot_idx: 1 });
    for (const url of ['/?kind=ihb', '/?kind=ihb&q=UiTestTrojan/UiTestReg']) {
      const { unmount } = renderPage(url);
      expect(await screen.findByText('UiTestTrojan/UiTestReg.0.I')).toBeInTheDocument();
      expect(screen.queryByText('구분')).toBeNull();
      // 등록일 · 관측 수는 패턴 값
      expect(screen.getAllByRole('row')[1]).toHaveTextContent('2026-12-15');
      unmount();
    }
  });

  it('exception-pool key without sample id says no evidence sample', async () => {
    svc.getExceptKey.mockResolvedValue({
      id: 80000001, kind: 'ihb', hash: 'f2d51a2671d997a4', count: 86, size: null, section_type: null,
      register_date: '2026-12-15T17:39:13', seen_count: 3, sample_id: null, sample_pool: 'exception', sample: null,
    });
    renderPage('/?kind=ihb&q=f2d51a2671d997a4');
    await screen.findByText('UiTestTrojan/UiTestReg.0.I');
    fireEvent.click(screen.getAllByRole('row')[2]);
    expect(await screen.findByText('근거 샘플이 없습니다')).toBeInTheDocument();
    expect(screen.queryByText(/id null/)).toBeNull();
  });

  it('hdb tab has no 구분 column', async () => {
    svc.listSignatures.mockResolvedValue(page(0));
    renderPage('/?kind=hdb');
    await waitFor(() => expect(svc.listSignatures).toHaveBeenCalled());
    expect(screen.queryByText('구분')).toBeNull();
  });

  it('merged row opens except key part above the pattern detail', async () => {
    renderPage('/?kind=ihb&q=f2d51a2671d997a4');
    fireEvent.click(await screen.findByText('UiTestTrojan/UiTestReg.0.I'));
    expect(await screen.findByText('예외 키 표 정보')).toBeInTheDocument();
    expect(svc.getExceptKey).toHaveBeenCalledWith('ihb', 80000002);
    expect(svc.getSignature).toHaveBeenCalledWith('ihb', 90000710);
    expect(await screen.findByText('15662fb6cf1e64fea70216bca2d5bbb9')).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: '진단명 복사' })).toBeInTheDocument();
  });

  it('exception-only row opens only the except key part', async () => {
    svc.getExceptKey.mockResolvedValue({
      id: 80000001, kind: 'ihb', hash: 'f2d51a2671d997a4', count: 86, size: null, section_type: null,
      register_date: '2026-12-15T17:39:13', seen_count: 3, sample_id: null, sample_pool: null, sample: null,
    });
    renderPage('/?kind=ihb&q=f2d51a2671d997a4');
    await screen.findByText('UiTestTrojan/UiTestReg.0.I');
    fireEvent.click(screen.getAllByRole('row')[2]);
    expect(await screen.findByText('근거 샘플이 없습니다')).toBeInTheDocument();
    expect(svc.getExceptKey).toHaveBeenCalledWith('ihb', 80000001);
    expect(svc.getSignature).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: '진단명 복사' })).toBeNull();
  });
});
