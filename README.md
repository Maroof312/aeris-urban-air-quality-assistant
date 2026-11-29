# AERIS — Urban Air Intelligence

AERIS is a GenAI-powered assistant for families and communities navigating severe winter smog and urban air pollution. It combines live upstream air-quality/weather data, deterministic safety logic, and Anthropic Claude for grounded conversational guidance and planning.

## Challenge alignment
- Location-aware AQI dashboard with source, standard, timestamp and stale status.
- Global live station map through the World Air Quality Index (WAQI) Maplet.
- AI assistant available from every page through a persistent floating control.
- Daily routine and indoor-air planning grounded in server-fetched conditions.
- No fake AQI, fake stations, or invented live readings.
- Accessibility, security headers, bounded inputs, validation, timeout handling and tests.

## Data sources
Open-Meteo supplies modelled CAMS air-quality/weather data. It provides global CAMS air-quality forecasts with global and European coverage. Open-Meteo US AQI is used directly for the US EPA display; AERIS does not recompute it. CPCB is computed by AERIS from available hourly model data and is clearly labelled as such. citeturn342748search0turn342748search1

WAQI supplies measured station AQI and the global live map. Its programmatic API supports stations within map latitude/longitude bounds and requires a token; the Maplet provides a ready-made live map with attribution. citeturn153187search0turn153187search5turn153187search13

Attribution: “Weather and air data by Open-Meteo.com (CC BY 4.0)” and “Air quality data by the World Air Quality Index Project (waqi.info)”.

## AI
Anthropic Claude is used at runtime for the AERIS assistant and planner when `ANTHROPIC_API_KEY` and `ANTHROPIC_MODEL` are configured. The server fetches fresh AQI/weather context and computes deterministic facts before calling Claude. Without the Anthropic configuration, the assistant honestly reports that it is not configured; planner fallback remains rule-based and labelled.

Claude was also used during development to help write code. Open-Meteo and WAQI are data services, not GenAI services.

## Run locally
```powershell
npm install
npm run typecheck
npm run lint
npm test
npm run dev
```
Open `http://localhost:3000`.

## Environment
Copy `.env.example` to `.env.local`:
```env
ANTHROPIC_API_KEY=
ANTHROPIC_MODEL=
WAQI_API_TOKEN=
CHAT_DAILY_LIMIT=50
NEXT_PUBLIC_APP_URL=http://localhost:3000
```
Do not commit `.env.local`.

## Global map
AERIS uses the WAQI Maplet on Explore AQI. It is a live interactive map rather than a static screenshot, and WAQI documents that the map can be embedded on websites. citeturn153187search13

## Privacy and safety
No account is required. Chat history is session-only in the browser. Server logs should contain only error class/route/status, not messages, coordinates or IP addresses. AERIS provides general information rather than diagnosis or individualized medical advice. Severe symptoms such as chest pain, severe breathlessness or fainting require urgent medical attention.

## Repository rules
Keep the public repository under 10 MB, use exactly one `main` branch, never commit secrets, and run `npm run check:repo` before each commit. Do not commit `node_modules`, `.next`, caches, coverage, build output or `.env.local`.
