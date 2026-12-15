import type { JobDetail, Operation } from '../types';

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
