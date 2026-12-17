// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { AxiosError, AxiosHeaders } from 'axios';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { perms } from '../stats/test/mocks';

const svc = vi.hoisted(() => ({
  listTachyon: vi.fn(),
  getTachyon: vi.fn(),
  getTachyonSummary: vi.fn(),
  getTachyonCategories: vi.fn(),
  getTachyonSubtypes: vi.fn(),
  getSampleFile: vi.fn(),
  downloadTachyonSample: vi.fn(),
}));
vi.mock('./service', () => svc);
const saver = vi.hoisted(() => ({ saveBlob: vi.fn() }));
vi.mock('../utils/saveBlob', () => saver);
const nav = vi.hoisted(() => ({ goTo: vi.fn() }));
vi.mock('../utils/goTo', () => nav);

import { daysToFrom, toApiParams } from './format';
import { TachyonPage } from './TachyonPage';

const MD5 = '7c0e11fd9a4b52c3e0a1d6f78b2c4a10';
const row = (id: number, extra = {}) => ({
  id, kind: 'pe', sub_type: 1, sub_name: 'PE', diagname: 'Trojan/W32.PornoBlocker.179200.D', category: 'Trojan/W32', name: 'PornoBlocker',
  filesize: 179200, poly: 'D', release_state: 2, release_name: '등록(영구)', crc: ['00003000', '0C7D19A4', '41B2E9F7', '00002B80'],
  pattern_size: 179200, sha256: null, hash: null, sample_md5: MD5, third_name: 'Trojan-Ransom.Win32.PornoBlocker.ejla', register_date: '2026-12-16', ...extra,
});
const page = (items: unknown[], extra = {}) => ({ items, next_cursor: null, has_more: false, total: items.length, total_capped: false, total_from: 'count', snapshot_idx: 1, ...extra });
const detail = (extra = {}) => ({
  id: 10153900, kind: 'pe', sub_type: 1, sub_name: 'PE', release_state: 2, release_name: '등록(영구)', register_date: '2026-12-16',
  crc: ['00003000', '0C7D19A4', '41B2E9F7', '00002B80'], pattern_size: 179200, repair_state: 0, hash_flag: 4, cure_idx: 1000, except_flag: '0x0',
  p3e_offset: null, p3e_size: null, p3e_crc: null, sha256: null, hash: null,
  diag: { diagname: 'Trojan/W32.PornoBlocker.179200.D', category: 'Trojan/W32', category_id: 206, name: 'PornoBlocker', filesize: 179200, poly: 'D', poly_value: 3 },
  sample: { id: 495538400, md5: MD5, file_name: `${MD5}.bin`, file_size: 179200, state: 1, state_name: '패턴연동', third_idx: 2, third_vendor: 'Kaspersky', third_name: 'Trojan-Ransom.Win32.PornoBlocker.ejla', locale_idx: 0, register_date: '2026-12-16' },
  exceptions: [{ id: 1, exception_date: '2026-11-11', action: 1, action_name: '예외', rule: 'Trojan/W64.Agent.448000', desc: 'OPSWAT 오진 예외처리' }],
  in_photon: true,
  ...extra,
});
const httpError = (status: number, detail: string) =>
  new AxiosError('x', 'ERR', undefined, undefined, { status, data: { detail }, statusText: '', headers: {}, config: { headers: new AxiosHeaders() } });

function renderAt(url = '/tachyon') {
  return render(
    <MemoryRouter initialEntries={[url]}>
      <TachyonPage />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  perms.keys = new Set(['view', 'download', 'search']);
  svc.getTachyonSummary.mockResolvedValue({ kinds: [{ kind: 'pe', total: 9768504 }, { kind: 'p2e', total: 249427 }, { kind: 'ppe', total: 1904581 }] });
  svc.getTachyonSubtypes.mockResolvedValue({ ppe: [{ id: 29, name: 'PPE-VB' }, { id: 30, name: 'PPE-ELF' }], script: [], binary: [] });
  svc.getTachyonCategories.mockResolvedValue([{ id: 154, name: 'Backdoor/ELF' }, { id: 206, name: 'Trojan/W32' }]);
  svc.listTachyon.mockResolvedValue(page([row(10153900)], { total: 9768504, total_from: 'stats', has_more: true, next_cursor: 'c' }));
  svc.getTachyon.mockResolvedValue(detail());
  svc.getSampleFile.mockResolvedValue({ exists: true, size: 179200, reason: null });
  svc.downloadTachyonSample.mockResolvedValue(new Blob(['zip']));
});

