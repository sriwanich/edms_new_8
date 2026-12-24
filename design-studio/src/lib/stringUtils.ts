/**
 * Utility to detect and fix mojibake (e.g. UTF-8 Thai bytes misinterpreted as Windows-1252 or ISO-8859-1).
 */
const CP1252_TO_BYTE_MAP: Record<number, number> = {
  0x20ac: 0x80, 0x201a: 0x82, 0x0192: 0x83, 0x201e: 0x84, 0x2026: 0x85,
  0x2020: 0x86, 0x2021: 0x87, 0x02c6: 0x88, 0x2030: 0x89, 0x0160: 0x8a,
  0x2039: 0x8b, 0x0152: 0x8c, 0x017d: 0x8e, 0x2018: 0x91, 0x2019: 0x92,
  0x201c: 0x93, 0x201d: 0x94, 0x2022: 0x95, 0x2013: 0x96, 0x2014: 0x97,
  0x02dc: 0x98, 0x2122: 0x99, 0x0161: 0x9a, 0x203a: 0x9b, 0x0153: 0x9c,
  0x017e: 0x9e, 0x0178: 0x9f,
};

export function fixMojibake(raw: string | null | undefined): string {
  if (!raw) return '';
  let str = String(raw).trim();
  if (!str) return '';

  if (/%[0-9A-Fa-f]{2}/.test(str)) {
    try {
      const u = decodeURIComponent(str);
      if (u && u !== str) str = u;
    } catch {}
  }

  // If already clean Thai and has no mojibake markers
  if (/[\u0E00-\u0E7F]/.test(str) && !/[\u0080-\u00FF\u0100-\u02C6\u2010-\u203A]/.test(str)) {
    return str;
  }

  if (/[\u0080-\u00FF\u0100-\u02C6\u2010-\u203A]/.test(str)) {
    try {
      const bytes: number[] = [];
      for (let i = 0; i < str.length; i++) {
        const code = str.charCodeAt(i);
        if (code in CP1252_TO_BYTE_MAP) {
          bytes.push(CP1252_TO_BYTE_MAP[code]);
        } else if (code <= 0xff) {
          bytes.push(code);
        } else {
          bytes.push(code & 0xff);
        }
      }
      const decoded = new TextDecoder('utf-8', { fatal: false }).decode(new Uint8Array(bytes));
      if (decoded && !decoded.includes('\uFFFD')) {
        if (/[\u0E00-\u0E7F]/.test(decoded) || decoded !== str) {
          str = decoded;
        }
      }
    } catch {}
  }

  return str;
}
