/**
 * Where guides live.
 *  - Library guides: JSON files committed in src/data/library (reviewed by a person).
 *  - Live guides: Upstash Redis in production; a local .data/ folder when
 *    Redis is not configured (your own machine only).
 *
 * Each live run gets its own permanent link (e.g. /g/shopify-x7k2), so a guide
 * someone shared never changes underneath them. "latest:<app>" points at the
 * newest run for an app.
 */
import { promises as fs } from "node:fs";
import path from "node:path";
import { Redis } from "@upstash/redis";
import { GuideSchema, type Guide } from "@/lib/schema/guide";
import { libraryGuides } from "@/data/library";

const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
export const redis = url && token ? new Redis({ url, token }) : null;

const LOCAL_DIR = path.join(process.env.VERCEL ? "/tmp" : process.cwd(), ".data");
const RECENT_MAX = 30;

async function readLocal<T>(file: string): Promise<T | null> {
  try {
    return JSON.parse(await fs.readFile(path.join(LOCAL_DIR, file), "utf8")) as T;
  } catch {
    return null;
  }
}

async function writeLocal(file: string, value: unknown) {
  await fs.mkdir(path.dirname(path.join(LOCAL_DIR, file)), { recursive: true });
  await fs.writeFile(path.join(LOCAL_DIR, file), JSON.stringify(value, null, 2));
}

export function libraryGuide(slug: string): Guide | null {
  return libraryGuides.find((g) => g.slug === slug) ?? null;
}

export async function saveLiveGuide(guide: Guide): Promise<void> {
  // A raw-evidence page (the AI was over its free limit) is saved so its link works, but it
  // doesn't become the app's latest guide: the next visitor should get a fresh run, not this page.
  const isLatest = guide.meta.mode !== "evidence_only";
  if (redis) {
    await redis.set(`guide:${guide.slug}`, guide);
    if (isLatest) await redis.set(`latest:${guide.baseSlug}`, guide.slug);
    await redis.lrem("recent", 0, guide.slug);
    await redis.lpush("recent", guide.slug);
    await redis.ltrim("recent", 0, RECENT_MAX - 1);
    return;
  }
  await writeLocal(`guides/${guide.slug}.json`, guide);
  const index = (await readLocal<{ latest: Record<string, string>; recent: string[] }>("index.json")) ?? { latest: {}, recent: [] };
  if (isLatest) index.latest[guide.baseSlug] = guide.slug;
  index.recent = [guide.slug, ...index.recent.filter((s) => s !== guide.slug)].slice(0, RECENT_MAX);
  await writeLocal("index.json", index);
}

async function liveGuide(slug: string): Promise<Guide | null> {
  const raw = redis ? await redis.get<unknown>(`guide:${slug}`) : await readLocal<unknown>(`guides/${slug}.json`);
  if (!raw) return null;
  const parsed = GuideSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}

/** Library first, then saved live runs. */
export async function getGuide(slug: string): Promise<Guide | null> {
  if (!/^[a-z0-9-]{1,60}$/.test(slug)) return null;
  return libraryGuide(slug) ?? (await liveGuide(slug));
}

export async function latestLiveSlug(baseSlug: string): Promise<string | null> {
  if (redis) return (await redis.get<string>(`latest:${baseSlug}`)) ?? null;
  return (await readLocal<{ latest: Record<string, string> }>("index.json"))?.latest[baseSlug] ?? null;
}

export async function recentLiveGuides(limit = 8): Promise<Guide[]> {
  const slugs = redis
    ? await redis.lrange<string>("recent", 0, limit - 1)
    : ((await readLocal<{ recent: string[] }>("index.json"))?.recent ?? []).slice(0, limit);
  const guides = await Promise.all(slugs.map((s) => liveGuide(s)));
  return guides.filter((g): g is Guide => g !== null);
}
