/**
 * Runs the live agent from the command line, without the website.
 *
 *   npm run generate -- "Shopify"
 *   npm run generate -- "xero.com" --save
 *
 * Prints each step as it happens and the guide's verdict at the end.
 * With --save, also saves it like the website would (Redis or .data/).
 */
import { investigate } from "@/lib/pipeline/run";
import { saveLiveGuide } from "@/lib/store/guides";

async function main() {
  const args = process.argv.slice(2);
  let save = false;
  let choice: string | undefined;
  const positional: string[] = [];
  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--save") save = true;
    else if (args[i] === "--choice") choice = args[++i];
    else positional.push(args[i]);
  }
  const input = positional[0];
  if (!input) {
    console.error('Usage: npm run generate -- "<app name or website>" [--save] [--choice "<name>"]');
    process.exit(1);
  }
  const t0 = Date.now();
  const guide = await investigate(input, (e) => {
    const t = `${((Date.now() - t0) / 1000).toFixed(1)}s`.padStart(6);
    if (e.type === "step") console.log(`${t}  [${e.step}] ${e.status}${e.detail ? ` — ${e.detail}` : ""}`);
    else if (e.type === "log") console.log(`${t}     ${e.message}`);
    else if (e.type === "candidates") console.log(`${t}  Several matches: ${e.candidates.map((c) => `${c.name} (${c.domain})`).join(", ")}. Re-run with --choice.`);
  }, { choice });
  if (!guide) return;
  const v = guide.verdict;
  console.log("\n" + "=".repeat(60));
  console.log(`${guide.app.name} — mode ${guide.meta.mode}, ${guide.claims.length} claims`);
  console.log(`Difficulty: ${v.tier ? `${v.tier.min}–${v.tier.max}` : "not rated"} | hands-on ${v.handsOnMinutes ? `${v.handsOnMinutes.min}–${v.handsOnMinutes.max} min` : "?"} | wait ${v.calendarDays ? `${v.calendarDays.min}–${v.calendarDays.max} days` : "unknown"}`);
  console.log(`Cost: ${v.cost} | Blocker: ${v.biggestBlocker} | Confidence: ${v.confidence}`);
  console.log(`Gates: ${guide.gates.map((g) => `${g.kind}${g.conditional ? "*" : ""}`).join(", ") || "none found"}`);
  console.log(`Unknowns: ${guide.unknowns.length}`);
  if (save) {
    await saveLiveGuide(guide);
    console.log(`Saved as /g/${guide.slug}`);
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? `${err.name}: ${err.message}` : err);
  process.exit(1);
});
