import type { Kind } from '../../types/pattern';

/** 통계 화면 종류 순서 · 색 (목업 그대로, HSB 는 목업에 없어 하늘색) */
export const STAT_KINDS: { kind: Kind; label: string; color: string }[] = [
  { kind: 'hdb', label: 'HDB', color: '#2563eb' },
  { kind: 'mdb', label: 'MDB', color: '#16a34a' },
  { kind: 'ihb', label: 'IHB', color: '#f59e0b' },
  { kind: 'ldb', label: 'LDB', color: '#9333ea' },
  { kind: 'hsb', label: 'HSB', color: '#0ea5e9' },
];

export const KIND_TEXT: Record<Kind, string> = { hdb: 'HDB', mdb: 'MDB', ihb: 'IHB', ldb: 'LDB', hsb: 'HSB' };

/** 패턴 검색 주소 — 종류를 안 골랐으면 전체 탭 (주소에 kind 없음) */
export function searchUrl(kind: Kind | null, params: Record<string, string>): string {
  const p = new URLSearchParams({ ...(kind ? { kind } : {}), ...params });
  return `/?${p.toString()}`;
}
