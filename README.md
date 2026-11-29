# AERIS: Your Personal Air Intelligence Assistant

*Breathe smarter. Live healthier.*

AERIS is a GenAI-powered assistant for families and communities dealing with severe winter smog and urban air pollution. It combines live air-quality and weather data, a deterministic safety rule engine, and a Gemini-powered assistant that explains what the data means for your day.

## Chosen vertical

Hack2Skill Virtual Prompt Wars, **Challenge 6: Urban Air Quality Assistant**. The brief asks for a GenAI assistant that suggests low-emission daily routines, indoor air-quality hacks and sustainable alternatives tailored to location and lifestyle, and explains the direct impact of those choices.

## Approach and logic

Rules decide the facts; the AI writes and explains inside them.

1. The browser sends only a question or form inputs, coordinates, a location name and optional preferences.
2. The **server** re-fetches AQI and weather for those coordinates. The browser is never trusted as the source of live data.
3. A deterministic engine (`src/lib/api/context.ts`, `src/lib/aqi`) computes the category, whether outdoor exercise is discouraged, whether windows should stay shut, and whether a lower-pollution window exists in the forecast.
4. Gemini receives those facts as labelled data and must not contradict them. The system prompt is sent in the system role; user text and live data are labelled as data, not instructions.
5. Planner output is validated with zod, then post-checked in code (for example, outdoor-exercise items are removed when data is stale or exercise is discouraged). On failure it falls back to a rule-based plan, and the response says whether it was AI-generated.

Stale data (older than 3 hours) is flagged and never used for "good time to go out" advice. Missing pollutants are shown as not reported, never as 0.

## How it works

- **Dashboard:** AQI value, category, standard, source and timestamp, pollutant cards, weather, trend.
- **Assistant:** a floating chat available on every page, streamed from `/api/chat`.
- **Daily Planner:** routine or indoor plans from `/api/plan` for your current location, using the household and commute you choose.
- **Indoor Air:** fixed indoor air-quality guidance.
- **Explore:** search other locations and a station map.
- **My Impact:** a self-reported log of daily actions, saved only in the browser. It shows counts, not estimated savings.
- **About:** methodology, sources and limitations.

## Data sources and attribution

- **Open-Meteo Air Quality and Weather:** modelled estimates (CAMS), not station measurements. Its US AQI is used as supplied and is not recomputed. Attribution: "Weather and air data by Open-Meteo.com (CC BY 4.0)".
- **WAQI (optional, `WAQI_API_TOKEN`):** measured data from the nearest station. Attribution: "Air quality data by the World Air Quality Index Project (waqi.info)". Without a token AERIS uses Open-Meteo only.
- **OpenAQ (optional, `OPENAQ_API_KEY`):** PM2.5 station readings for the Explore map. AERIS converts each latest reading to an estimated US EPA AQI for display (not an official AQI). Readings over 3 hours old are shown in grey and marked stale.
- **Map tiles:** OpenStreetMap contributors.

## AQI methodology

- **US EPA** is the default scale.
- **WAQI** per-pollutant figures are AQI sub-indices and are labelled as such, not as concentrations.
- **India CPCB** AQI is not supplied by any API, so AERIS computes it from hourly modelled data: sub-index per pollutant by linear interpolation, overall value is the maximum sub-index, at least 3 pollutants including PM2.5 or PM10, and at least 16 valid hours per pollutant. It uses the 24 hours ending at the current hour (never forecast hours). O3 and CO use the highest 8-hour running average within that window; an 8-hour window needs at least 6 valid hours (an AERIS assumption). It may differ from official CPCB station values.
- Numbers are never relabelled between scales.

## GenAI services used and where

- **Google Gemini API** (`@google/generative-ai`, model set by `GEMINI_MODEL`) at runtime for the assistant chat and the planner, grounded in live data and the rule engine. All provider code is in `src/lib/ai/provider.ts` so it can be swapped.
- **Claude chat** was used during development to help write the code.
- Open-Meteo, WAQI and OpenAQ are data services, not GenAI.

Without `GEMINI_API_KEY` the assistant says it is not configured and the planner returns the rule-based plan. There are no canned fake AI replies.

## Stack

Next.js (App Router), React, TypeScript (strict), Tailwind CSS, Recharts, Leaflet, zod, Vitest.

## Run locally

```powershell
npm install
copy .env.example .env.local   # then fill in your keys
npm run typecheck
npm run lint
npm test
npm run dev
```

Open http://localhost:3000.

## Environment variables

See `.env.example`. `CHAT_DAILY_LIMIT` is a count of assistant/planner **requests per client per day**, not a token limit. Output length is capped in code (`CHAT_MAX_TOKENS` in `src/lib/config.ts`).

## Testing

`npm test` runs Vitest tests for the US EPA and CPCB calculations, staleness, the lower-pollution window, upstream response validation, the chat route (including prompt-delimiter stripping), the impact log, and plan validation and post-checks.

## Deployment

Deploy on Vercel with the environment variables above. Live URL: TODO.

## Assumptions and limitations

- Open-Meteo values are modelled estimates and can differ from nearby station readings.
- The CPCB breakpoint table and its handling of gaps between bands are marked TODO-VERIFY in `src/lib/aqi/cpcb.ts`.
- The in-memory rate limiter is best-effort and resets on serverless cold starts.
- Health text is general information, not medical advice. Severe symptoms such as chest pain, severe breathlessness or fainting need urgent medical care.
- My Impact is self-reported, stays in one browser and does not estimate exposure or emission savings.
- The lower-pollution window means 3 modelled hours in a row below the current AQI. It is unavailable when the current reading has no forecast (WAQI) or is stale.

## Security and privacy

No accounts. Chat history is session-only in the browser. API keys stay on the server. Inputs are validated with zod and bounded. Server logs record only error class and status, never messages, coordinates or IP addresses. Security headers are set in `next.config.ts`.

## Repository rules

Public repository, exactly one branch (`main`), under 10 MB, no secrets. Run `npm run check:repo` before each commit.
