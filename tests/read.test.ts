import { afterEach, describe, expect, it, vi } from "vitest";
import { htmlToText, looksReadable, movedTo, readPage } from "@/lib/research/read";

describe("htmlToText", () => {
  it("decodes numeric, hex and named entities", () => {
    const { text } = htmlToText("<p>It&#x27;s &quot;fine&quot; &amp; done&#39;s &lt;ok&gt;</p>");
    expect(text).toBe(`It's "fine" & done's <ok>`);
  });
  it("does not double-decode escaped entities", () => {
    expect(htmlToText("<p>&amp;lt;b&amp;gt;</p>").text).toBe("&lt;b&gt;");
  });
  it("drops empty list items", () => {
    expect(htmlToText("<ul><li></li><li>Real</li></ul>").text).toBe("- Real");
  });
});

/** Answers every request with `status` (and a Location header when given), so tests never touch the network. */
function stubFetch(status: number, location?: string) {
  vi.stubGlobal("fetch", vi.fn(async () => new Response(null, { status, headers: location ? { location } : {} })));
}
afterEach(() => vi.unstubAllGlobals());

describe("pages that are not really the page", () => {
  const body = "To create an OAuth app, open the developer portal and register a redirect URI. ".repeat(12);

  it("treats a bot check as unreadable", () => {
    expect(looksReadable(body, "Just a moment...")).toBe(false);
    expect(looksReadable(`Warning: This page maybe requiring CAPTCHA, please make sure you are authorized.\n${body}`)).toBe(false);
    expect(looksReadable(body, "OAuth 2.0 — Xero Developer")).toBe(true);
  });

  it("uses the page's own heading when the search title is just a site name", async () => {
    stubFetch(200);
    const r = await readPage("https://devblog.xero.com/oauth-2-ruby", { searchText: `# **Xero OAuth 2.0 with Ruby**\n${body}`, searchTitle: "Medium" });
    expect(r.title).toBe("Xero OAuth 2.0 with Ruby");
    const kept = await readPage("https://developer.xero.com/docs", { searchText: body, searchTitle: "OAuth 2.0 — Xero Developer" });
    expect(kept.title).toBe("OAuth 2.0 — Xero Developer");
  });
});

describe("search copies of pages that have moved or gone", () => {
  const url = "https://developer.spotify.com/documentation/web-api/concepts/quota-modes";
  it("follows a page that moved to a new address", async () => {
    stubFetch(308, "/personal/documentation/web-api/concepts/rate-limits-personal");
    expect(await movedTo(url, 1000)).toBe("https://developer.spotify.com/personal/documentation/web-api/concepts/rate-limits-personal");
  });
  it("treats a removed page as gone", async () => {
    stubFetch(404);
    expect(await movedTo(url, 1000)).toBeNull();
    const r = await readPage(url, { searchText: "Newly-created apps begin in development mode. ".repeat(20) });
    expect(r.ok).toBe(false);
    expect(r.error).toBe("page no longer exists");
  });
  it("ignores a redirect to the same page (http to https, trailing slash)", async () => {
    stubFetch(301, "https://developer.spotify.com/documentation/web-api/concepts/quota-modes/");
    expect(await movedTo(url, 1000)).toBeUndefined();
    stubFetch(200);
    expect(await movedTo(url, 1000)).toBeUndefined();
  });
});
