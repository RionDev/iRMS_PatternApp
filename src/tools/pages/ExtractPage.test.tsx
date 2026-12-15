// @vitest-environment jsdom
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useAuthStore } from '@common/stores/authStore';
import { perms } from '../../stats/test/mocks';
import { exceptOp, jobFixture, registerOp, registerOptions, registerPreview } from '../test/fixtures';
import type { JobDetail } from '../types';

const svc = vi.hoisted(() => ({
  getJob: vi.fn(),
  listJobs: vi.fn(),
  createJob: vi.fn(),
  deleteJob: vi.fn(),
  lookupKeys: vi.fn(),
  startExcept: vi.fn(),
  stopOperation: vi.fn(),
  getRegisterOptions: vi.fn(),
  previewRegister: vi.fn(),
  startRegister: vi.fn(),
}));
vi.mock('../services/toolsService', async (orig) => ({ ...(await orig<typeof import('../services/toolsService')>()), ...svc }));

import { ExtractPage } from './ExtractPage';

function renderAt(url = '/tools/extract?job=j1') {
  return render(
    <MemoryRouter initialEntries={[url]}>
      <ExtractPage />
    </MemoryRouter>,
  );
}

const pick = (name: string) => fireEvent.click(screen.getByRole('checkbox', { name }));

