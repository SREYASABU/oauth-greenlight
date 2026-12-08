/**
 * The order generateJson tries models in. Free-tier Flash models can be slow
 * for minutes at a time, so a run should reach a fast Lite model quickly
 * instead of waiting on every slow model in turn.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

const tried: string[] = [];
let slow = new Set<string>();

vi.mock("ai", async (importOriginal) => {
  const actual = await importOriginal<typeof import("ai")>();
  return {
    ...actual,
    generateText: vi.fn(async ({ model }: { model: { modelId: string } }) => {
      tried.push(model.modelId);
      if (slow.has(model.modelId)) {
        const err = new Error("The operation timed out.");
        err.name = "TimeoutError";
        throw err;
      }
      return { output: { ok: true } };
    }),
  };
});

const { generateJson } = await import("@/lib/llm/client");

// Each test uses its own model names: a model that times out is skipped for a while afterwards.
async function run(models: string, prefer?: "fast" | "best") {
  process.env.GEMINI_MODELS = models;
  return generateJson({ schema: z.object({ ok: z.boolean() }), instructions: "", prompt: () => "", timeoutMs: 10_000, prefer });
}

describe("generateJson model order", () => {
  beforeEach(() => {
    tried.length = 0;
    process.env.GOOGLE_GENERATIVE_AI_API_KEY = "test-key";
    delete process.env.GROQ_API_KEY;
  });

  it("'fast' tries the Lite models first", async () => {
    slow = new Set();
    const { model } = await run("a1-flash,a2-flash,a3-flash-lite", "fast");
    expect(model).toBe("a3-flash-lite");
    expect(tried).toEqual(["a3-flash-lite"]);
  });

  it("'best' drops to a Lite model after the first slow full model", async () => {
    slow = new Set(["b1-flash", "b2-flash"]);
    const { model } = await run("b1-flash,b2-flash,b3-flash-lite", "best");
    expect(model).toBe("b3-flash-lite");
    expect(tried).toEqual(["b1-flash", "b3-flash-lite"]);
  });

  it("without a preference, tries models in the listed order", async () => {
    slow = new Set(["c1-flash"]);
    const { model } = await run("c1-flash,c2-flash,c3-flash-lite");
    expect(model).toBe("c2-flash");
    expect(tried).toEqual(["c1-flash", "c2-flash"]);
  });

  it("skips a model that timed out recently", async () => {
    slow = new Set(["d1-flash"]);
    await run("d1-flash,d2-flash");
    tried.length = 0;
    slow = new Set();
    const { model } = await run("d1-flash,d2-flash");
    expect(model).toBe("d2-flash");
    expect(tried).toEqual(["d2-flash"]);
  });
});
