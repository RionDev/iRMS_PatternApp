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
const nav = vi.hoisted(() => ({ goTo: vi.fn() }));
vi.mock('../utils/goTo', () => nav);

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
    // 예외 키 근거 샘플(예외 샘플)은 샘플 앱 검색 대상이 아니다
    expect(screen.queryByRole('button', { name: '샘플 앱에서 보기' })).toBeNull();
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

describe('SearchPage 전체 tab', () => {
  const row = (kind: string, id: number, extra: Record<string, unknown>) => ({
    id, kind, diagname: `C/F.${id}.${kind[0].toUpperCase()}`, category: 'C', family: 'F', poly: id, hash: null, size: null, count: null,
    section_type: null, cluster_id: null, member_count: null, subsig_count: null, register_date: '2026-12-15T09:00:00',
    latest_date: '2026-12-15T09:00:00', expire_date: null, seen_count: null, score: 5, detect_ratio: null, is_except: false,
    deployed: null, ...extra,
  });
  const items = [
    row('hdb', 1, { hash: '6cee77848b962e124858e3c4a2d1c4e8', size: 91680, seen_count: 1, deployed: false }),
    row('hsb', 2, { hash: '47872cc77f8e18cf642f868f23340a468e537e64521d9a3a416c8b84384d064b', size: 91648 }),
    row('ihb', 3, { hash: 'f2d51a2671d997a4', count: 93, seen_count: 1, deployed: true }),
    row('mdb', 4, { hash: '097bb15997f2890c', size: 1736258, section_type: 'code', seen_count: 39, deployed: true }),
    row('ldb', 5, { cluster_id: 50003300, subsig_count: 3 }),
  ];

  beforeEach(() => {
    vi.clearAllMocks();
    perms.keys = new Set(['view', 'export_csv']);
    svc.getSummary.mockResolvedValue({ kinds: [{ kind: 'hdb', total: 2000134 }, { kind: 'hsb', total: 1 }, { kind: 'ihb', total: 110041 }, { kind: 'mdb', total: 380045 }, { kind: 'ldb', total: 3320 }] });
    svc.listSignatures.mockResolvedValue({ items, next_cursor: null, has_more: false, total: 5, snapshot_idx: 1 });
    svc.exportSignaturesCsv.mockResolvedValue({ blob: new Blob(['x']), filename: 'pattern-all-20261216-1030.csv' });
  });

  it('opens on 전체 when the address has no kind, with the sum of kinds', async () => {
    renderPage('/');
    await waitFor(() => expect(svc.listSignatures).toHaveBeenCalled());
    expect(svc.listSignatures.mock.calls[0][0]).toBe('all');
    const tab = screen.getByRole('tab', { name: /전체/ });
    expect(tab).toHaveAttribute('aria-selected', 'true');
    expect(await screen.findByText('2,493,541')).toBeInTheDocument();
    expect(screen.getAllByRole('tab')[0]).toBe(tab);
    expect(screen.getByText('다섯 종류를 등록일 순으로 함께')).toBeInTheDocument();
  });

  it('shows kind · pattern value · detail columns with dashes for missing values', async () => {
    renderPage('/');
    await screen.findByText('C/F.1.H');
    const heads = screen.getAllByRole('columnheader').map((h) => h.textContent);
    expect(heads).toEqual(['종류', '진단명', '패턴 값', '세부', '등록일', '마지막 관측', '관측 수', '점수', '예외', '배포']);
    const rows = screen.getAllByRole('row');
    expect(rows[1]).toHaveTextContent('HDB');
    expect(rows[1]).toHaveTextContent('91,680 B');
    expect(rows[3]).toHaveTextContent('함수 93개');
    expect(rows[4]).toHaveTextContent('1,736,258 B · code');
    expect(rows[5]).toHaveTextContent('클러스터 50003300');
    expect(rows[5]).toHaveTextContent('서브시그 3개');
    // HSB: 관측 수 · 배포 '-'
    const hsbCells = rows[2].querySelectorAll('td');
    expect(hsbCells[6].textContent).toBe('-');
    expect(hsbCells[9].textContent).toBe('-');
    expect(screen.queryByText('구분')).toBeNull();
  });

  it('keeps 배포 filter, hides 영역, and notes dropped HSB · LDB', async () => {
    renderPage('/?deployed=1');
    await screen.findByText('C/F.1.H');
    expect(screen.getByRole('combobox', { name: '배포' })).toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: '영역' })).toBeNull();
    expect(screen.getByText('배포 정보는 HDB · IHB · MDB 에만 있어 HSB · LDB 는 빠졌습니다.')).toBeInTheDocument();
    expect(svc.listSignatures.mock.calls[0]).toEqual(expect.arrayContaining(['all', { deployed: '1' }]));
  });

  it('16-char hash search shows 구분 and the hash routing note', async () => {
    svc.listSignatures.mockResolvedValue({
      items: [{ ...items[2], source: 'both', except_key: { id: 80000002, register_date: '2026-12-16T10:26:51', seen_count: 1, sample_id: 23, sample_pool: 'exception' } }],
      next_cursor: null, has_more: false, total: 1, snapshot_idx: 1,
    });
    renderPage('/?q=f2d51a2671d997a4');
    await screen.findByText('C/F.3.I');
    expect(screen.getByText('구분')).toBeInTheDocument();
    expect(screen.getByText('16자 해시 → IHB · MDB 패턴과 예외 키를 함께 찾았습니다. (32자 = HDB, 64자 = HSB)')).toBeInTheDocument();
    expect(screen.getAllByRole('row')[1]).toHaveTextContent('2026-12-16');
  });

  it('switching tabs writes kind, 전체 drops it; CSV exports all', async () => {
    renderPage('/?q=PerfAgent&section=code');
    await screen.findByText('C/F.1.H');
    fireEvent.click(screen.getByRole('button', { name: 'CSV 내보내기' }));
    await waitFor(() => expect(svc.exportSignaturesCsv).toHaveBeenCalledWith('all', { q: 'PerfAgent' }));
    fireEvent.click(screen.getByRole('tab', { name: /HDB/ }));
    await waitFor(() => expect(svc.listSignatures.mock.lastCall?.[0]).toBe('hdb'));
    expect(screen.getByRole('tab', { name: /HDB/ })).toHaveAttribute('aria-selected', 'true');
    fireEvent.click(screen.getByRole('tab', { name: /전체/ }));
    await waitFor(() => expect(svc.listSignatures.mock.lastCall?.[0]).toBe('all'));
  });

  it('per-kind tab keeps its own columns', async () => {
    svc.listSignatures.mockResolvedValue({ items: [items[0]], next_cursor: null, has_more: false, total: 1, snapshot_idx: 1 });
    renderPage('/?kind=hdb');
    await screen.findByText('C/F.1.H');
    expect(svc.listSignatures.mock.calls[0][0]).toBe('hdb');
    expect(screen.getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['진단명', 'MD5', '크기', '등록일', '마지막 관측', '관측 수', '점수', '예외', '배포']);
  });

  it('opens the row kind detail from 전체', async () => {
    svc.getSignature.mockResolvedValue({ ...items[3], sample: null, representative_sample: null, subsigs: [], exceptions: [] });
    renderPage('/');
    fireEvent.click(await screen.findByText('C/F.4.M'));
    await waitFor(() => expect(svc.getSignature).toHaveBeenCalledWith('mdb', 4));
  });

  it('샘플 앱에서 보기 moves this tab to the sample app with the evidence sample', async () => {
    perms.keys = new Set(['view', 'search']);
    const sample = { id: 7, md5: 'd4e35a0dfcad3fc54a11d885df349f9a', sha256: null, file_size: 28399 };
    svc.getSignature.mockResolvedValue({ ...items[3], sample, representative_sample: null, subsigs: [], exceptions: [] });
    renderPage('/');
    fireEvent.click(await screen.findByText('C/F.4.M'));
    fireEvent.click(await screen.findByRole('button', { name: '샘플 앱에서 보기' }));
    expect(nav.goTo).toHaveBeenCalledWith('/sample/?hash=d4e35a0dfcad3fc54a11d885df349f9a');
  });

  it('샘플 앱에서 보기 hidden without sample search permission', async () => {
    const sample = { id: 7, md5: 'd4e35a0dfcad3fc54a11d885df349f9a', sha256: null, file_size: 28399 };
    svc.getSignature.mockResolvedValue({ ...items[3], sample, representative_sample: null, subsigs: [], exceptions: [] });
    renderPage('/');
    fireEvent.click(await screen.findByText('C/F.4.M'));
    await screen.findByRole('button', { name: '샘플 MD5 복사' });
    expect(screen.queryByRole('button', { name: '샘플 앱에서 보기' })).toBeNull();
  });
});

