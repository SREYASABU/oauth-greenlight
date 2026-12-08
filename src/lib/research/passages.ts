/**
 * Cuts saved pages into short numbered passages and picks the ones worth
 * showing the AI.
 *
 * Why passages: the AI cites "p7" instead of typing quotes from memory.
 * Code then shows the reader the exact words of p7, so a citation can never
 * point at text that is not on the page. Picking only the relevant passages
 * also keeps the prompt small enough for free AI tiers.
 */

export interface Passage {
  id: string; // "p1", "p2"... assigned after selection
  sourceId: string;
  heading: string | null;
  text: string;
  score: number;
  questions: string[]; // which questions this passage helps answer
}

/** The questions every guide must answer, with words that signal an answer. */
export const QUESTIONS: { id: string; label: string; keywords: string[]; critical: boolean }[] = [
  { id: "create", label: "How to create the OAuth app", keywords: ["create an app", "create a new app", "new app", "register", "client id", "client secret", "developer console", "app credentials", "oauth app", "oauth client"], critical: true },
  { id: "redirect", label: "Redirect URL and scopes", keywords: ["redirect uri", "redirect url", "callback url", "scope", "permission"], critical: false },
  { id: "review", label: "Whether review is needed", keywords: ["review", "verification", "verify your app", "approval", "approved", "submit your app", "app review"], critical: true },
  { id: "timeline", label: "How long review takes", keywords: ["business days", "weeks", "turnaround", "take up to", "typically takes", "review time", "processing time"], critical: true },
  { id: "cost", label: "What it costs", keywords: ["fee", "cost", "$", "pricing", "security assessment", "paid", "annual"], critical: false },
  { id: "limits", label: "Limits before approval", keywords: ["user cap", "test users", "unverified", "warning screen", "development mode", "user limit", "threshold", "production status", "rate limit"], critical: true },
  { id: "admin", label: "Customer admin approval", keywords: ["admin consent", "administrator", "workspace admin", "organization owner", "approve apps", "app approval", "allowlist"], critical: false },
  { id: "requirements", label: "Submission requirements", keywords: ["privacy policy", "terms of service", "homepage", "domain verification", "demo video", "screencast", "business verification", "justification"], critical: true },
  { id: "distribution", label: "Publishing and marketplace", keywords: ["marketplace", "app directory", "listing", "app store", "public distribution", "publish your app", "distribute"], critical: false },
];

const TARGET = 700; // characters per passage, roughly
const MAX = 1100;

/** Splits page text into passages of a few paragraphs, remembering the heading above each. */
export function splitPassages(text: string, sourceId: string): Omit<Passage, "id">[] {
  const blocks = text.split(/\n\s*\n/).map((b) => b.trim()).filter(Boolean);
  const out: Omit<Passage, "id">[] = [];
  let heading: string | null = null;
  let buf = "";
  const flush = () => {
    const t = buf.trim();
    if (t.length >= 80) out.push({ sourceId, heading, text: t, score: 0, questions: [] });
    buf = "";
  };
  for (const block of blocks) {
    const h = block.match(/^#{1,6}\s+(.+)$/m);
    if (h && block.length < 160) {
      flush();
      heading = h[1].trim();
      continue;
    }
    if ((buf + "\n\n" + block).length > MAX) flush();
    // A single very long block is cut at sentence ends.
    if (block.length > MAX) {
      for (const piece of block.match(/[^.!?]+[.!?]+(\s|$)|[^.!?]+$/g) ?? [block]) {
        if ((buf + piece).length > TARGET) flush();
        buf += piece;
      }
      continue;
    }
    buf = buf ? `${buf}\n\n${block}` : block;
    if (buf.length >= TARGET) flush();
  }
  flush();
  return out;
}

/** Scores a passage by how many guide questions it seems to answer. */
export function scorePassage(p: Omit<Passage, "id">, official: boolean): Omit<Passage, "id"> {
  const hay = `${p.heading ?? ""} ${p.text}`.toLowerCase();
  let score = 0;
  const questions: string[] = [];
  for (const q of QUESTIONS) {
    const hits = q.keywords.filter((k) => hay.includes(k)).length;
    if (hits > 0) {
      questions.push(q.id);
      score += Math.min(hits, 3) * (q.critical ? 2 : 1);
    }
  }
  if (/\d+\s*(business days|days|weeks)/.test(hay)) score += 3; // stated timelines are rare and valuable
  if (official) score *= 1.5;
  return { ...p, score, questions };
}

/**
 * Picks the best passages: a few for each question first (so no question is
 * starved), then the highest scores overall. Numbers them p1..pN.
 */
export function selectPassages(all: Omit<Passage, "id">[], limit = 40, perQuestion = 4): Passage[] {
  const ranked = all.filter((p) => p.score > 0).sort((a, b) => b.score - a.score);
  const chosen: Omit<Passage, "id">[] = [];
  const has = (p: Omit<Passage, "id">) => chosen.includes(p);
  for (const q of QUESTIONS) {
    for (const p of ranked.filter((r) => r.questions.includes(q.id)).slice(0, perQuestion)) {
      if (!has(p) && chosen.length < limit) chosen.push(p);
    }
  }
  for (const p of ranked) {
    if (chosen.length >= limit) break;
    if (!has(p)) chosen.push(p);
  }
  return chosen.map((p, i) => ({ ...p, id: `p${i + 1}` }));
}

/** Which questions have at least one supporting passage. Used to decide follow-up searches. */
export function coverage(passages: Pick<Passage, "questions">[]): Record<string, number> {
  const counts: Record<string, number> = Object.fromEntries(QUESTIONS.map((q) => [q.id, 0]));
  for (const p of passages) for (const q of p.questions) counts[q] = (counts[q] ?? 0) + 1;
  return counts;
}