describe('ExtractPage', () => {
  beforeEach(() => {
    perms.keys = new Set(['view', 'except', 'register']);
    Object.values(svc).forEach((f) => f.mockReset());
    svc.getJob.mockResolvedValue(jobFixture());
    svc.listJobs.mockResolvedValue([{ job_id: 'j1', created_at: '2026-12-15T08:00:00Z', root: false, progress: { done: 2, total: 2 }, file_count: 2 }]);
    svc.lookupKeys.mockResolvedValue([]);
    svc.startExcept.mockResolvedValue(exceptOp('running'));
    svc.stopOperation.mockResolvedValue(exceptOp('running', { stopping: true }));
    useAuthStore.setState({ user: { sub: 9, id: 'dev-member-engine@irms', name: 'Dev Member', role: 'MEMBER', team: null, status: 1, exp: 0 } as never, isAuthenticated: true });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('buttons by permission — except · register', async () => {
    renderAt();
    await screen.findByText('notepad.exe');
    expect(screen.getByRole('button', { name: /^예외…/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^등록…/ })).toBeInTheDocument();
  });

  it('only except → no register button', async () => {
    perms.keys = new Set(['view', 'except']);
    renderAt();
    await screen.findByText('notepad.exe');
    expect(screen.getByRole('button', { name: /^예외…/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^등록…/ })).toBeNull();
  });

  it('only register → no except button', async () => {
    perms.keys = new Set(['view', 'register']);
    renderAt();
    await screen.findByText('notepad.exe');
    expect(screen.queryByRole('button', { name: /^예외…/ })).toBeNull();
    expect(screen.getByRole('button', { name: /^등록…/ })).toBeInTheDocument();
  });

  it('neither → no page, no API call', async () => {
    perms.keys = new Set(['view']);
    renderAt();
    expect(await screen.findByText('패턴 예외 · 등록 권한이 없습니다')).toBeInTheDocument();
    expect(svc.getJob).not.toHaveBeenCalled();
    expect(svc.listJobs).not.toHaveBeenCalled();
  });

  it('counts picked keys; header checkbox is tri-state', async () => {
    renderAt();
    await screen.findByText('notepad.exe');
    expect(screen.getByRole('button', { name: '예외… (0)' })).toBeDisabled();
    pick('setup.exe HDB 고르기');
    pick('payload.dll MDB 고르기');
    expect(screen.getByRole('button', { name: '예외… (2)' })).toBeEnabled();
    expect(screen.getByRole('button', { name: '등록… (2)' })).toBeEnabled();
    const head = screen.getByRole('checkbox', { name: '전부 고르기' }) as HTMLInputElement;
    expect(head.indeterminate).toBe(true);
    fireEvent.click(head);
    expect(screen.getByRole('button', { name: '예외… (5)' })).toBeInTheDocument();
    fireEvent.click(head);
    expect(screen.getByRole('button', { name: '예외… (0)' })).toBeInTheDocument();
  });

  it('progress — polls every second while extracting, stops when done', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const running = jobFixture({ progress: { done: 1, total: 2 } });
    running.files[1] = { ...running.files[1], status: 'running', nodes: [] };
    svc.getJob.mockResolvedValueOnce(running).mockResolvedValue(jobFixture());
    renderAt();
    expect(await screen.findByText(/1 \/ 2 파일/)).toBeInTheDocument();
    expect(screen.getByText('추출 중…')).toBeInTheDocument();
    await act(() => vi.advanceTimersByTimeAsync(1000));
    expect(await screen.findByText('2 / 2 파일 · 노드 3 · 키 5 · 경고 0 · 실패 0')).toBeInTheDocument();
    const calls = svc.getJob.mock.calls.length;
    await act(() => vi.advanceTimersByTimeAsync(3000));
    expect(svc.getJob.mock.calls.length).toBe(calls);
  });

  it('upload shows progress, then opens the new job', async () => {
    let report: (p: { loaded: number; total: number }) => void = () => undefined;
    let finish: (id: string) => void = () => undefined;
    svc.createJob.mockImplementation((_f: File[], _root: boolean, cb: typeof report) => {
      report = cb;
      return new Promise<string>((r) => (finish = r));
    });
    renderAt('/tools/extract');
    const input = screen.getByLabelText('올릴 파일') as HTMLInputElement;
    fireEvent.change(input, { target: { files: [new File(['MZ'], 'a.exe'), new File(['MZ'], 'b.dll')] } });
    fireEvent.click(screen.getByRole('checkbox', { name: '원본도 추출(아카이브 · 팩)' }));
    fireEvent.click(screen.getByRole('button', { name: '추출' }));
    expect(svc.createJob).toHaveBeenCalledWith(expect.any(Array), true, expect.any(Function));
    expect((svc.createJob.mock.calls[0][0] as File[]).map((f) => f.name)).toEqual(['a.exe', 'b.dll']);
    act(() => report({ loaded: 50, total: 200 }));
    expect(screen.getByText(/올리는 중 25%/)).toBeInTheDocument();
    await act(async () => finish('j1'));
    expect(await screen.findByText('notepad.exe')).toBeInTheDocument();
    expect(svc.getJob).toHaveBeenCalledWith('j1');
  });

  it('upload error (429) is shown', async () => {
    svc.createJob.mockRejectedValue({ isAxiosError: true, response: { status: 429, data: { detail: '열린 작업은 3개까지입니다. 끝난 작업을 지운 뒤 다시 올려 주세요' } } });
    renderAt('/tools/extract');
    fireEvent.change(screen.getByLabelText('올릴 파일'), { target: { files: [new File(['MZ'], 'a.exe')] } });
    fireEvent.click(screen.getByRole('button', { name: '추출' }));
    expect(await screen.findByText(/열린 작업은 3개까지입니다/)).toBeInTheDocument();
  });

  it('except dialog sends only KeyRefs + reason, shows login name', async () => {
    renderAt();
    await screen.findByText('notepad.exe');
    pick('setup.exe HDB 고르기');
    fireEvent.click(screen.getByRole('button', { name: '예외… (1)' }));
    const dlg = await screen.findByRole('dialog', { name: '예외 — 고른 키 1개 (노드 1)' });
    expect(within(dlg).getByDisplayValue('Dev Member (로그인 사용자)')).toBeDisabled();
    expect(svc.lookupKeys).toHaveBeenCalledWith('j1', [{ file: 1, node: 1, key_id: 2 }]);
    const start = within(dlg).getByRole('button', { name: '시작' });
    expect(start).toBeDisabled(); // 사유 없으면 못 함
    fireEvent.change(within(dlg).getByPlaceholderText('예: 정상파일 오탐 처리'), { target: { value: '오탐' } });
    fireEvent.click(start);
    await waitFor(() => expect(svc.startExcept).toHaveBeenCalled());
    expect(svc.startExcept.mock.calls[0]).toEqual(['j1', [{ file: 1, node: 1, key_id: 2 }], '오탐']);
  });

  it('except running → 중지 only; stopping; stopped → 이어서 시작 with same keys', async () => {
    const job: JobDetail = jobFixture({ operation: exceptOp('running') });
    svc.getJob.mockResolvedValue(job);
    renderAt();
    await screen.findByText('notepad.exe');
    fireEvent.click(screen.getByRole('button', { name: /^예외…/ }));
    const dlg = await screen.findByRole('dialog');
    expect(within(dlg).getByText('● 1/1')).toBeInTheDocument();
    expect(within(dlg).getByRole('button', { name: '시작' })).toBeDisabled();
    fireEvent.click(within(dlg).getByRole('button', { name: '중지' }));
    await waitFor(() => expect(svc.stopOperation).toHaveBeenCalledWith('j1', 'except'));

    svc.getJob.mockResolvedValue(jobFixture({ operation: exceptOp('stopped') }));
    await act(() => new Promise((r) => setTimeout(r, 1100)));
    const resume = await within(dlg).findByRole('button', { name: '이어서 시작' });
    expect(within(dlg).getByRole('button', { name: '중지' })).toBeDisabled();
    expect(within(dlg).getByDisplayValue('오탐')).toBeInTheDocument();
    fireEvent.click(resume);
    await waitFor(() => expect(svc.startExcept).toHaveBeenCalled());
    expect(svc.startExcept.mock.calls[0]).toEqual(['j1', [{ file: 1, node: 1, key_id: 2 }, { file: 1, node: 2, key_id: 1 }], '오탐']);
  });

  it('register dialog — real preview shape, reason_required, ldb_nodes as {file,node}', async () => {
    svc.getRegisterOptions.mockResolvedValue(registerOptions());
    svc.previewRegister.mockResolvedValue(registerPreview(true));
    svc.startRegister.mockResolvedValue({ type: 'register', state: 'running', actor: 'Dev Member', started_at: '', rows: [] });
    renderAt();
    await screen.findByText('notepad.exe');
    pick('setup.exe HSB 고르기');
    pick('payload.dll IHB 고르기');
    pick('notepad.exe HDB 고르기');
    fireEvent.click(screen.getByRole('button', { name: '등록… (3)' }));
    const dlg = await screen.findByRole('dialog', { name: '등록 — 진단명 하나로 고른 키 3개' });
    await within(dlg).findByRole('option', { name: 'UiTestTrojan' });
    fireEvent.change(within(dlg).getByLabelText('카테고리 *'), { target: { value: '80000001' } });
    fireEvent.change(within(dlg).getByLabelText('패밀리 *'), { target: { value: 'UiTestAgent' } });
    expect(await within(dlg).findByText(/이미 다른 진단명\(Trojan\/Generic\.88\.H\)으로 등록/)).toBeInTheDocument();
    expect(within(dlg).getByText('원본')).toBeInTheDocument();
    expect(svc.previewRegister).toHaveBeenLastCalledWith('j1', [{ file: 1, node: 1, key_id: 1 }, { file: 1, node: 2, key_id: 2 }, { file: 2, node: 1, key_id: 1 }], 80000001, 'UiTestAgent');
    const start = within(dlg).getByRole('button', { name: '시작' });
    expect(start).toBeDisabled(); // reason_required
    fireEvent.click(within(dlg).getByRole('checkbox', { name: 'LDB 편입 전부(IHB 가 있는 줄)' }));
    fireEvent.change(within(dlg).getByLabelText('등록 사유'), { target: { value: 'UiTest 등록' } });
    expect(start).toBeEnabled();
    fireEvent.click(start);
    await waitFor(() => expect(svc.startRegister).toHaveBeenCalled());
    expect(svc.startRegister.mock.calls[0]).toEqual([
      'j1',
      { keys: [{ file: 1, node: 1, key_id: 1 }, { file: 1, node: 2, key_id: 2 }, { file: 2, node: 1, key_id: 1 }], category_id: 80000001, family: 'UiTestAgent', reason: 'UiTest 등록', ldb_nodes: [{ file: 1, node: 2 }] },
    ]);
  });

  it('register — reason follows reason_required only (HSB in picks but BE says false)', async () => {
    svc.getRegisterOptions.mockResolvedValue(registerOptions());
    svc.previewRegister.mockResolvedValue(registerPreview(false));
    renderAt();
    await screen.findByText('notepad.exe');
    pick('setup.exe HSB 고르기');
    pick('payload.dll IHB 고르기');
    fireEvent.click(screen.getByRole('button', { name: '등록… (2)' }));
    const dlg = await screen.findByRole('dialog');
    await within(dlg).findByRole('option', { name: 'UiTestTrojan' });
    fireEvent.change(within(dlg).getByLabelText('카테고리 *'), { target: { value: '80000001' } });
    fireEvent.change(within(dlg).getByLabelText('패밀리 *'), { target: { value: 'UiTestAgent' } });
    await within(dlg).findByText(/진단명 UiTestTrojan\/UiTestAgent/);
    expect(within(dlg).getByRole('button', { name: '시작' })).toBeEnabled();
  });

  it('register running op — steps from operation, stop calls register/stop', async () => {
    svc.getRegisterOptions.mockResolvedValue(registerOptions());
    svc.getJob.mockResolvedValue(jobFixture({ operation: registerOp('running') }));
    renderAt();
    await screen.findByText('notepad.exe');
    fireEvent.click(screen.getByRole('button', { name: /^등록…/ }));
    const dlg = await screen.findByRole('dialog', { name: '등록 — UiTestTrojan/UiTestAgent 키 2개' });
    expect(within(dlg).getByText('✓ 신규 90000070')).toBeInTheDocument();
    expect(within(dlg).getByText('● 1/2')).toBeInTheDocument();
    expect(within(dlg).getByText(/클러스터 편입을 기다리는 줄/)).toBeInTheDocument();
    expect(within(dlg).getByRole('button', { name: '시작' })).toBeDisabled();
    fireEvent.click(within(dlg).getByRole('button', { name: '중지' }));
    await waitFor(() => expect(svc.stopOperation).toHaveBeenCalledWith('j1', 'register'));
  });

  it('register options error blocks start', async () => {
    svc.getRegisterOptions.mockResolvedValue({ categories: [], errors: ['score 정책 없음 — policy_daemon NpSigExt 행에 SIG_SCORE_* 키가 없습니다.'], score_policy: null });
    renderAt();
    await screen.findByText('notepad.exe');
    pick('notepad.exe HDB 고르기');
    fireEvent.click(screen.getByRole('button', { name: '등록… (1)' }));
    const dlg = await screen.findByRole('dialog');
    expect(await within(dlg).findByText(/score 정책 없음/)).toBeInTheDocument();
    expect(within(dlg).getByRole('button', { name: '시작' })).toBeDisabled();
  });
});
