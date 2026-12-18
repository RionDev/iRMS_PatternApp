// @vitest-environment jsdom
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useAuthStore } from '@common/stores/authStore';
import { perms } from '../../stats/test/mocks';
import { diagFixture, diagOperation } from '../test/diagFixtures';

const svc = vi.hoisted(() => ({ lookupDiag: vi.fn(), startDiagExcept: vi.fn(), getDiagOp: vi.fn(), stopDiagExcept: vi.fn() }));
vi.mock('../services/toolsService', async (orig) => ({ ...(await orig<typeof import('../services/toolsService')>()), ...svc }));

import { DiagPage } from './DiagPage';

const renderPage = () => render(<MemoryRouter initialEntries={['/tools/diag']}><DiagPage /></MemoryRouter>);

async function find(text = 'Trojan/Agent.3402.H') {
  fireEvent.change(screen.getByLabelText('진단명 목록'), { target: { value: text } });
  fireEvent.click(screen.getByRole('button', { name: '찾기' }));
  await screen.findByText('garbage line');
}

describe('DiagPage', () => {
  beforeEach(() => {
    perms.keys = new Set(['view', 'except']);
    Object.values(svc).forEach((f) => f.mockReset());
    svc.lookupDiag.mockResolvedValue(diagFixture());
    useAuthStore.setState({ user: { sub: 1, id: 'dev-admin@irms', name: 'Dev Admin', role: 'ADMIN', team: null, status: 1, exp: 0 } as never, isAuthenticated: true });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('no except permission → no page, no API call', async () => {
    perms.keys = new Set(['view']);
    renderPage();
    expect(await screen.findByText('패턴 예외 권한이 없습니다')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '찾기' })).toBeNull();
    expect(svc.lookupDiag).not.toHaveBeenCalled();
  });

  it('find sends lines (blank kept) and host_all', async () => {
    renderPage();
    fireEvent.change(screen.getByLabelText('진단명 목록'), { target: { value: 'A/B.1.H\r\n\nC/D.M' } });
    fireEvent.click(screen.getByLabelText(/같은 샘플의 패턴 전부/));
    expect(svc.lookupDiag).not.toHaveBeenCalled(); // 결과가 없으면 체크만 바꾼다
    fireEvent.click(screen.getByRole('button', { name: '찾기' }));
    await screen.findByText('garbage line');
    expect(svc.lookupDiag).toHaveBeenCalledWith(['A/B.1.H', '', 'C/D.M'], true);
  });

  it('shows invalid lines, child rows, counts and kind labels', async () => {
    renderPage();
    await find();
    expect(screen.getByText('형식 오류', { selector: 'span' })).toBeInTheDocument();
    expect(screen.getByText('garbage line')).toBeInTheDocument();
    expect(screen.getByText('└ Trojan/Agent.200.M')).toBeInTheDocument();
    expect(screen.getByText('└ Trojan/Agent.100.I')).toBeInTheDocument();
    expect(screen.getByText(/예외할 것 3 · 예외됨 2 · 없음 1 · 형식 오류 1/)).toBeInTheDocument();
    expect(screen.getByText('1203381')).toBeInTheDocument();
  });

  it('only todo rows have a checkbox, all preselected, header tri-state', async () => {
    renderPage();
    await find();
    const boxes = screen.getAllByRole('checkbox').filter((b) => b.getAttribute('aria-label') !== '전체 선택' && !b.closest('label'));
    expect(boxes.map((b) => b.getAttribute('aria-label'))).toEqual(['Trojan/Agent.3402.H', 'Trojan/Agent.200.M', 'Trojan/Generic.88.M']);
    expect(screen.queryByRole('checkbox', { name: 'Backdoor/Mirai.I' })).toBeNull();
    expect(screen.queryByRole('checkbox', { name: 'garbage line' })).toBeNull();
    expect(screen.getByRole('button', { name: '예외… (3)' })).toBeEnabled();
    fireEvent.click(screen.getByRole('checkbox', { name: 'Trojan/Generic.88.M' }));
    expect(screen.getByRole('button', { name: '예외… (2)' })).toBeInTheDocument();
    expect((screen.getByRole('checkbox', { name: '전체 선택' }) as HTMLInputElement).indeterminate).toBe(true);
    fireEvent.click(screen.getByRole('checkbox', { name: '전체 선택' }));
    expect(screen.getByRole('button', { name: '예외… (3)' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('checkbox', { name: '전체 선택' }));
    expect(screen.getByRole('button', { name: '예외… (0)' })).toBeDisabled();
  });

  it('changing host_all after a lookup looks up again with the same lines', async () => {
    renderPage();
    await find('A/B.1.H');
    svc.lookupDiag.mockResolvedValue(diagFixture({ host_all: false }));
    fireEvent.click(screen.getByLabelText(/같은 샘플의 패턴 전부/));
    await waitFor(() => expect(svc.lookupDiag).toHaveBeenLastCalledWith(['A/B.1.H'], true));
    expect(svc.lookupDiag).toHaveBeenCalledTimes(2);
  });

  it('dialog: reason required; sends op_id + {kind,id} refs + reason only', async () => {
    svc.startDiagExcept.mockResolvedValue(diagFixture({ operation: diagOperation('running') }));
    renderPage();
    await find();
    fireEvent.click(screen.getByRole('button', { name: '예외… (3)' }));
    const dlg = await screen.findByRole('dialog');
    expect(within(dlg).getByLabelText('처리자')).toHaveValue('Dev Admin (로그인 사용자)');
    const start = within(dlg).getByRole('button', { name: '시작' });
    expect(start).toBeDisabled();
    fireEvent.change(within(dlg).getByLabelText('예외 사유 *'), { target: { value: '  오탐  ' } });
    fireEvent.click(start);
    await waitFor(() => expect(svc.startDiagExcept).toHaveBeenCalled());
    const [opId, refs, reason] = svc.startDiagExcept.mock.calls[0];
    expect(opId).toBe('op1');
    expect(refs).toEqual([{ kind: 'hdb', id: 1203381 }, { kind: 'mdb', id: 402219 }, { kind: 'mdb', id: 399120 }]);
    expect(reason.trim()).toBe('오탐');
    expect(JSON.stringify(refs)).not.toContain('Trojan');
  });

  it('progress: polls while running, shows steps + totals, stops polling when done and marks rows excepted', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    svc.startDiagExcept.mockResolvedValue(diagFixture({ operation: diagOperation('running') }));
    const done = diagFixture({
      operation: diagOperation('done', { rows: diagOperation('done').rows.map((r) => ({ ...r, step: { state: 'ok', detail: '예외 완료' } })) }),
    });
    done.rows[0].state = 'excepted';
    done.rows[0].children![0].state = 'excepted';
    done.rows[1].state = 'excepted';
    svc.getDiagOp.mockResolvedValueOnce(diagFixture({ operation: diagOperation('running') })).mockResolvedValue(done);
    renderPage();
    await find();
    fireEvent.click(screen.getByRole('button', { name: '예외… (3)' }));
    const dlg = await screen.findByRole('dialog');
    fireEvent.change(within(dlg).getByLabelText('예외 사유 *'), { target: { value: '오탐' } });
    fireEvent.click(within(dlg).getByRole('button', { name: '시작' }));
    expect(await within(dlg).findByText(/예외 중/)).toBeInTheDocument();
    expect(within(dlg).getByText(/고른 시그니처 3 · 예외 완료 1 · 예외됨 0/)).toBeInTheDocument();
    expect(within(dlg).getByText('●')).toBeTruthy();
    await act(() => vi.advanceTimersByTimeAsync(1000));
    expect(svc.getDiagOp).toHaveBeenCalledWith('op1');
    await act(() => vi.advanceTimersByTimeAsync(1000));
    await within(dlg).findByText(/끝났습니다/);
    expect(within(dlg).getByText(/예외 완료 3/)).toBeInTheDocument();
    const calls = svc.getDiagOp.mock.calls.length;
    await act(() => vi.advanceTimersByTimeAsync(3000));
    expect(svc.getDiagOp.mock.calls.length).toBe(calls); // 끝나면 멈춘다
    // 반영한 줄은 표에서 예외됨이 되고 고르기에서 빠진다
    const closes = within(dlg).getAllByRole('button', { name: '닫기' }); // 위 ✕ 와 아래 줄 닫기 — 아래 것
    fireEvent.click(closes[closes.length - 1]);
    expect(screen.queryByRole('checkbox', { name: 'Trojan/Generic.88.M' })).toBeNull();
    expect(screen.getByRole('button', { name: '예외… (0)' })).toBeDisabled();
  });

  it('stopped → 이어서 시작 resends the op rows and reason', async () => {
    svc.lookupDiag.mockResolvedValue(diagFixture({ operation: diagOperation('stopped') }));
    svc.startDiagExcept.mockResolvedValue(diagFixture({ operation: diagOperation('running') }));
    renderPage();
    await find();
    fireEvent.click(screen.getByRole('button', { name: /^예외…/ }));
    const dlg = await screen.findByRole('dialog');
    expect(within(dlg).getByText(/멈췄습니다/)).toBeInTheDocument();
    expect(within(dlg).getByLabelText('예외 사유 *')).toHaveValue('오탐');
    fireEvent.click(within(dlg).getByRole('button', { name: '이어서 시작' }));
    await waitFor(() => expect(svc.startDiagExcept).toHaveBeenCalledWith('op1', [{ kind: 'hdb', id: 1203381 }, { kind: 'mdb', id: 402219 }, { kind: 'mdb', id: 399120 }], '오탐'));
  });

  it('stop button calls stop with the op id', async () => {
    svc.lookupDiag.mockResolvedValue(diagFixture({ operation: diagOperation('running') }));
    svc.stopDiagExcept.mockResolvedValue(diagFixture({ operation: diagOperation('running', { stopping: true }) }));
    svc.getDiagOp.mockResolvedValue(diagFixture({ operation: diagOperation('running') }));
    renderPage();
    await find();
    fireEvent.click(screen.getByRole('button', { name: /^예외…/ }));
    const dlg = await screen.findByRole('dialog');
    fireEvent.click(within(dlg).getByRole('button', { name: '중지' }));
    await waitFor(() => expect(svc.stopDiagExcept).toHaveBeenCalledWith('op1'));
    expect(await within(dlg).findByText(/멈추는 중/)).toBeInTheDocument();
  });

  it('lookup error is shown', async () => {
    svc.lookupDiag.mockRejectedValue(new Error('boom'));
    renderPage();
    fireEvent.change(screen.getByLabelText('진단명 목록'), { target: { value: 'x' } });
    fireEvent.click(screen.getByRole('button', { name: '찾기' }));
    expect(await screen.findByRole('alert')).toBeInTheDocument();
  });
});