describe('Tachyon 패턴 목록', () => {
  it('PE 탭이 기본 — 탭 숫자는 통계 값, 조건 없이 최근 등록순', async () => {
    renderAt();
    await waitFor(() => expect(svc.listTachyon).toHaveBeenCalledWith('pe', {}, undefined, undefined, 50));
    const tabs = screen.getByRole('tablist');
    expect(await within(tabs).findByText('9,768,504')).toBeInTheDocument();
    expect(screen.getByText('최근 등록순')).toBeInTheDocument();
    expect(await screen.findByText('Trojan/W32.PornoBlocker.179200.D')).toBeInTheDocument();
    expect(screen.getByText('00003000 0C7D19A4 41B2E9F7 00002B80')).toBeInTheDocument();
    expect(screen.getByText('1 / 195,371')).toBeInTheDocument();
  });

  it('주소의 조건으로 부르고, 조건이 있으면 지금 탭만 숫자 · 하위 종류 칩', async () => {
    svc.listTachyon.mockResolvedValue(page([row(1905936, { kind: 'ppe', sub_name: 'PPE-ELF' })], { total: 294163 }));
    renderAt('/tachyon?kind=ppe&diag=Mirai&category=154&sub=30');
    await waitFor(() => expect(svc.listTachyon).toHaveBeenCalledWith('ppe', { diag: 'Mirai', category: '154', sub: '30' }, undefined, undefined, 50));
    expect(await screen.findByText('294,163건')).toBeInTheDocument();
    const tabs = screen.getByRole('tablist');
    expect(within(tabs).getByText('294,163')).toBeInTheDocument();
    expect(within(tabs).queryByText('9,768,504')).toBeNull();
    expect(screen.getByText('조건이 있으면 지금 탭 숫자만 다시 셈')).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: 'PPE-ELF', pressed: true })).toBeInTheDocument();
    expect((screen.getByLabelText('찾을 조건') as HTMLSelectElement).value).toBe('diag');
    expect((screen.getByLabelText('분류') as HTMLSelectElement).value).toBe('154');
  });

  it('1만 건 넘음 · 건수를 세지 못함 · 10초 멈춤 안내', async () => {
    svc.listTachyon.mockResolvedValueOnce(page([row(1)], { total: 10000, total_capped: true, has_more: true, next_cursor: 'c' }));
    const { unmount } = renderAt('/tachyon?diag=Agent');
    expect(await screen.findByText('1만 건 넘음 · 최근 등록순')).toBeInTheDocument();
    expect(screen.getByText(/맞는 패턴이 1만 건을 넘어요/)).toBeInTheDocument();
    expect(screen.getByText('1 / 200+')).toBeInTheDocument();
    unmount();

    svc.listTachyon.mockResolvedValueOnce(page([row(1)], { total: null, has_more: true, next_cursor: 'c' }));
    const r2 = renderAt('/tachyon?third=HEUR');
    expect(await screen.findByText('건수를 세지 못했어요 (10초 넘음) · 최근 등록순')).toBeInTheDocument();
    expect(screen.getByText('1 쪽')).toBeInTheDocument();
    r2.unmount();

    svc.listTachyon.mockRejectedValueOnce(httpError(408, 'too_slow'));
    renderAt('/tachyon?diag=Agent');
    expect(await screen.findByRole('alert')).toHaveTextContent('검색이 10초를 넘어 멈췄어요. 분류나 등록일로 좁혀 주세요.');
  });

  it('검색 — 붙여 넣은 여러 줄 MD5 는 , 로, 등록일 · 상태와 함께 주소로', async () => {
    renderAt();
    await waitFor(() => expect(svc.listTachyon).toHaveBeenCalled());
    const input = screen.getByLabelText('찾을 값');
    fireEvent.paste(input, { clipboardData: { getData: () => `${MD5}\n${'ab'.repeat(16)}\n` } });
    fireEvent.change(screen.getByLabelText('등록일'), { target: { value: '30' } });
    fireEvent.change(screen.getByLabelText('패턴 상태'), { target: { value: '1,2' } });
    fireEvent.click(screen.getByRole('button', { name: '검색' }));
    await waitFor(() =>
      expect(svc.listTachyon).toHaveBeenLastCalledWith('pe', { md5: `${MD5},${'ab'.repeat(16)}`, days: '30', state: '1,2' }, undefined, undefined, 50),
    );
  });

  it('탭을 바꾸면 조건은 남고 CRC 키 · 하위 종류는 지운다', async () => {
    renderAt('/tachyon?kind=ppe&md5=' + MD5 + '&sub=30&crc=1');
    await waitFor(() => expect(svc.listTachyon).toHaveBeenCalled());
    fireEvent.click(screen.getByRole('tab', { name: /^P2E/ }));
    await waitFor(() => expect(svc.listTachyon).toHaveBeenLastCalledWith('p2e', { md5: MD5 }, undefined, undefined, 50));
  });

  it('API 쿼리 — 최근 N일은 등록일 시작으로', () => {
    expect(daysToFrom('7', new Date(2026, 11, 17))).toBe('2026-12-11');
    expect(toApiParams({ md5: MD5, days: '1', state: '3,4' }).from).toBe(daysToFrom('1'));
  });
});

