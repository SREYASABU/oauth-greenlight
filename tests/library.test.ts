/**
 * Library guides stay honest: every quote a curated draft cites was found on
 * the source page when it was fetched, and the words around it are saved so
 * this test can re-check it without the network.
 */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { CuratedSchema, SnapshotSchema } from "@/lib/library/curated";
import { quoteFound } from "@/lib/evidence/verify";
import { GuideSchema } from "@/lib/schema/guide";
import { libraryGuides } from "@/data/library";

const root = path.join(__dirname, "..", "src", "data");
const slugs = readdirSync(path.join(root, "drafts"))
  .filter((f) => f.endsWith(".json"))
  .map((f) => f.replace(/\.json$/, ""));

describe.each(slugs)("library guide %s", (slug) => {
  const curated = CuratedSchema.parse(JSON.parse(readFileSync(path.join(root, "drafts", `${slug}.json`), "utf8")));
  const snap = SnapshotSchema.parse(JSON.parse(readFileSync(path.join(root, "snapshots", `${slug}.json`), "utf8")));

  it("has every quote found on its source page", () => {
    for (const q of curated.quotes) {
      const saved = snap.quotes[q.id];
      expect(saved?.found, `${slug} ${q.id} not found on the page`).toBe(true);
      expect(quoteFound(saved!.context ?? "", q.text), `${slug} ${q.id} not in saved context`).toBe(true);
    }
  });

  it("only cites quotes and hand-test notes that exist", () => {
    const known = new Set([...curated.quotes.map((q) => q.id), ...curated.attempts.map((a) => a.id)]);
    const cited = (JSON.stringify(curated.draft).match(/"(q|a)\d+"/g) ?? []).map((c) => c.replace(/"/g, ""));
    for (const id of cited) expect(known.has(id), `${slug} cites ${id}`).toBe(true);
  });

  it("has a built guide that matches the schema", () => {
    const guide = libraryGuides.find((g) => g.slug === slug);
    expect(guide, `${slug} missing from src/data/library/index.ts (run npm run build-library)`).toBeDefined();
    expect(() => GuideSchema.parse(guide)).not.toThrow();
  });
});
