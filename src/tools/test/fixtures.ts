import type { JobDetail, Operation, RegisterOptions, RegisterPreview } from '../types';

/** 파일 2개 — setup.exe(SFX, 자식 payload.dll), notepad.exe(PE64) */
export function jobFixture(over: Partial<JobDetail> = {}): JobDetail {
  return {
    job_id: 'j1',
    created_at: '2026-12-15T08:00:00Z',
    root: false,
    progress: { done: 2, total: 2 },
    files: [
      {
        seq: 1, name: 'setup.exe', size: 4404019, status: 'ok', message: '',
        nodes: [
          { id: 1, parent: 0, role: 'archive', label: 'setup.exe', format: 'SFX', size: 4404019, keys: [
            { key_id: 1, kind: 'hsb', hash: '9a1f00000000c02e', size: 4404019, db: { state: 'absent' } },
            { key_id: 2, kind: 'hdb', hash: '3b77e0000000d41a', size: 4404019, db: { state: 'todo', signature_id: 7, diagname: 'Trojan/Agent.1.H' } },
          ] },
          { id: 2, parent: 1, role: 'item', label: 'payload.dll', format: 'PE32', size: 831488, keys: [
            { key_id: 1, kind: 'mdb', hash: '31232e5b63913bc2', size: 100, section_type: 'code', db: { state: 'todo' } },
            { key_id: 2, kind: 'ihb', hash: '24731db0a3328afc', count: 41, db: { state: 'excepted' } },
          ] },
        ],
      },
      {
        seq: 2, name: 'notepad.exe', size: 368640, status: 'ok', message: '',
        nodes: [{ id: 1, parent: 0, role: 'pe', label: 'notepad.exe', format: 'PE64', size: 368640, keys: [
          { key_id: 1, kind: 'hdb', hash: 'ffc9cb00000000dd3c', size: 368640, db: { state: 'absent' } },
        ] }],
      },
    ],
    ...over,
  };
}

export function exceptOp(state: Operation['state'], over: Partial<Operation> = {}): Operation {
  return {
    type: 'except', state, actor: 'Dev Member', reason: '오탐', started_at: '2026-12-15T08:01:00Z',
    rows: [
      { file: 1, node: 1, label: 'setup.exe', format: 'SFX', keys: [2], done: state === 'done',
        steps: { sample: { state: 'ok', detail: '신규 1' }, exception_key: { state: 'skip', detail: '—' }, signature: { state: state === 'running' ? 'run' : 'ok', detail: '1/1' } } },
      { file: 1, node: 2, label: 'payload.dll', format: 'PE32', keys: [1], done: false,
        steps: { sample: { state: 'wait', detail: '' }, exception_key: { state: 'wait', detail: '' }, signature: { state: 'wait', detail: '' } } },
    ],
    ...over,
  };
}

const policy = { priority: 10, locales: [122], sources: [6, 7], categories: [117, 119], keywords: ['steal', 'banker', 'ransom'] };

/** GET /register/options — Task 5 보고 실제 응답 모양 */
export function registerOptions(): RegisterOptions {
  return { categories: [{ id: 223, name: 'Abuse-Worry' }, { id: 237, name: 'Adware' }, { id: 80000001, name: 'UiTestTrojan' }], errors: [], score_policy: policy };
}

/** POST /register/preview — Task 5 보고 실제 응답 모양. setup.exe 는 원본(skip), payload.dll 은 IHB 등록 + ldb_able, notepad.exe 는 충돌 */
export function registerPreview(reasonRequired: boolean): RegisterPreview {
  return {
    category_id: 80000001, category: 'UiTestTrojan', family: 'UiTestAgent', diagname: 'UiTestTrojan/UiTestAgent', diagname_id: null,
    reason_required: reasonRequired, score: 20, score_policy: policy,
    counts: { total: 3, register: 1, registered: 0, out: 2, origin: 1, white: 0, existing_sample: 0, unavailable: 0, excepted: 0, conflict: 1 },
    rows: [
      { file: 1, node: 1, label: 'setup.exe', format: 'SFX', skip: '원본', sample: null, sample_id: null, hdb_only: false, ldb_able: false,
        keys: [{ key_id: 1, kind: 'hsb', hash: '9a1f00000000c02e', state: 'register', diagname: null, signature_id: null, score: null }] },
      { file: 1, node: 2, label: 'payload.dll', format: 'PE32', skip: '', sample: 'new', sample_id: null, hdb_only: false, ldb_able: true,
        keys: [{ key_id: 2, kind: 'ihb', hash: '24731db0a3328afc', state: 'register', diagname: null, signature_id: null, score: 20 }] },
      { file: 2, node: 1, label: 'notepad.exe', format: 'PE64', skip: '', sample: 'new', sample_id: null, hdb_only: false, ldb_able: false,
        keys: [{ key_id: 1, kind: 'hdb', hash: 'ffc9cb00000000dd3c', state: 'conflict', diagname: 'Trojan/Generic.88.H', signature_id: 5, score: null }] },
    ],
  };
}

/** GET /jobs/{id} 의 register operation — Task 5 보고 실제 모양 */
export function registerOp(state: Operation['state']): Operation {
  return {
    type: 'register', state, actor: 'Dev Admin', reason: 'UiTest 등록', started_at: '2026-12-15T09:36:09Z',
    category_id: 80000001, category: 'UiTestTrojan', family: 'UiTestAgent', diagname: 'UiTestTrojan/UiTestAgent', diagname_id: 90000718,
    ldb_nodes: [{ file: 1, node: 2 }], cluster_pending: true, cluster_stalled: false,
    rows: [
      { file: 1, node: 2, label: 'payload.dll', format: 'PE32', keys: [1, 2], done: false, skip: '', ldb: true, ldb_able: true, states: { '1': 'register', '2': 'register' },
        steps: { sample: { state: 'ok', detail: '신규 90000070', tip: '/black/2026/12/15/x.bin' }, storage: { state: 'ok', detail: '올림' }, signature: { state: 'run', detail: '1/2' }, cluster: { state: 'wait', detail: '대기' } } },
    ],
  };
}
