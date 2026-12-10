/**
 * Spotting old blog posts.
 *
 * A provider's docs are kept up to date. A blog post describes things as they
 * were on the day it was written, and search happily returns five-year-old
 * posts about a setup that has changed since (Xero's 2019–2021 developer blog).
 * So the agent reads docs before blog posts, skips blog posts older than
 * OLD_AFTER_YEARS when it has enough other pages, and References shows each
 * page's date when we know it.
 */
import { hostOf } from "./urls";

export const OLD_AFTER_YEARS = 2;

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const MONTH = "(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\\.?";

/** True for blog posts and news, where a page is a snapshot of one day. */
export function isBlogPost(url: string): boolean {
  const host = hostOf(url) ?? "";
  let path = "";
  try {
    path = new URL(url).pathname.toLowerCase();
  } catch {
    return false;
  }
  return (
    /^(blog|blogs|devblog|engineering|news)\./.test(host) ||
    host === "medium.com" ||
    host.endsWith(".medium.com") ||
    host === "dev.to" ||
    /\/(blog|blogs|news)\//.test(`${path}/`)
  );
}

function iso(y: number, m: number, d = 1): string | null {
  if (y < 1995 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return null;
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

/** "2019-03-04" from any text that starts with an ISO date, e.g. "2019-03-04T10:00:00Z". */
export function normalizeDate(s: string): string | null {
  const m = s.match(/((?:19|20)\d{2})-(\d{2})-(\d{2})/);
  return m ? iso(+m[1], +m[2], +m[3]) : null;
}

/** A date in the page address, e.g. /2019/05/ or /2019/05/14/. */
export function dateFromUrl(url: string): string | null {
  const m = url.match(/\/((?:19|20)\d{2})\/(0?[1-9]|1[0-2])\/(?:(0?[1-9]|[12]\d|3[01])\/)?/);
  return m ? iso(+m[1], +m[2], m[3] ? +m[3] : 1) : null;
}

/** The first date near the top of a page, which is where blog posts say when they were written. */
export function dateFromText(text: string): string | null {
  const top = text.slice(0, 1500);
  const found: { at: number; date: string | null }[] = [];
  for (const m of top.matchAll(/\b((?:19|20)\d{2})-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])\b/g)) {
    found.push({ at: m.index, date: iso(+m[1], +m[2], +m[3]) });
  }
  for (const m of top.matchAll(new RegExp(`\\b${MONTH}\\s+(\\d{1,2}),?\\s+((?:19|20)\\d{2})\\b`, "gi"))) {
    found.push({ at: m.index, date: iso(+m[3], MONTHS.indexOf(m[1].toLowerCase()) + 1, +m[2]) });
  }
  for (const m of top.matchAll(new RegExp(`\\b(\\d{1,2})\\s+${MONTH},?\\s+((?:19|20)\\d{2})\\b`, "gi"))) {
    found.push({ at: m.index, date: iso(+m[3], MONTHS.indexOf(m[2].toLowerCase()) + 1, +m[1]) });
  }
  return found.filter((f) => f.date).sort((a, b) => a.at - b.at)[0]?.date ?? null;
}

const DATE_META = /^(article:published_time|article:modified_time|og:updated_time|datepublished|datemodified|date|dc\.date)$/;

/** The page's own date from its HTML tags. The newest one wins, so an updated page counts from its update. */
export function dateFromHtml(html: string): string | null {
  const dates: string[] = [];
  for (const tag of html.match(/<meta\b[^>]*>/gi) ?? []) {
    const key = tag.match(/\b(?:property|name|itemprop)\s*=\s*["']([^"']+)["']/i)?.[1]?.toLowerCase();
    const content = tag.match(/\bcontent\s*=\s*["']([^"']+)["']/i)?.[1];
    if (key && content && DATE_META.test(key)) dates.push(content);
  }
  for (const m of html.matchAll(/"date(?:Published|Modified)"\s*:\s*"([^"]+)"/g)) dates.push(m[1]);
  return dates.map(normalizeDate).filter((d): d is string => Boolean(d)).sort().at(-1) ?? null;
}

/** True if `date` is more than OLD_AFTER_YEARS before `now`. */
export function isOld(date: string, now: Date = new Date()): boolean {
  const cutoff = new Date(now);
  cutoff.setUTCFullYear(cutoff.getUTCFullYear() - OLD_AFTER_YEARS);
  return Date.parse(date) < cutoff.getTime();
}
