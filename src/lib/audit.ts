/**
 * The audit: what we checked by hand (src/data/audit.json).
 *  - attempts: real setups in provider consoles, step by step, noting where
 *    a person had to take over from the browser agent;
 *  - claimChecks: guide claims checked against the source or the console;
 *  - pipelineDiffs: the live agent's guide for a library app, compared with
 *    the curated guide;
 *  - learned: what we learned, corrected, or could not verify.
 */
import { z } from "zod";
import raw from "@/data/audit.json";
import { STEP_KINDS } from "@/lib/schema/guide";

export const AuditSchema = z.object({
  updatedAt: z.string().nullable(),
  attempts: z.array(
    z.object({
      id: z.string(),
      provider: z.string(),
      date: z.string(),
      outcome: z.string(),
      minutes: z.number().nullable(),
      steps: z.array(
        z.object({
          kind: z.enum(STEP_KINDS),
          actor: z.enum(["agent", "you"]),
          what: z.string(),
          note: z.string().nullable(),
        }),
      ),
    }),
  ),
  claimChecks: z.array(
    z.object({
      guide: z.string(),
      claim: z.string(),
      verdict: z.enum(["confirmed", "partly", "wrong", "unverifiable"]),
      how: z.string(),
      fix: z.string().nullable(),
    }),
  ),
  pipelineDiffs: z.array(
    z.object({
      app: z.string(),
      library: z.string(),
      live: z.string(),
      matched: z.array(z.string()),
      missed: z.array(z.string()),
      wrong: z.array(z.string()),
    }),
  ),
  learned: z.array(
    z.object({
      kind: z.enum(["learned", "corrected", "unverified"]),
      text: z.string(),
      link: z.string().nullable(),
    }),
  ),
});
export type Audit = z.infer<typeof AuditSchema>;

export const audit: Audit = AuditSchema.parse(raw);
