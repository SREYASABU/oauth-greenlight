/**
 * One function for every AI call: generateJson().
 *
 * It tries free models in order (several Gemini models, then Groq as a
 * backup) and returns the first answer that matches the schema. A model
 * that hits its free limit is skipped for a while, so the next visitor does
 * not wait on it again.
 */
import { APICallError, generateText, NoObjectGeneratedError, Output } from "ai";
import { createGoogle } from "@ai-sdk/google";
import { createGroq } from "@ai-sdk/groq";
import type { z } from "zod";

export type ProviderName = "google" | "groq";
interface ModelChoice {
  provider: ProviderName;
  id: string;
}

/** Free Gemini models, best first. Override with GEMINI_MODELS in .env.local. */
// gemini-2.5-flash-lite was dropped on 2026-12-10: it answers "not available" (404) to this key.
const DEFAULT_GEMINI = "gemini-3.8-flash,gemini-3.6-flash,gemini-3.5-flash-lite,gemini-3.1-flash-lite";
const DEFAULT_GROQ = "openai/gpt-oss-120b";

export class NoModelAvailableError extends Error {}

/** model key -> time (ms) until which we skip it */
const coolingDown = new Map<string, number>();

export function modelChain(): ModelChoice[] {
  const chain: ModelChoice[] = [];
  if (process.env.GOOGLE_GENERATIVE_AI_API_KEY) {
    for (const id of (process.env.GEMINI_MODELS || DEFAULT_GEMINI).split(",").map((s) => s.trim()).filter(Boolean)) {
      chain.push({ provider: "google", id });
    }
  }
  if (process.env.GROQ_API_KEY) chain.push({ provider: "groq", id: process.env.GROQ_MODEL || DEFAULT_GROQ });
  return chain;
}

function languageModel(m: ModelChoice) {
  if (m.provider === "google") return createGoogle({ apiKey: process.env.GOOGLE_GENERATIVE_AI_API_KEY })(m.id);
  return createGroq({ apiKey: process.env.GROQ_API_KEY })(m.id);
}

type ProviderOptions = NonNullable<Parameters<typeof generateText>[0]["providerOptions"]>;

/** Keeps "thinking" short: faster answers and fewer tokens on free tiers. */
function providerOptions(m: ModelChoice): ProviderOptions {
  if (m.provider === "google") {
    return { google: { thinkingConfig: /gemini-2\./.test(m.id) ? { thinkingBudget: 0 } : { thinkingLevel: "low" } } };
  }
  return { groq: { reasoningEffort: "low" } };
}

function describeError(err: unknown): { message: string; cooldownMs: number } {
  if (APICallError.isInstance(err)) {
    const status = err.statusCode ?? 0;
    if (status === 429) return { message: "free limit reached", cooldownMs: 10 * 60_000 };
    if (status === 404) return { message: "model not available to this key", cooldownMs: 60 * 60_000 };
    if (status >= 500) return { message: `provider error ${status}`, cooldownMs: 60_000 };
    if (status === 400 || status === 413) return { message: `request rejected (${status})`, cooldownMs: 0 };
    return { message: `HTTP ${status}`, cooldownMs: 60_000 };
  }
  if (NoObjectGeneratedError.isInstance(err)) return { message: "answer did not match the guide format", cooldownMs: 0 };
  // Free-tier models slow down under load; skip a slow one for a while so the next visitor does not wait on it too.
  if (err instanceof Error && /abort|timeout/i.test(err.name + err.message)) return { message: "timed out", cooldownMs: 5 * 60_000 };
  return { message: err instanceof Error ? err.message.slice(0, 120) : "unknown error", cooldownMs: 0 };
}

export async function generateJson<T>(opts: {
  schema: z.ZodType<T>;
  instructions: string;
  /** The prompt can be shorter for Groq, whose free tier allows fewer tokens per minute. */
  prompt: (provider: ProviderName) => string;
  timeoutMs: number;
  /** Absolute time (ms) after which no new attempt starts. */
  deadline?: number;
  /**
   * "fast" tries the Lite models first: for small calls where speed matters more than depth.
   * "best" tries the full models first, but after one of them fails it moves the Lite models up,
   * because on free tiers one slow full model usually means the others are slow too.
   */
  prefer?: "fast" | "best";
  onAttempt?: (message: string) => void;
}): Promise<{ output: T; model: string }> {
  const chain = modelChain();
  if (chain.length === 0) throw new NoModelAvailableError("No AI key is set (GOOGLE_GENERATIVE_AI_API_KEY or GROQ_API_KEY).");
  const isLite = (m: ModelChoice) => /lite/.test(m.id);
  const liteFirst = (list: ModelChoice[]) => [...list.filter(isLite), ...list.filter((m) => !isLite(m))];
  const queue = opts.prefer === "fast" ? liteFirst(chain) : [...chain];
  const failures: string[] = [];
  while (queue.length > 0) {
    const m = queue.shift()!;
    const key = `${m.provider}:${m.id}`;
    if ((coolingDown.get(key) ?? 0) > Date.now()) {
      failures.push(`${m.id}: resting after hitting its limit`);
      continue;
    }
    const remaining = opts.deadline ? opts.deadline - Date.now() : opts.timeoutMs;
    if (remaining < 8_000) break;
    opts.onAttempt?.(`Asking ${m.id}…`);
    try {
      const result = await generateText({
        model: languageModel(m),
        instructions: opts.instructions,
        prompt: opts.prompt(m.provider),
        output: Output.object({ schema: opts.schema }),
        maxRetries: 0,
        timeout: Math.min(opts.timeoutMs, remaining),
        providerOptions: providerOptions(m),
      });
      return { output: result.output as T, model: m.id };
    } catch (err) {
      const { message, cooldownMs } = describeError(err);
      if (cooldownMs) coolingDown.set(key, Date.now() + cooldownMs);
      failures.push(`${m.id}: ${message}`);
      const toLite = opts.prefer === "best" && !isLite(m) && cooldownMs > 0 && queue.some(isLite);
      if (toLite) queue.splice(0, queue.length, ...liteFirst(queue));
      opts.onAttempt?.(`${m.id} failed (${message}); trying ${toLite ? "a faster model" : "the next model"}.`);
    }
  }
  throw new NoModelAvailableError(`All AI models failed — ${failures.join("; ")}`);
}
