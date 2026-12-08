/**
 * The "draft": the part of a guide that a writer fills in.
 *
 * Two writers produce drafts:
 *  - the live agent (an AI model), citing numbered passages like "p7";
 *  - a person curating a library guide, citing saved quotes like "q3" or
 *    hand-test notes like "a2" (see src/data/drafts/*.json).
 *
 * The draft never contains evidence labels, difficulty or who-does-what:
 * finalize.ts works those out in code. Keeping this shape flat (no unions,
 * every field present but allowed to be null) makes it much easier for free
 * AI models to fill in reliably.
 */
import { z } from "zod";
import { AUTH_MODELS, GATE_KINDS, REQUIREMENT_KINDS, STEP_KINDS } from "./guide";

const cite = z
  .array(z.string())
  .describe("IDs of the evidence that supports this item, e.g. [\"p3\", \"p12\"]. Empty if none.");

export const DraftSchema = z.object({
  productName: z.string().describe("The product the developer asked about, e.g. Gmail."),
  providerName: z.string().describe("Who issues the OAuth app, e.g. Google."),
  website: z.string().nullable(),
  consoleUrl: z.string().nullable().describe("Where a developer creates the OAuth app. Null if not in the evidence."),
  docsUrl: z.string().nullable(),
  authModel: z.enum(AUTH_MODELS),
  summary: z.string().describe("Two or three plain sentences: how hard it is to get an OAuth app approved, and why."),
  ownTeamShortcutText: z
    .string()
    .nullable()
    .describe("If an app used only inside your own workspace or organisation skips review, say how. Else null."),
  ownTeamShortcutCite: cite,
  stages: z
    .array(
      z.object({
        stage: z.number().describe("1, 2 or 3"),
        status: z.enum(["applies", "not_needed", "unknown"]),
        outcome: z.string().describe("What the developer can do once this stage is done."),
        limits: z.string().nullable().describe("Limits during this stage, e.g. user caps or warning screens."),
      }),
    )
    .describe("Exactly three entries, for stages 1, 2 and 3."),
  gates: z.array(
    z.object({
      kind: z.enum(GATE_KINDS),
      stage: z.number(),
      title: z.string(),
      appliesWhen: z.string().describe("What triggers this gate, e.g. 'Only if you request restricted Gmail scopes'."),
      conditional: z.boolean().describe("True if an app can serve real users without passing this gate (e.g. it only applies to a marketplace listing, certain scopes, or above a user count)."),
      waitMin: z.number().nullable().describe("Only if a cited passage states it. Else null."),
      waitMax: z.number().nullable().describe("Only if a cited passage states it. Else null."),
      waitUnit: z.enum(["business_days", "days", "weeks"]).nullable(),
      costMinUsd: z.number().nullable().describe("Only if a cited passage states it. Else null."),
      costMaxUsd: z.number().nullable(),
      costRecurrence: z.enum(["one_time", "yearly", "per_attempt"]).nullable(),
      userCap: z.number().nullable().describe("A user limit before review, only if a cited passage states it."),
      cite,
    }),
  ),
  steps: z.array(
    z.object({
      stage: z.number(),
      kind: z.enum(STEP_KINDS),
      title: z.string().describe("Short imperative, e.g. 'Register a new OAuth app'."),
      detail: z.string().describe("What to enter or choose, in one or two sentences."),
      url: z.string().nullable(),
      cite,
    }),
  ),
  requirements: z.array(z.object({ kind: z.enum(REQUIREMENT_KINDS), detail: z.string(), cite })),
  blockers: z.array(
    z.object({
      problem: z.string().describe("A common way setup or approval gets stuck."),
      fix: z.string().describe("What to do about it."),
      cite,
    }),
  ),
  whileWaiting: z.array(z.string()).describe("What the developer can do while a review is pending."),
  unknowns: z
    .array(z.string())
    .describe("Questions the evidence did not answer, phrased for the provider's developer support."),
});
export type Draft = z.infer<typeof DraftSchema>;

/** One piece of evidence a draft can cite. */
export interface EvidenceItem {
  id: string; // "p7" (passage), "q3" (curated quote), "a2" (hand-test note)
  kind: "passage" | "quote" | "attempt";
  sourceId: string | null;
  text: string;
  /** For quotes: whether the quote was found in the saved copy of the source. */
  found: boolean;
}
