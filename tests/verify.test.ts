import { describe, expect, it } from "vitest";
import { claimTerms, excerpt, normalize, numberSupported, numbersIn, quoteFound, waitSupported } from "@/lib/evidence/verify";

describe("quoteFound", () => {
  const page = "## App review\n\nThe review can take **up to 10 business days**. Apps that request “restricted” scopes need a security assessment.";

  it("finds a quote despite markdown, curly quotes and extra spaces", () => {
    expect(quoteFound(page, "The review can take up to 10 business days.")).toBe(true);
    expect(quoteFound(page, 'Apps that request "restricted"   scopes')).toBe(true);
  });

  it("rejects a quote that is not on the page", () => {
    expect(quoteFound(page, "The review can take up to 5 business days.")).toBe(false);
  });

  it("rejects quotes too short to mean anything", () => {
    expect(quoteFound(page, "the")).toBe(false);
  });

  it("normalises dashes and markdown links", () => {
    expect(normalize("See [the docs](https://x.y) — now")).toBe("see the docs - now");
  });
});

describe("numbersIn / numberSupported", () => {
  it("reads digits, thousands separators, k suffixes, money and number words", () => {
    const n = numbersIn("Up to 1,000 users, $540 a year, 10k calls, and six weeks");
    expect([...n]).toEqual(expect.arrayContaining([1000, 540, 10000, 6]));
  });

  it("only supports numbers that appear in the evidence", () => {
    expect(numberSupported(10, ["Review takes up to 10 business days."])).toBe(true);
    expect(numberSupported(14, ["Review takes up to 10 business days."])).toBe(false);
  });
});

describe("waitSupported", () => {
  it("needs the unit next to the number", () => {
    // The DocuSign case: the page said hours, the writer said business days.
    expect(waitSupported(48, "business_days", ["We usually reply within 48 hours."])).toBe(false);
    expect(waitSupported(10, "business_days", ["Review takes up to 10 business days."])).toBe(true);
  });

  it("reads ranges and number words", () => {
    expect(waitSupported(2, "weeks", ["Expect 2-3 weeks for review."])).toBe(true);
    expect(waitSupported(3, "weeks", ["Expect 2-3 weeks for review."])).toBe(true);
    expect(waitSupported(4, "weeks", ["It takes four to eight weeks."])).toBe(true);
  });

  it("does not match a number inside a bigger one", () => {
    expect(waitSupported(4, "days", ["Version 14 days ago was 1.4 days late"])).toBe(false);
  });
});

describe("excerpt", () => {
  it("keeps the part of long text around the first keyword", () => {
    const long = `${"filler ".repeat(200)}the review takes 6 weeks ${"more ".repeat(200)}`;
    const e = excerpt(long, ["review"], 120);
    expect(e).toContain("review takes 6 weeks");
    expect(e.length).toBeLessThanOrEqual(122);
  });

  it("picks the window matching the most words of the claim, not the start of the page", () => {
    // Shaped like the Xero blog post: site boilerplate first, the steps the claim describes later.
    const page = `Join Medium for free to get updates from this writer. ${"Unrelated intro text. ".repeat(30)}Step 1: Login to the developer portal and click New app. Step 2: Enter your app name, company url, privacy policy url, and redirect URI. ${"More text. ".repeat(40)}`;
    const claim = "Create a new app: Log in to the developer portal, click New app, enter your app name, company url, privacy policy url, and redirect URI.";
    const e = excerpt(page, claimTerms(claim), 200);
    expect(e).toContain("privacy policy url, and redirect URI");
    expect(e).not.toContain("Join Medium");
  });

  it("claimTerms keeps long words and multi-digit numbers only", () => {
    expect(claimTerms("Limited to 25 concurrent connections in 4 weeks")).toEqual(["limited", "25", "concurrent", "connections"]);
  });
});
