// Site-wide date helpers.
// Content dates are authored in Beijing time (date-only values are parsed as UTC midnight and
// moments carry an explicit +08:00 offset), so every formatter must read the calendar fields in
// Asia/Shanghai instead of the build machine's local zone (CI / Cloudflare builds run in UTC).

const SITE_OFFSET_MS = 8 * 60 * 60 * 1000;

export interface SiteDateParts {
  year: number;
  month: number; // 1-12
  day: number;
  hour: number;
  minute: number;
}

export function siteDateParts(d: Date): SiteDateParts {
  const shifted = new Date(d.getTime() + SITE_OFFSET_MS);
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
    hour: shifted.getUTCHours(),
    minute: shifted.getUTCMinutes(),
  };
}

export const pad2 = (n: number) => String(n).padStart(2, '0');

/** YYYY-MM-DD in site time */
export function formatIsoDay(d: Date): string {
  const p = siteDateParts(d);
  return `${p.year}-${pad2(p.month)}-${pad2(p.day)}`;
}