describe('SearchPage 근거 샘플 (sample=)', () => {
  const MD5 = 'd4e35a0dfcad3fc54a11d885df349f9a';
  const mdbRow = {
    id: 80000001, kind: 'mdb', diagname: 'UiTestTrojan/UiTestAgent.200.M', category: 'UiTestTrojan', family: 'UiTestAgent', poly: 200,
    hash: 'b0f5f0b99b52c2c9', size: 4623, count: null, section_type: 'code', cluster_id: null, member_count: null, subsig_count: null,
    register_date: '2026-12-10T17:08:10', latest_date: '2026-12-13T17:08:10', expire_date: null, seen_count: 4, score: 27,
    detect_ratio: 27, is_except: false, deployed: true,
  };
  const keyOnly = {
    ...mdbRow, id: null, diagname: null, category: null, family: null, poly: null, hash: '0c0ffee0badc0de1', size: 8192,
    register_date: null, latest_date: null, seen_count: null, score: null, is_except: null, deployed: null, source: 'exception',
    except_key: { id: 90000526, register_date: '2026-12-17T11:35:35', seen_count: 1, sample_id: 2, sample_pool: 'white' },
  };

  beforeEach(() => {
    vi.clearAllMocks();
    perms.keys = new Set(['view', 'export_csv']);
    svc.getSummary.mockResolvedValue({ kinds: [{ kind: 'hdb', total: 3 }, { kind: 'hsb', total: 0 }, { kind: 'ihb', total: 2 }, { kind: 'mdb', total: 2 }, { kind: 'ldb', total: 1 }] });
    svc.listSignatures.mockResolvedValue({ items: [{ ...mdbRow, source: 'pattern', except_key: null }, keyOnly], next_cursor: null, has_more: false, total: 2, snapshot_idx: 1 });
    svc.exportSignaturesCsv.mockResolvedValue({ blob: new Blob(['x']), filename: 'pattern-mdb.csv' });
  });

  it('reads sample from the address: list, tab numbers and the field use it', async () => {
    renderPage(`/?kind=mdb&sample=${MD5}`);
    await screen.findByText('UiTestTrojan/UiTestAgent.200.M');
    expect(svc.listSignatures.mock.calls[0].slice(0, 2)).toEqual(['mdb', { sample: MD5 }]);
    expect(svc.getSummary).toHaveBeenCalledWith(MD5);
    expect(screen.getByRole('textbox', { name: '근거 샘플 MD5' })).toHaveValue(MD5);
    // 탭 숫자도 근거 샘플 기준 — 전체 = 합 8
    expect(screen.getByRole('tab', { name: /전체/ })).toHaveTextContent('8');
    // 예외 · 화이트 근거 샘플이면 BE 가 source 를 준다 → 구분 칸
    expect(screen.getByText('구분')).toBeInTheDocument();
    expect(screen.getAllByRole('row')[2]).toHaveTextContent('예외 키');
  });

  it('keeps sample when switching tabs (also to 전체)', async () => {
    renderPage(`/?kind=mdb&sample=${MD5}`);
    await screen.findByText('UiTestTrojan/UiTestAgent.200.M');
    fireEvent.click(screen.getByRole('tab', { name: /HDB/ }));
    await waitFor(() => expect(svc.listSignatures.mock.lastCall?.slice(0, 2)).toEqual(['hdb', { sample: MD5 }]));
    fireEvent.click(screen.getByRole('tab', { name: /전체/ }));
    await waitFor(() => expect(svc.listSignatures.mock.lastCall?.slice(0, 2)).toEqual(['all', { sample: MD5 }]));
  });

  it('× clears the sample and the tab numbers go back to all patterns', async () => {
    renderPage(`/?kind=mdb&q=UiTest&sample=${MD5}`);
    await screen.findByText('UiTestTrojan/UiTestAgent.200.M');
    fireEvent.click(screen.getByRole('button', { name: '근거 샘플 지우기' }));
    await waitFor(() => expect(svc.listSignatures.mock.lastCall?.slice(0, 2)).toEqual(['mdb', { q: 'UiTest' }]));
    await waitFor(() => expect(svc.getSummary).toHaveBeenLastCalledWith(undefined));
    expect(screen.getByRole('textbox', { name: '근거 샘플 MD5' })).toHaveValue('');
  });

  it('typed MD5 searches (lowercased), a bad value is refused without a request', async () => {
    renderPage('/?kind=hdb');
    await waitFor(() => expect(svc.listSignatures).toHaveBeenCalled());
    const input = screen.getByRole('textbox', { name: '근거 샘플 MD5' });
    fireEvent.change(input, { target: { value: 'xyz' } });
    const calls = svc.listSignatures.mock.calls.length;
    fireEvent.click(screen.getByRole('button', { name: '검색' }));
    expect(await screen.findByText('MD5 32자리')).toBeInTheDocument();
    expect(svc.listSignatures.mock.calls.length).toBe(calls);
    fireEvent.change(input, { target: { value: MD5.toUpperCase() } });
    fireEvent.click(screen.getByRole('button', { name: '검색' }));
    await waitFor(() => expect(svc.listSignatures.mock.lastCall?.slice(0, 2)).toEqual(['hdb', { sample: MD5 }]));
  });

  it('CSV export carries the sample', async () => {
    renderPage(`/?sample=${MD5}`);
    fireEvent.click(await screen.findByRole('button', { name: 'CSV 내보내기' }));
    await waitFor(() => expect(svc.exportSignaturesCsv).toHaveBeenCalledWith('all', { sample: MD5 }));
  });

  it('HSB with a sample and 0 rows is an empty result, not "no HSB patterns"', async () => {
    svc.listSignatures.mockResolvedValue(page(0));
    renderPage(`/?kind=hsb&sample=${MD5}`);
    await waitFor(() => expect(svc.listSignatures).toHaveBeenCalled());
    expect(screen.queryByText('등록된 HSB 패턴이 없습니다')).toBeNull();
  });
});
