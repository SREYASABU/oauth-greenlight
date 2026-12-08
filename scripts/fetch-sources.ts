/**
 * Reads every source page a curated guide cites, checks each quote is really
 * on the page, and records the result.
 *
 *   npm run fetch-sources -- github slack     (or no names for all drafts)
 *
 * Writes:
 *  - src/data/snapshots/<slug>.json  (committed: page hashes, read dates, the
 *    words around each quote, OAuth endpoint probes; never whole pages)
 *  - .data/snapshots/<slug>/<sourceId>.txt  (git-ignored full text, so a
 *    curator can search it for exact quotes)
 */
import { createHash } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import { CuratedSchema, type Snapshot } from "@/lib/library/curated";
import { normalize, quoteFound } from "@/lib/evidence/verify";
import { readPage } from "@/lib/research/read";
import { probeProvider } from "@/lib/research/probe";

const ROOT = process.cwd();
const DRAFTS = path.join(ROOT, "src/data/drafts");

function contextAround(text: string, quote: string, pad = 250): string | null {
  const n = normalize(text);
  const q = normalize(quote);
  const i = n.indexOf(q);
  if (i === -1) return null;
  return n.slice(Math.max(0, i - pad), i + q.length + pad);
}

async function fetchOne(slug: string) {
  const curated = CuratedSchema.parse(JSON.parse(await fs.readFile(path.join(DRAFTS, `${slug}.json`), "utf8")));
  const snap: Snapshot = { slug, fetchedAt: new Date().toISOString(), sources: {}, quotes: {}, probes: [] };
  const cacheDir = path.join(ROOT, ".data/snapshots", slug);
  await fs.mkdir(cacheDir, { recursive: true });

  for (const s of curated.sources) {
    const page = await readPage(s.url, { timeoutMs: 20_000 });
    snap.sources[s.id] = {
      url: s.url,
      title: page.title || s.title,
      fetchedAt: new Date().toISOString(),
      via: page.via,
      ok: page.ok,
      chars: page.text.length,
      sha256: createHash("sha256").update(page.text).digest("hex"),
    };
    await fs.writeFile(path.join(cacheDir, `${s.id}.txt`), page.text);
    console.log(`${s.id} ${page.ok ? "read" : "FAILED"} via ${page.via}, ${page.text.length} chars  ${s.url}`);
    for (const q of curated.quotes.filter((x) => x.sourceId === s.id)) {
      const found = quoteFound(page.text, q.text);
      snap.quotes[q.id] = { found, context: found ? contextAround(page.text, q.text) : null };
    }
  }
  for (const q of curated.quotes) {
    if (!snap.quotes[q.id]) snap.quotes[q.id] = { found: false, context: null };
  }

  snap.probes = await probeProvider([curated.providerDomain]);
  await fs.writeFile(path.join(ROOT, "src/data/snapshots", `${slug}.json`), JSON.stringify(snap, null, 2) + "\n");

  const missing = curated.quotes.filter((q) => !snap.quotes[q.id].found);
  console.log(`${slug}: ${curated.quotes.length - missing.length}/${curated.quotes.length} quotes found; probes ok: ${snap.probes.filter((p) => p.ok).length}`);
  for (const q of missing) console.log(`  NOT FOUND ${q.id} (${q.sourceId}): ${q.text.slice(0, 120)}`);
  return missing.length;
}

async function main() {
  const names = process.argv.slice(2);
  const slugs = names.length
    ? names
    : (await fs.readdir(DRAFTS)).filter((f) => f.endsWith(".json")).map((f) => f.replace(/\.json$/, ""));
  let missing = 0;
  for (const slug of slugs) missing += await fetchOne(slug);
  if (missing) process.exitCode = 1;
}

main();
