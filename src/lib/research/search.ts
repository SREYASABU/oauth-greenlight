/**
 * Web search through Tavily's API (free plan: 1,000 searches a month).
 * Docs: https://docs.tavily.com/documentation/api-reference/endpoint/search
 */

export interface SearchResult {
  url: string;
  title: string;
  snippet: string;
  /** Full page text when Tavily returns it, which saves us fetching the page. */
  rawContent: string | null;
}

export class SearchUnavailableError extends Error {}

export async function webSearch(
  query: string,
  opts: { includeDomains?: string[]; maxResults?: number; rawContent?: boolean; timeoutMs?: number } = {},
): Promise<SearchResult[]> {
  const key = process.env.TAVILY_API_KEY;
  if (!key) throw new SearchUnavailableError("TAVILY_API_KEY is not set");
  const res = await fetch("https://api.tavily.com/search", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
    body: JSON.stringify({
      query: query.slice(0, 380),
      search_depth: "basic",
      max_results: opts.maxResults ?? 6,
      include_raw_content: opts.rawContent ? "markdown" : false,
      include_answer: false, // Tavily's own AI answer is never used as a source
      ...(opts.includeDomains?.length ? { include_domains: opts.includeDomains } : {}),
    }),
    signal: AbortSignal.timeout(opts.timeoutMs ?? 15_000),
  });
  if (res.status === 429 || res.status === 432 || res.status === 433) {
    throw new SearchUnavailableError(`Search limit reached (HTTP ${res.status})`);
  }
  if (!res.ok) throw new Error(`Search failed (HTTP ${res.status})`);
  const json = (await res.json()) as {
    results?: { url: string; title?: string; content?: string; raw_content?: string | null }[];
  };
  return (json.results ?? []).map((r) => ({
    url: r.url,
    title: r.title ?? r.url,
    snippet: r.content ?? "",
    rawContent: r.raw_content ?? null,
  }));
}
