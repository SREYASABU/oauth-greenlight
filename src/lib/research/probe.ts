/**
 * Live probes: read the provider's public OAuth settings document.
 *
 * Many providers publish a small JSON file at a "well-known" address
 * (/.well-known/openid-configuration or /.well-known/oauth-authorization-server)
 * listing their OAuth endpoints. Fetching it is a real, repeatable test:
 * it tells us the endpoints exist today, whether PKCE is advertised, and
 * whether software can register itself without a human ("registration_endpoint").
 *
 * A missing field means "not advertised", not "not supported".
 */
import type { Probe } from "@/lib/schema/guide";
import { registrableDomain } from "./urls";

/** Providers whose OAuth server is not at the obvious host. */
const KNOWN: Record<string, string[]> = {
  "google.com": ["https://accounts.google.com/.well-known/openid-configuration"],
  "slack.com": ["https://slack.com/.well-known/openid-configuration"],
  "github.com": ["https://github.com/login/oauth/.well-known/openid-configuration"],
  "microsoft.com": ["https://login.microsoftonline.com/common/v2.0/.well-known/openid-configuration"],
  "linkedin.com": ["https://www.linkedin.com/oauth/.well-known/openid-configuration"],
  "salesforce.com": ["https://login.salesforce.com/.well-known/openid-configuration"],
  "atlassian.com": ["https://auth.atlassian.com/.well-known/openid-configuration"],
  "zoom.us": ["https://zoom.us/.well-known/openid-configuration"],
  "dropbox.com": ["https://www.dropbox.com/.well-known/openid-configuration"],
  "discord.com": ["https://discord.com/.well-known/openid-configuration"],
  "hubspot.com": ["https://app.hubspot.com/.well-known/oauth-authorization-server"],
  "notion.so": ["https://mcp.notion.com/.well-known/oauth-authorization-server"],
  "notion.com": ["https://mcp.notion.com/.well-known/oauth-authorization-server"],
  "linear.app": ["https://mcp.linear.app/.well-known/oauth-authorization-server"],
};

const PATHS = ["/.well-known/openid-configuration", "/.well-known/oauth-authorization-server"];
const HOST_PREFIXES = ["", "www.", "auth.", "login.", "accounts.", "api."];

export function probeUrlsFor(domain: string): string[] {
  const d = registrableDomain(domain);
  if (KNOWN[d]) return KNOWN[d];
  return HOST_PREFIXES.flatMap((p) => PATHS.map((path) => `https://${p}${d}${path}`));
}

function strings(v: unknown): string[] {
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
}

export async function probeOne(url: string, timeoutMs = 6_000): Promise<Probe> {
  const checkedAt = new Date().toISOString();
  const empty: Probe = {
    url, checkedAt, httpStatus: null, ok: false,
    authorizationEndpoint: null, tokenEndpoint: null, registrationEndpoint: null, pkceMethods: [], grantTypes: [],
  };
  try {
    const res = await fetch(url, { headers: { accept: "application/json" }, redirect: "follow", signal: AbortSignal.timeout(timeoutMs) });
    const base = { ...empty, httpStatus: res.status };
    if (!res.ok) return base;
    const json = (await res.json()) as Record<string, unknown>;
    const auth = typeof json.authorization_endpoint === "string" ? json.authorization_endpoint : null;
    const token = typeof json.token_endpoint === "string" ? json.token_endpoint : null;
    if (!auth && !token) return base;
    return {
      ...base,
      ok: true,
      authorizationEndpoint: auth,
      tokenEndpoint: token,
      registrationEndpoint: typeof json.registration_endpoint === "string" ? json.registration_endpoint : null,
      pkceMethods: strings(json.code_challenge_methods_supported),
      grantTypes: strings(json.grant_types_supported),
    };
  } catch {
    return empty;
  }
}

/** Probes every candidate address in parallel; returns only the ones that answered with OAuth metadata. */
export async function probeProvider(domains: string[]): Promise<Probe[]> {
  const urls = [...new Set(domains.flatMap(probeUrlsFor))].slice(0, 14);
  const results = await Promise.all(urls.map((u) => probeOne(u)));
  // Keep one result per authorization server.
  const seen = new Set<string>();
  return results.filter((p) => {
    if (!p.ok || !p.authorizationEndpoint) return false;
    if (seen.has(p.authorizationEndpoint)) return false;
    seen.add(p.authorizationEndpoint);
    return true;
  });
}
