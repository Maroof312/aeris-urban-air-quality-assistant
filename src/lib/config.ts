export const STALE_AFTER_MS = 3 * 60 * 60 * 1000;
export const FETCH_TIMEOUT_MS = 7000;
export const CHAT_MAX_CHARS = 1000;
export const CHAT_MAX_TURNS = 10;
export const CHAT_MAX_TOKENS = 700;
export const CHAT_DAILY_LIMIT = Number(process.env.CHAT_DAILY_LIMIT || 0);
export const DEFAULT_LAT = 28.6139;
export const DEFAULT_LON = 77.209;
export const DEFAULT_LOCATION = "Delhi";
export const CPCB_DOC_NOTE =
  "TODO-VERIFY against the official CPCB National Air Quality Index document before final submission.";
export const AIRNOW_SOURCE = "https://www.airnow.gov/aqi/";
