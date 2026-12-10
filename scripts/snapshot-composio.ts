/**
 * Records two public Composio pages into src/data/composio.json:
 *   1. which toolkits have a Composio-managed (shared) OAuth app, and
 *   2. the prices the Start-by planner uses.
 *
 * Run: npm run snapshot-composio
 *
 * No API key is needed: both pages are public. If a page changes shape, the
 * script stops with an error instead of saving numbers it is unsure about.
 */
import { writeFileSync } from "node:fs";
import path from "node:path";

const MANAGED_URL = "https://docs.composio.dev/toolkits/managed-auth.md";
const PRICING_URL = "https://composio.dev/pricing.md";
const OUT = path.join(process.cwd(), "src/data/composio.json");

async function get(url: string): Promise<string> {
  const res = await fetch(url, { headers: { "user-agent": "oauth-setup-guide/1.0 (research script)" } });
  if (!res.ok) throw new Error(`${url} returned HTTP ${res.status}`);
  return res.text();
}

/** Reads the "| [Name](...) | `SLUG` |" rows under one heading. */
function tableUnder(md: string, headingStart: string): { name: string; slug: string }[] {
  const start = md.indexOf(headingStart);
  if (start === -1) throw new Error(`Heading not found: ${headingStart}`);
  const next = md.indexOf("\n## ", start + headingStart.length);
  const section = md.slice(start, next === -1 ? undefined : next);
  const rows = [...section.matchAll(/^\|\s*\[([^\]]+)\]\([^)]*\)\s*\|\s*`([^`]+)`\s*\|/gm)];
  return rows.map((m) => ({ name: m[1].trim(), slug: m[2].trim() }));
}

function mustMatch(text: string, re: RegExp, what: string): RegExpMatchArray {
  const m = text.match(re);
  if (!m) throw new Error(`Could not read ${what} from the pricing page`);
  return m;
}

function appList(text: string, rate: string): string[] {
  const m = mustMatch(
    text,
    new RegExp(`\\$${rate.replace(".", "\\.")} credits per tool call, after the 20K included: ([^\\n]+)`),
    `the $${rate} app list`,
  );
  return m[1].replace(/\.$/, "").split(",").map((s) => s.trim()).filter(Boolean);
}

async function main() {
  const [managedMd, pricingMd] = await Promise.all([get(MANAGED_URL), get(PRICING_URL)]);

  const managed = tableUnder(managedMd, "## Composio-managed OAuth available");
  const byo = tableUnder(managedMd, "## Bring your own OAuth app");
  const declaredManaged = Number(mustMatch(managedMd, /## Composio-managed OAuth available \((\d+)\)/, "managed count")[1]);
  const declaredByo = Number(mustMatch(managedMd, /## Bring your own OAuth app \((\d+)\)/, "BYO count")[1]);
  if (managed.length !== declaredManaged || byo.length !== declaredByo) {
    throw new Error(`Row counts differ from headings: managed ${managed.length}/${declaredManaged}, BYO ${byo.length}/${declaredByo}`);
  }

  const managedCap = mustMatch(pricingMd, /Up to ([\d,]+) of these can use Composio-managed apps/, "managed call cap")[1];
  const ownRate = mustMatch(pricingMd, /100K \/ month included, then \$([\d.]+) per call/, "own-app rate")[1];
  const accountRate = mustMatch(pricingMd, /1K included, then \$([\d.]+) per account/, "managed account rate")[1];
  const proPrice = mustMatch(pricingMd, /### Pro: \$(\d+)/, "Pro price")[1];
  const standardRate = mustMatch(pricingMd, /\$([\d.]+) credits per tool call, after the 20K included: all other Composio-managed apps/, "standard rate")[1];

  const data = {
    snapshotDate: new Date().toISOString().slice(0, 10),
    sources: { managed: MANAGED_URL.replace(/\.md$/, ""), pricing: PRICING_URL.replace(/\.md$/, "") },
    managed,
    byo,
    pricing: {
      proMonthlyUsd: Number(proPrice),
      includedCallsPerMonth: 100_000,
      managedIncludedCallsPerMonth: Number(managedCap.replace(/,/g, "")),
      ownRatePerCall: Number(ownRate),
      managedAccountsIncluded: 1000,
      managedAccountRate: Number(accountRate),
      managedRates: [
        { ratePerCall: 0.01, apps: appList(pricingMd, "0.01") },
        { ratePerCall: 0.002, apps: appList(pricingMd, "0.002") },
      ],
      managedStandardRatePerCall: Number(standardRate),
    },
  };
  writeFileSync(OUT, JSON.stringify(data, null, 2) + "\n");
  console.log(`Saved ${OUT}: ${managed.length} managed, ${byo.length} bring-your-own, prices as of ${data.snapshotDate}`);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
