import { describe, expect, it } from 'vitest';
import { csvFileName, toCsv } from './csv';

describe('card CSV', () => {
  it('card CSV has BOM and header', () => {
    const text = toCsv(['날짜', 'HDB', '재관측'], [
      ['2026-12-08', 3, null],
      ['a,"b"', 0, 5],
    ]);
    expect(text.charCodeAt(0)).toBe(0xfeff);
    const lines = text.slice(1).split('\r\n');
    expect(lines[0]).toBe('날짜,HDB,재관측');
    expect(lines[1]).toBe('2026-12-08,3,');
    expect(lines[2]).toBe('"a,""b""",0,5');
    expect(csvFileName('register-daily', 'week')).toBe('pattern-stats-register-daily-week.csv');
  });

  it('card CSV guards formula text but keeps numbers', () => {
    const lines = toCsv(['a', 'b'], [['=cmd', -4], ['@x', '+1']]).slice(1).split('\r\n');
    expect(lines[1]).toBe("'=cmd,-4");
    expect(lines[2]).toBe("'@x,'+1");
  });
});
