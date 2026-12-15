/** 통계 카드 CSV — 받은 값 그대로, UTF-8 BOM(Excel 한글), CRLF. null 은 빈 칸 */

export type CsvCell = string | number | null | undefined;

/** 스프레드시트 수식으로 읽히는 첫 글자 — 문자열 칸만 ' 를 앞에 붙인다 (숫자는 그대로, 음수 증감도 숫자) */
const FORMULA_START = /^[=+\-@\t\r]/;

function escapeCell(value: CsvCell): string {
  let text = value == null ? '' : String(value);
  if (typeof value === 'string' && FORMULA_START.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function toCsv(header: string[], rows: CsvCell[][]): string {
  const lines = [header, ...rows].map((r) => r.map(escapeCell).join(','));
  return `﻿${lines.join('\r\n')}\r\n`;
}

/** pattern-stats-<카드>-<view>.csv */
export function csvFileName(card: string, view: string): string {
  return `pattern-stats-${card}-${view}.csv`;
}

export function downloadCsv(fileName: string, text: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}
