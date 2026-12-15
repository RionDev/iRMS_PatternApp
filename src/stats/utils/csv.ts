/** 통계 카드 CSV — 받은 값 그대로, UTF-8 BOM(Excel 한글), CRLF. null 은 빈 칸 */

export type CsvCell = string | number | null | undefined;

function escapeCell(value: CsvCell): string {
  const text = value == null ? '' : String(value);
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
