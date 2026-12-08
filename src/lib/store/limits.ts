/**
 * Protects the free AI and search quotas while reviewers try the site:
 *  - one live run at a time (a second visitor sees "waiting" instead of
 *    both runs failing on rate limits);
 *  - a daily cap for the whole site and a looser one per visitor.
 * Visitor IP addresses are hashed, never stored as-is.
 */
import { createHash, randomUUID } from "node:crypto";
import { redis } from "./guides";

const LOCK_KEY = "lock:run";
const LOCK_SECONDS = 290;
let localLock: { id: string; until: number } | null = null;
const localCounts = new Map<string, number>();

const today = () => new Date().toISOString().slice(0, 10);
const hashIp = (ip: string) => createHash("sha256").update(ip).digest("hex").slice(0, 16);

export async function acquireRunLock(): Promise<string | null> {
  const id = randomUUID();
  if (redis) {
    const ok = await redis.set(LOCK_KEY, id, { nx: true, ex: LOCK_SECONDS });
    return ok ? id : null;
  }
  if (localLock && localLock.until > Date.now()) return null;
  localLock = { id, until: Date.now() + LOCK_SECONDS * 1000 };
  return id;
}

export async function releaseRunLock(id: string): Promise<void> {
  if (redis) {
    if ((await redis.get<string>(LOCK_KEY)) === id) await redis.del(LOCK_KEY);
    return;
  }
  if (localLock?.id === id) localLock = null;
}

export async function checkAndCountRun(ip: string): Promise<{ ok: true } | { ok: false; reason: string }> {
  const dailyCap = Number(process.env.DAILY_RUN_CAP || 60);
  const ipCap = Number(process.env.PER_IP_DAILY_CAP || 15);
  const siteKey = `runs:${today()}`;
  const ipKey = `runs:${today()}:${hashIp(ip)}`;
  const [site, mine] = redis
    ? await Promise.all([redis.get<number>(siteKey), redis.get<number>(ipKey)])
    : [localCounts.get(siteKey) ?? 0, localCounts.get(ipKey) ?? 0];
  if ((site ?? 0) >= dailyCap) return { ok: false, reason: `The site has used today's ${dailyCap} live runs (free quota protection). Saved guides still work; live runs reset at midnight UTC.` };
  if ((mine ?? 0) >= ipCap) return { ok: false, reason: `You have used today's ${ipCap} live runs. Saved guides still work.` };
  if (redis) {
    await Promise.all([redis.incr(siteKey), redis.incr(ipKey)]);
    await Promise.all([redis.expire(siteKey, 172_800), redis.expire(ipKey, 172_800)]);
  } else {
    localCounts.set(siteKey, (site ?? 0) + 1);
    localCounts.set(ipKey, (mine ?? 0) + 1);
  }
  return { ok: true };
}
