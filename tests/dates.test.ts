import { describe, expect, it } from "vitest";
import { dateFromHtml, dateFromText, dateFromUrl, isBlogPost, isOld } from "@/lib/research/dates";
import { buildEvidence } from "@/lib/pipeline/gather";
import { identifiedAs } from "@/lib/pipeline/run";
import type { Identity } from "@/lib/llm/prompts";
import type { PageRead } from "@/lib/research/read";

const identity: Identity = {
  isSoftwareProduct: true,
  ambiguous: false,
  candidates: [
    { name: "Xero", domain: "xero.com", description: "accounting software" },
    { name: "Xero Practice Manager", domain: "https://www.xero.com/practice", description: "practice management for accountants" },
  ],
  productName: "Xero",
  productDescription: "accounting software",
  providerName: "Xero",
  providerDomain: "xero.com",
  docsDomains: [],
  likelyAuth: "oauth2",
  searchQueries: [],
  docUrls: [],
};

describe("spotting blog posts", () => {
  it("tells blog posts from docs", () => {
    expect(isBlogPost("https://devblog.xero.com/xero-oauth-2-with-ruby-313a6ea37989")).toBe(true);
    expect(isBlogPost("https://www.inboxledger.app/blog/integrate-with-xero")).toBe(true);
    expect(isBlogPost("https://medium.com/@someone/oauth")).toBe(true);
    expect(isBlogPost("https://developer.xero.com/documentation/guides/oauth2/overview")).toBe(false);
    expect(isBlogPost("https://help.example.com/hc/en-us/articles/123")).toBe(false);
  });
});

describe("reading a page's date", () => {
  it("from the address", () => {
    expect(dateFromUrl("https://example.com/blog/2019/05/14/oauth")).toBe("2019-05-14");
    expect(dateFromUrl("https://example.com/2021/03/oauth")).toBe("2021-03-01");
    expect(dateFromUrl("https://example.com/docs/oauth")).toBeNull();
  });

  it("from the top of the text, in the common formats", () => {
    expect(dateFromText("# OAuth with Ruby\nJenks Guo · 4 min read · Mar 3, 2019\nXero API support...")).toBe("2019-03-03");
    expect(dateFromText("[Edited to update the deadline to 30 September 2021] OAuth is...")).toBe("2021-09-30");
    expect(dateFromText("Posted 2020-11-02 by the team")).toBe("2020-11-02");
    expect(dateFromText("No date here at all.")).toBeNull();
  });

  it("from the HTML tags, preferring the newest (an update)", () => {
    const html = `<meta property="article:published_time" content="2019-03-03T10:00:00Z"><meta content="2025-06-01" name="dateModified">`;
    expect(dateFromHtml(html)).toBe("2025-06-01");
    expect(dateFromHtml(`<script type="application/ld+json">{"datePublished":"2020-01-15T08:00:00Z"}</script>`)).toBe("2020-01-15");
    expect(dateFromHtml("<html><title>x</title></html>")).toBeNull();
  });

  it("calls a page old after two years", () => {
    const now = new Date("2026-12-10T00:00:00Z");
    expect(isOld("2019-03-03", now)).toBe(true);
    expect(isOld("2025-01-01", now)).toBe(false);
  });
});

describe("old blog posts in the evidence", () => {
  const text = (topic: string) => `${topic}\n\n${"To create an OAuth app, open the developer portal and register a redirect URI. ".repeat(12)}`;
  const page = (url: string, body: string): PageRead => ({ url, title: url, text: body, via: "search", ok: true });
  const now = new Date("2026-12-10T00:00:00Z");
  const oldPost = page("https://devblog.xero.com/oauth-2-ruby", text("Jenks Guo · Mar 3, 2019"));
  const docs = ["a", "b", "c"].map((p) => page(`https://developer.xero.com/documentation/${p}`, text(`Docs ${p}`)));

  it("skips them when there are enough other pages, and says so", () => {
    const logs: string[] = [];
    const ev = buildEvidence(identity, [oldPost, ...docs], [], undefined, (m) => logs.push(m), now);
    expect(ev.sources.map((s) => s.url)).not.toContain(oldPost.url);
    expect(logs[0]).toContain("Skipped 1 blog post from 2019");
  });

  it("keeps them, dated, when they are nearly all we found", () => {
    const ev = buildEvidence(identity, [oldPost, docs[0]], [], undefined, undefined, now);
    expect(ev.sources.find((s) => s.url === oldPost.url)?.publishedOn).toBe("2019-03-03");
  });
});

describe("which app the agent picked", () => {
  it("keeps the other matches, with clean domains, for 'Not the app you meant?'", () => {
    const id = identifiedAs("  xero ", identity);
    expect(id.input).toBe("xero");
    expect(id.description).toBe("accounting software");
    expect(id.alternatives).toEqual([{ name: "Xero Practice Manager", domain: "xero.com", description: "practice management for accountants" }]);
  });
});

describe("visibleStages", () => {
  it("leaves out an empty stage marked not needed, and keeps one with steps or a review", async () => {
    const { visibleStages } = await import("@/lib/schema/guide");
    const stage = (n: number, status: string) => ({ stage: n, status, title: `S${n}`, outcome: "" });
    const g = {
      stages: [stage(1, "applies"), stage(2, "not_needed"), stage(3, "not_needed")],
      steps: [{ stage: 1 }, { stage: 2 }],
      gates: [{ stage: 3, kind: "none" }],
    } as unknown as Parameters<typeof visibleStages>[0];
    expect(visibleStages(g).map((s) => s.stage)).toEqual([1, 2]);
  });
});

describe("dedupeKey", () => {
  it("treats a page's .md twin and an English locale path as the same page", async () => {
    const { dedupeKey } = await import("@/lib/pipeline/gather");
    const page = "https://developer.spotify.com/business/documentation/web-api/concepts/authorization";
    expect(dedupeKey(`${page}.md`)).toBe(dedupeKey(page));
    expect(dedupeKey("https://community.spotify.com/forum/en/discussion/7385766/x")).toBe(dedupeKey("https://community.spotify.com/forum/discussion/7385766/x"));
    expect(dedupeKey("https://example.com/js/app")).not.toBe(dedupeKey("https://example.com/app"));
  });
});
