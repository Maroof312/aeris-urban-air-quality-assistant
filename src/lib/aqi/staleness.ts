import { STALE_AFTER_MS } from "@/lib/config";
export function isStale(measuredAt: string | null, now = Date.now()): boolean {
  if (!measuredAt) return true;
  const t = Date.parse(measuredAt);
  return !Number.isFinite(t) || now - t > STALE_AFTER_MS;
}
