import { CHAT_DAILY_LIMIT, CHAT_MAX_CHARS, CHAT_MAX_TURNS } from "@/lib/config";

export { CHAT_MAX_CHARS, CHAT_MAX_TURNS };
export const DAILY_LIMIT = Number.isFinite(Number(CHAT_DAILY_LIMIT)) && Number(CHAT_DAILY_LIMIT) > 0 ? Number(CHAT_DAILY_LIMIT) : 0;
const counters = new Map<string,{ day:string; count:number }>();

export function rateLimit(ip:string) {
  if (!DAILY_LIMIT) return { allowed:true, remaining:Infinity };
  const day = new Date().toISOString().slice(0,10);
  const current = counters.get(ip);
  if (!current || current.day !== day) {
    counters.set(ip,{day,count:1});
    return {allowed:true,remaining:DAILY_LIMIT-1};
  }
  if (current.count >= DAILY_LIMIT) return {allowed:false,remaining:0};
  current.count++;
  return {allowed:true,remaining:DAILY_LIMIT-current.count};
}
