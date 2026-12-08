/**
 * The file format of a hand-curated library guide (src/data/drafts/<slug>.json)
 * and of its saved evidence (src/data/snapshots/<slug>.json).
 *
 * A curated draft is the same Draft the live agent writes, except it cites:
 *  - "q1", "q2"... exact quotes from the sources listed in the file;
 *  - "a1", "a2"... notes from our hand tests in the real developer console.
 * scripts/fetch-sources.ts checks every quote against the live page;
 * scripts/build-library.ts turns the draft into a Guide with finalize().
 */
import { z } from "zod";
import { DraftSchema } from "@/lib/schema/draft";
import { ProbeSchema } from "@/lib/schema/guide";

export const CuratedSchema = z.object({
  slug: z.string().regex(/^[a-z0-9-]+$/),
  /** Position on the home page. */
  order: z.number(),
  /** Provider domain to probe for OAuth endpoints, e.g. "github.com". */
  providerDomain: z.string(),
  /** Filled in only after a person has checked the guide against its sources. */
  reviewed: z.object({ by: z.string(), at: z.string(), note: z.string() }).nullable(),
  sources: z.array(
    z.object({
      id: z.string().regex(/^s\d+$/),
      url: z.string().url(),
      title: z.string(),
      publisher: z.enum(["official", "third_party"]),
    }),
  ),
  quotes: z.array(
    z.object({
      id: z.string().regex(/^q\d+$/),
      sourceId: z.string().regex(/^s\d+$/),
      /** Copied word for word from the source page. Checked by code. */
      text: z.string().min(8),
    }),
  ),
  attempts: z.array(z.object({ id: z.string().regex(/^a\d+$/), text: z.string() })),
  draft: DraftSchema,
});
export type Curated = z.infer<typeof CuratedSchema>;

export const SnapshotSchema = z.object({
  slug: z.string(),
  fetchedAt: z.string(),
  sources: z.record(
    z.string(),
    z.object({
      url: z.string(),
      title: z.string(),
      fetchedAt: z.string(),
      via: z.enum(["search", "direct", "reader", "manual"]),
      ok: z.boolean(),
      chars: z.number(),
      sha256: z.string(),
    }),
  ),
  /** For each quote: was it on the page, and the words around it (normalised) so tests can re-check it. */
  quotes: z.record(z.string(), z.object({ found: z.boolean(), context: z.string().nullable() })),
  probes: z.array(ProbeSchema),
});
export type Snapshot = z.infer<typeof SnapshotSchema>;