describe('Tachyon 상세 · 샘플 받기', () => {
  async function openDetail() {
    renderAt();
    fireEvent.click(await screen.findByText('Trojan/W32.PornoBlocker.179200.D'));
    return screen.findByRole('button', { name: '샘플 받기 (ZIP)' });
  }

  it('패턴 · 진단명 · 근거 샘플 · 예외 이력, 받기 · 샘플 앱에서 보기', async () => {
    const btn = await openDetail();
    expect(svc.getTachyon).toHaveBeenCalledWith('pe', 10153900);
    await waitFor(() => expect(btn).toBeEnabled());
    expect(svc.getSampleFile).toHaveBeenCalledWith(495538400);
    expect(screen.getByText('Kaspersky · Trojan-Ransom.Win32.PornoBlocker.ejla')).toBeInTheDocument();
    expect(screen.getByText(/OPSWAT 오진 예외처리/)).toBeInTheDocument();
    fireEvent.click(btn);
    await waitFor(() => expect(saver.saveBlob).toHaveBeenCalled());
    expect(saver.saveBlob.mock.calls[0][1]).toBe(`${MD5}.zip`);
    fireEvent.click(screen.getByRole('button', { name: '샘플 앱에서 보기' }));
    expect(nav.goTo).toHaveBeenCalledWith(`/sample/?hash=${MD5}`);
  });

  it('서버에 파일이 없으면 버튼을 끄고 이유를 보인다', async () => {
    svc.getSampleFile.mockResolvedValue({ exists: false, size: null, reason: 'file_missing' });
    const btn = await openDetail();
    expect(await screen.findByText('서버에 파일이 없어요 (오래된 샘플은 지워졌을 수 있어요)')).toBeInTheDocument();
    expect(btn).toBeDisabled();
  });

  it('근거 샘플이 없는 패턴', async () => {
    svc.getTachyon.mockResolvedValue(detail({ sample: null, in_photon: false, exceptions: [] }));
    const btn = await openDetail();
    expect(btn).toBeDisabled();
    expect(screen.getByText('근거 샘플이 없는 패턴이에요')).toBeInTheDocument();
    expect(screen.getByText('예외 이력 없음')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '샘플 앱에서 보기' })).toBeNull();
  });

  it('받다가 실패하면 파일 없음 · 연결 실패를 나눠 알린다 (목업 ⑤)', async () => {
    const btn = await openDetail();
    await waitFor(() => expect(btn).toBeEnabled());
    svc.downloadTachyonSample.mockRejectedValueOnce(httpError(404, 'file_missing'));
    fireEvent.click(btn);
    expect(await screen.findByText('저장소에 파일이 없어요. 저장 서버에서 지워졌거나 옮겨졌어요.')).toBeInTheDocument();
    svc.downloadTachyonSample.mockRejectedValueOnce(httpError(404, 'fetch_failed'));
    fireEvent.click(btn);
    expect(await screen.findByText('저장소에 연결하지 못했어요. 잠시 뒤 다시 받아 주세요.')).toBeInTheDocument();
  });

  it('샘플 앱 download 권한이 없으면 받기 버튼 · 파일 확인 없음, search 없으면 샘플 앱 링크 없음', async () => {
    perms.keys = new Set(['view']);
    renderAt();
    fireEvent.click(await screen.findByText('Trojan/W32.PornoBlocker.179200.D'));
    expect(await screen.findByRole('button', { name: 'MD5 복사' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '샘플 받기 (ZIP)' })).toBeNull();
    expect(screen.queryByRole('button', { name: '샘플 앱에서 보기' })).toBeNull();
    expect(svc.getSampleFile).not.toHaveBeenCalled();
  });
});
