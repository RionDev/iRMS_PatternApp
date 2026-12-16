// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

const api = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock('@common/services/apiClient', () => ({ default: api }));

import { exportSignaturesCsv } from './patternService';

describe('exportSignaturesCsv', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('sends filters as blob request and reads filename from Content-Disposition', async () => {
    api.get.mockResolvedValue({ data: new Blob(['x']), headers: { 'content-disposition': 'attachment; filename="pattern-hdb-20261215-1030.csv"' } });
    const r = await exportSignaturesCsv('hdb', { q: 'Perf', days: '7' });
    const [url, cfg] = api.get.mock.calls[0];
    expect(url).toBe('/api/pattern/signatures/hdb/export.csv');
    expect(cfg.responseType).toBe('blob');
    expect(cfg.params).toEqual({ q: 'Perf', days: '7', with_except_keys: true });
    expect(r.filename).toBe('pattern-hdb-20261215-1030.csv');
  });

  it('falls back to a local filename without the header', async () => {
    api.get.mockResolvedValue({ data: new Blob(['x']), headers: {} });
    const r = await exportSignaturesCsv('ldb', {});
    expect(r.filename).toMatch(/^pattern-ldb-\d{8}-\d{4}\.csv$/);
  });

  it('turns a blob error body into a readable detail', async () => {
    const body = new Blob([JSON.stringify({ detail: '잠시 뒤 다시 시도하세요' })]);
    const err = Object.assign(new Error('429'), { isAxiosError: true, response: { status: 429, data: body } });
    api.get.mockRejectedValue(err);
    await expect(exportSignaturesCsv('hdb', {})).rejects.toMatchObject({ response: { data: { detail: '잠시 뒤 다시 시도하세요' } } });
  });
});
