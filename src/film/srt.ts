// Reads a SubRip file into the lines of the script.

export interface Line {
  start: number;
  end: number;
  text: string;
}

const TIMES = /(\d+):(\d{2}):(\d{2})[,.](\d{1,3})\s*-->\s*(\d+):(\d{2}):(\d{2})[,.](\d{1,3})/;

const seconds = (h = '0', m = '0', s = '0', ms = '0') =>
  Number(h) * 3600 + Number(m) * 60 + Number(s) + Number(ms.padEnd(3, '0')) / 1000;

export function parseSrt(source: string): Line[] {
  const lines: Line[] = [];
  for (const block of source.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').split(/\n{2,}/)) {
    const rows = block.split('\n');
    const at = rows.findIndex((row) => TIMES.test(row));
    if (at === -1) {
      continue;
    }
    const [, h1, m1, s1, ms1, h2, m2, s2, ms2] = TIMES.exec(rows[at]!)!;
    const text = rows.slice(at + 1).join(' ').replace(/<[^>]+>|\{\\[^}]*\}/g, '').replace(/\s+/g, ' ').trim();
    const start = seconds(h1, m1, s1, ms1);
    const end = seconds(h2, m2, s2, ms2);
    if (text && end > start) {
      lines.push({ start, end, text });
    }
  }
  return lines.sort((a, b) => a.start - b.start);
}
