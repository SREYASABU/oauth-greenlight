import { describe, expect, it } from "vitest";
import { classifyPublisher, isSafePublicUrl, parseUserInput, registrableDomain, slugify } from "@/lib/research/urls";

describe("isSafePublicUrl", () => {
  it("allows normal public https pages", () => {
    expect(isSafePublicUrl("https://docs.github.com/en/apps")).toBe(true);
  });
  it.each([
    "http://example.com",
    "https://127.0.0.1/admin",
    "https://169.254.169.254/latest/meta-data",
    "https://localhost/x",
    "https://[::1]/x",
    "https://user:pass@example.com",
    "https://example.com:8443/x",
    "https://intranet/x",
    "not a url",
  ])("blocks %s", (url) => {
    expect(isSafePublicUrl(url)).toBe(false);
  });
});

describe("registrableDomain", () => {
  it("strips subdomains, keeping two-part country endings", () => {
    expect(registrableDomain("docs.github.com")).toBe("github.com");
    expect(registrableDomain("api.example.co.uk")).toBe("example.co.uk");
  });
});

describe("classifyPublisher", () => {
  it("treats the provider's sites and known aliases as official", () => {
    expect(classifyPublisher("https://docs.slack.dev/distribution", "slack.com")).toBe("official");
    expect(classifyPublisher("https://support.google.com/cloud/answer/1", "google.com")).toBe("official");
    expect(classifyPublisher("https://learn.microsoft.com/en-us/linkedin/shared/authentication", "linkedin.com")).toBe("official");
  });
  it("treats community forums and other sites as third party", () => {
    expect(classifyPublisher("https://discuss.google.dev/t/123", "google.com")).toBe("third_party");
    expect(classifyPublisher("https://devforum.zoom.us/t/1", "zoom.us")).toBe("third_party");
    expect(classifyPublisher("https://learn.microsoft.com/en-us/azure", "linkedin.com")).toBe("third_party");
    expect(classifyPublisher("https://nango.dev/docs/google", "google.com")).toBe("third_party");
  });
});

describe("parseUserInput", () => {
  it("pins the domain when a website is given", () => {
    expect(parseUserInput("https://www.shopify.com/partners")).toEqual({ query: "shopify", domain: "shopify.com" });
    expect(parseUserInput("xero.com")).toEqual({ query: "xero", domain: "xero.com" });
  });
  it("keeps plain names as the query", () => {
    expect(parseUserInput("  Google   Calendar ")).toEqual({ query: "Google Calendar", domain: null });
  });
});

describe("slugify", () => {
  it("makes URL-safe slugs", () => {
    expect(slugify("Google Calendar (Workspace)")).toBe("google-calendar-workspace");
    expect(slugify("!!!")).toBe("app");
  });
});
