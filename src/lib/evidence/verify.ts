/**
 * Plain-code checks that keep the AI honest. No AI is used here.
 *
 *  - quoteFound: is this exact quote really in the saved copy of the page?
 *  - numberSupported: does a number the writer used (a wait, a cost, a user
 *    cap) actually appear in the evidence it cites?
 */

/** Lowercase, unify quotes/dashes, drop markdown symbols and collapse spaces. */
export function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/[‘’‚′]/g, "'")
    .replace(/[“”„″]/g, '"')
    .replace(/[–—−]/g, "-")
    .replace(/ /g, " ")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1") // markdown links -> their text
    .replace(/[*_`]/g, "") // bold, italics and code marks hug words, so drop them
    .replace(/[#>|]/g, " ") // headings, quotes and table bars separate words
    .replace(/\s+/g, " ")
    .replace(/\s+([.,;:!?])/g, "$1")
    .trim();
}

/** True if `quote` appears in `snapshot` once both are normalised. */
export function quoteFound(snapshot: string, quote: string): boolean {
  const q = normalize(quote);
  if (q.length < 8) return false; // too short to mean anything
  return normalize(snapshot).includes(q);
}

const NUMBER_WORDS: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, fifteen: 15, twenty: 20, thirty: 30, fifty: 50, hundred: 100,
};

/** Every number mentioned in a text: digits ("1,000", "$540", "10k") and small number words. */
export function numbersIn(text: string): Set<number> {
  const found = new Set<number>();
  const lower = text.toLowerCase();
  for (const m of lower.matchAll(/(\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)\s*(k\b)?/g)) {
    let n = Number(m[1].replace(/,/g, ""));
    if (m[2]) n *= 1000;
    if (Number.isFinite(n)) found.add(n);
  }
  for (const [word, n] of Object.entries(NUMBER_WORDS)) {
    if (new RegExp(`\\b${word}\\b`).test(lower)) found.add(n);
  }
  return found;
}

const UNIT_STEM = { business_days: "day", days: "day", weeks: "week" } as const;

/**
 * True if a wait of `n` in `unit` is stated in the evidence: the number must be
 * followed closely by the unit ("10 business days", "2-3 weeks"). The number
 * alone is not enough: DocuSign's "48 hours" once became "48 business days".
 */
export function waitSupported(n: number, unit: keyof typeof UNIT_STEM, evidenceTexts: string[]): boolean {
  const stem = UNIT_STEM[unit];
  const forms = [String(n), ...Object.entries(NUMBER_WORDS).filter(([, v]) => v === n).map(([w]) => w)];
  return evidenceTexts.some((t) => {
    const lower = t.toLowerCase();
    return forms.some((f) => {
      const at = /^\d/.test(f) ? `(?<![\\d.,])${f}(?!\\d)` : `\\b${f}\\b`;
      for (const m of lower.matchAll(new RegExp(`${at}([^.;\\n]{0,30})`, "g"))) if (m[1].includes(stem)) return true;
      return false;
    });
  });
}

/** True if `n` appears in at least one of the evidence texts. */
export function numberSupported(n: number, evidenceTexts: string[]): boolean {
  return evidenceTexts.some((t) => numbersIn(t).has(n));
}

const COMMON = new Set(["before", "should", "through", "their", "there", "these", "which", "would", "every", "about", "after", "other", "where"]);

/** Words worth matching from a claim: numbers of two or more digits, and words of six or more letters. */
export function claimTerms(claim: string): string[] {
  const words = claim.toLowerCase().match(/[a-z]{6,}|\d{2,}/g) ?? [];
  return [...new Set(words)].filter((w) => !COMMON.has(w));
}

/**
 * Shortens long evidence for display, keeping the window that contains the
 * most different keywords (the earliest such window on a tie), so the reader
 * sees why it was cited rather than the start of the page.
 */
export function excerpt(text: string, keywords: string[] = [], max = 420): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const lower = clean.toLowerCase();
  const terms = [...new Set(keywords.map((k) => k.toLowerCase()).filter(Boolean))];
  const lead = Math.floor(max / 3);
  let best = { start: 0, hits: 0 };
  for (const t of terms) {
    for (let i = lower.indexOf(t); i !== -1; i = lower.indexOf(t, i + 1)) {
      const start = Math.max(0, i - lead);
      const window = lower.slice(start, start + max);
      const hits = terms.filter((x) => window.includes(x)).length;
      if (hits > best.hits || (hits === best.hits && start < best.start)) best = { start, hits };
    }
  }
  const { start } = best;
  const piece = clean.slice(start, start + max);
  return `${start > 0 ? "…" : ""}${piece}${start + max < clean.length ? "…" : ""}`;
}
