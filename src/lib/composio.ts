/**
 * Looks an app up in our saved copy of Composio's public directory
 * (src/data/composio.json, refreshed by `npm run snapshot-composio`).
 *
 * Answers: does Composio already lend a shared OAuth app for this app, and
 * what does a call on that shared app cost after the free allowance?
 */
import data from "@/data/composio.json";

export interface ComposioMatch {
  managed: boolean | null;
  toolkitSlug: string | null;
  toolkitName: string | null;
  managedRatePerCall: number | null;
  snapshotDate: string;
}

export const composioPricing = data.pricing;
export const composioSnapshotDate = data.snapshotDate;
export const composioSources = data.sources;

function key(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]/g, "");
}

/** Composio's per-call rate for a shared app, by its display name. */
export function managedRateFor(toolkitName: string): number {
  for (const tier of data.pricing.managedRates) {
    if (tier.apps.some((a) => key(a) === key(toolkitName))) return tier.ratePerCall;
  }
  return data.pricing.managedStandardRatePerCall;
}

/**
 * Tries the product name first ("Gmail"), then the provider ("Google").
 * Matches whole names only, so "Notion" never matches "Notion MCP".
 */
export function lookupComposio(productName: string, providerName?: string): ComposioMatch {
  const candidates = [productName, providerName].filter(Boolean).map((s) => key(s!));
  for (const c of candidates) {
    const m = data.managed.find((t) => key(t.name) === c || key(t.slug) === c);
    if (m) {
      return {
        managed: true,
        toolkitSlug: m.slug,
        toolkitName: m.name,
        managedRatePerCall: managedRateFor(m.name),
        snapshotDate: data.snapshotDate,
      };
    }
    const b = data.byo.find((t) => key(t.name) === c || key(t.slug) === c);
    if (b) {
      return { managed: false, toolkitSlug: b.slug, toolkitName: b.name, managedRatePerCall: null, snapshotDate: data.snapshotDate };
    }
  }
  return { managed: null, toolkitSlug: null, toolkitName: null, managedRatePerCall: null, snapshotDate: data.snapshotDate };
}

/** The address Composio tells you to register as the redirect URI on your own OAuth app. */
export const COMPOSIO_CALLBACK_URL = "https://backend.composio.dev/api/v3/toolkits/auth/callback";

/** Composio pages the guide's "Do you need your own app yet?" box quotes (read 2026-12-06). */
export const COMPOSIO_DOCS = {
  managedVsOwn: "https://docs.composio.dev/docs/authentication/custom-app-vs-managed-app",
  moveToOwn: "https://docs.composio.dev/docs/migration-guide/managed-to-own-app",
  ownAppCallback: "https://docs.composio.dev/docs/authentication/white-labeling-authentication",
} as const;
