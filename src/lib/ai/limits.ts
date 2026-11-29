import { CHAT_DAILY_LIMIT, CHAT_MAX_CHARS, CHAT_MAX_TURNS } from "@/lib/config";

export { CHAT_MAX_CHARS, CHAT_MAX_TURNS };

/** Requests per client per UTC day. 0 means unlimited. */
export const DAILY_LIMIT =
  Number.isFinite(Number(CHAT_DAILY_LIMIT)) && Number(CHAT_DAILY_LIMIT) > 0
    ? Number(CHAT_DAILY_LIMIT)
    : 0;

/*
 * Best-effort limiter: counters live in this server instance's memory, so on
 * serverless hosting they reset on cold starts and are not shared between
 * instances. It slows abuse; it is not a hard guarantee.
 */
const counters = new Map<string, { day: string; count: number }>();
const MAX_TRACKED_CLIENTS = 5000;

export function clientIp(req: Request): string {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
}

export function rateLimit(key: string) {
  if (!DAILY_LIMIT) return { allowed: true, remaining: Infinity };

  const day = new Date().toISOString().slice(0, 10);

  if (counters.size > MAX_TRACKED_CLIENTS) {
    for (const [trackedKey, entry] of counters) {
      if (entry.day !== day) counters.delete(trackedKey);
    }
  }

  const current = counters.get(key);
  if (!current || current.day !== day) {
    counters.set(key, { day, count: 1 });
    return { allowed: true, remaining: DAILY_LIMIT - 1 };
  }

  if (current.count >= DAILY_LIMIT) return { allowed: false, remaining: 0 };

  current.count++;
  return { allowed: true, remaining: DAILY_LIMIT - current.count };
}
