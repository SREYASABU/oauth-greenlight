import { describe, expect, it } from "vitest";
import { coverage, scorePassage, selectPassages, splitPassages } from "@/lib/research/passages";

const page = [
  "# Distributing your app",
  "Some intro text about the platform that is long enough to keep as a passage in our splitter, yes indeed it is.",
  "## App review",
  "Before your app can be used by people outside your workspace, it must pass review. The review can take up to 10 business days. You need a privacy policy and a demo video.",
  "## Unrelated",
  "Our company was founded in a garage and loves dogs. This paragraph is long enough to be kept but says nothing useful at all.",
].join("\n\n");

describe("passages", () => {
  it("splits pages and remembers the heading above each passage", () => {
    const parts = splitPassages(page, "s1");
    const review = parts.find((p) => p.text.includes("10 business days"));
    expect(review?.heading).toBe("App review");
  });

  it("scores passages that answer guide questions above unrelated ones", () => {
    const scored = splitPassages(page, "s1").map((p) => scorePassage(p, true));
    const review = scored.find((p) => p.text.includes("10 business days"))!;
    const dogs = scored.find((p) => p.text.includes("dogs"))!;
    expect(review.score).toBeGreaterThan(dogs.score);
    expect(review.questions).toEqual(expect.arrayContaining(["review", "timeline", "requirements"]));
  });

  it("numbers selected passages and drops ones with no relevance", () => {
    const selected = selectPassages(splitPassages(page, "s1").map((p) => scorePassage(p, false)));
    expect(selected[0].id).toBe("p1");
    expect(selected.some((p) => p.text.includes("dogs"))).toBe(false);
    expect(coverage(selected).timeline).toBeGreaterThan(0);
  });
});
