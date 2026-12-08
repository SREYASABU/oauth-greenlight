/**
 * URL helpers: which addresses we are willing to fetch, and whether a page
 * belongs to the provider ("official") or to someone else ("third party").
 */

const PRIVATE_HOST = /^(localhost|.*\.local|.*\.internal|.*\.localhost)$/i;
const IPV4 = /^\d{1,3}(\.\d{1,3}){3}$/;

/**
 * Only public https pages with a normal host name. This stops a pasted URL
 * (or a link inside a fetched page) from making our server call internal
 * addresses such as 127.0.0.1 or cloud metadata services.
 */
export function isSafePublicUrl(raw: string): boolean {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return false;
  }
  if (url.protocol !== "https:") return false;
  if (url.username || url.password) return false;
  if (url.port && url.port !== "443") return false;
  const host = url.hostname;
  if (!host.includes(".")) return false;
  if (IPV4.test(host) || host.startsWith("[") || host.includes(":")) return false;
  if (PRIVATE_HOST.test(host)) return false;
  return true;
}

// Two-part endings where the "company" part is the third label (example.co.uk).
const TWO_PART_SUFFIXES = new Set([
  "co.uk", "org.uk", "ac.uk", "com.au", "net.au", "co.nz", "co.jp", "co.in", "com.br", "com.mx", "co.za", "com.sg",
]);

/** "docs.github.com" -> "github.com", "api.example.co.uk" -> "example.co.uk". */
export function registrableDomain(host: string): string {
  const labels = host.toLowerCase().replace(/\.$/, "").split(".");
  if (labels.length <= 2) return labels.join(".");
  const lastTwo = labels.slice(-2).join(".");
  return TWO_PART_SUFFIXES.has(lastTwo) ? labels.slice(-3).join(".") : lastTwo;
}

export function hostOf(raw: string): string | null {
  try {
    return new URL(raw).hostname.toLowerCase();
  } catch {
    return null;
  }
}

/**
 * Providers whose developer docs live on other domains. Paths matter for
 * LinkedIn, whose docs sit on Microsoft's site.
 */
const DOMAIN_ALIASES: Record<string, { domain: string; pathPrefix?: string }[]> = {
  "google.com": [{ domain: "google.dev" }, { domain: "googleapis.com" }, { domain: "withgoogle.com" }],
  "slack.com": [{ domain: "slack.dev" }],
  "linkedin.com": [{ domain: "microsoft.com", pathPrefix: "/en-us/linkedin" }],
  "facebook.com": [{ domain: "meta.com" }, { domain: "fb.com" }],
  "meta.com": [{ domain: "facebook.com" }],
  "microsoft.com": [{ domain: "microsoftonline.com" }, { domain: "azure.com" }],
  "atlassian.com": [{ domain: "atlassian.net" }],
  "dropbox.com": [{ domain: "dropboxapi.com" }],
  "x.com": [{ domain: "twitter.com" }],
  "twitter.com": [{ domain: "x.com" }],
  "salesforce.com": [{ domain: "force.com" }],
  "intuit.com": [{ domain: "quickbooks.com" }],
};

/** Community forums sit on official domains but are written by users, not the provider. */
const COMMUNITY_HOST = /(^|\.)(community|forum|forums|discuss|devforum|support-community|answers|groups)\./i;

export function officialDomains(providerDomain: string, extra: string[] = []): string[] {
  const base = [providerDomain, ...extra].map((d) => registrableDomain(d));
  const withAliases = base.flatMap((d) => [d, ...(DOMAIN_ALIASES[d] ?? []).filter((a) => !a.pathPrefix).map((a) => a.domain)]);
  return [...new Set(withAliases)];
}

export function classifyPublisher(rawUrl: string, providerDomain: string, extra: string[] = []): "official" | "third_party" {
  const host = hostOf(rawUrl);
  if (!host) return "third_party";
  if (COMMUNITY_HOST.test(`${host}.`) || host.startsWith("community.") || host.startsWith("discuss.") || host.startsWith("devforum.")) {
    return "third_party";
  }
  const domain = registrableDomain(host);
  if (officialDomains(providerDomain, extra).includes(domain)) return "official";
  // Path-scoped aliases (LinkedIn docs on learn.microsoft.com/en-us/linkedin).
  for (const d of [providerDomain, ...extra].map(registrableDomain)) {
    for (const alias of DOMAIN_ALIASES[d] ?? []) {
      if (alias.pathPrefix && domain === alias.domain) {
        try {
          if (new URL(rawUrl).pathname.toLowerCase().startsWith(alias.pathPrefix)) return "official";
        } catch {
          /* ignore */
        }
      }
    }
  }
  return "third_party";
}

/** Turns user input ("Shopify", "shopify.com", "https://www.shopify.com/") into a clean query and an optional pinned domain. */
export function parseUserInput(raw: string): { query: string; domain: string | null } {
  const text = raw.trim().slice(0, 200);
  const looksLikeUrl = /^https?:\/\//i.test(text) || /^[a-z0-9-]+(\.[a-z0-9-]+)+(\/.*)?$/i.test(text);
  if (looksLikeUrl) {
    const host = hostOf(/^https?:\/\//i.test(text) ? text : `https://${text}`);
    if (host) {
      const domain = registrableDomain(host);
      return { query: domain.split(".")[0], domain };
    }
  }
  return { query: text.replace(/\s+/g, " ").slice(0, 80), domain: null };
}

export function slugify(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40) || "app";
}
