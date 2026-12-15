// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

const post = vi.fn();
const get = vi.fn();
const del = vi.fn();
vi.mock('@common/services/apiClient', () => ({ default: { post: (...a: unknown[]) => post(...a), get: (...a: unknown[]) => get(...a), delete: (...a: unknown[]) => del(...a) } }));

import { createJob, previewRegister, startExcept, startRegister, stopOperation, toRefs } from './toolsService';

describe('toolsService', () => {
  beforeEach(() => {
    post.mockReset().mockResolvedValue({ data: {} });
    get.mockReset();
    del.mockReset();
  });

  it('toRefs keeps only file · node · key_id (no hash)', () => {
    const fat = [{ file: 1, node: 2, key_id: 3, hash: 'aa', kind: 'hdb', db: { state: 'todo' } }];
    expect(toRefs(fat as never)).toEqual([{ file: 1, node: 2, key_id: 3 }]);
    expect(JSON.stringify(toRefs(fat as never))).not.toContain('hash');
  });

  it('startExcept sends KeyRefs and reason only', async () => {
    await startExcept('j1', [{ file: 1, node: 1, key_id: 2, hash: 'ff' } as never], '  오탐  ');
    expect(post).toHaveBeenCalledWith('/api/pattern/jobs/j1/except', { keys: [{ file: 1, node: 1, key_id: 2 }], reason: '오탐' });
  });

  it('register calls send KeyRefs only', async () => {
    const keys = [{ file: 2, node: 3, key_id: 4, hash: 'ff', size: 9 } as never];
    await previewRegister('j1', keys, 117, ' Agent ');
    expect(post).toHaveBeenLastCalledWith('/api/pattern/jobs/j1/register/preview', { keys: [{ file: 2, node: 3, key_id: 4 }], category_id: 117, family: 'Agent' });
    await startRegister('j1', { keys, category_id: 117, family: 'Agent', reason: '', ldb_nodes: [3] });
    expect(post).toHaveBeenLastCalledWith('/api/pattern/jobs/j1/register', { keys: [{ file: 2, node: 3, key_id: 4 }], category_id: 117, family: 'Agent', ldb_nodes: [3] });
    await stopOperation('j1', 'register');
    expect(post).toHaveBeenLastCalledWith('/api/pattern/jobs/j1/register/stop');
  });

  it('createJob posts multipart files[] + root with upload progress', async () => {
    post.mockImplementation((_url: string, _body: FormData, cfg: { onUploadProgress: (e: { loaded: number; total?: number }) => void }) => {
      cfg.onUploadProgress({ loaded: 50, total: 200 });
      cfg.onUploadProgress({ loaded: 200, total: 200 });
      return Promise.resolve({ data: { job_id: 'abc' } });
    });
    const seen: number[] = [];
    const a = new File(['MZ'], 'a.exe');
    const b = new File(['MZ!'], 'b.dll');
    const id = await createJob([a, b], true, (p) => seen.push(p.loaded));
    expect(id).toBe('abc');
    const [url, body, cfg] = post.mock.calls[0];
    expect(url).toBe('/api/pattern/jobs');
    expect((body as FormData).getAll('files[]').map((f) => (f as File).name)).toEqual(['a.exe', 'b.dll']);
    expect((body as FormData).get('root')).toBe('true');
    expect(cfg.timeout).toBe(0);
    expect(seen).toEqual([50, 200]);
  });
});
