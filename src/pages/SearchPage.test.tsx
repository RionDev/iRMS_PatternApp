// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { perms } from '../stats/test/mocks';

const svc = vi.hoisted(() => ({
  listSignatures: vi.fn(),
  getSummary: vi.fn(),
  exportSignaturesCsv: vi.fn(),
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
