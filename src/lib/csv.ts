export type Cell = string | number | null | undefined;

// A leading = + - @ makes Excel run the cell as a formula, so text that starts that way gets a quote in front.
const safe = (v: string) => (/^[=+\-@\t\r]/.test(v) ? `'${v}` : v);

/** UTF-8 with a byte order mark so Excel shows rupee signs and Hindi names correctly. CRLF line ends. */
export function toCsv(head: string[], rows: Cell[][]): string {
  const cell = (v: Cell) => {
    if (v == null) return "";
    const s = typeof v === "number" ? String(v) : safe(v);
    return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return "﻿" + [head, ...rows].map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";
}
