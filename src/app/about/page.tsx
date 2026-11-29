export default function AboutPage() {
  return (
    <div className="content">
      <div className="max-w-4xl">
        <div className="card p-6">
          <div className="label">About AERIS</div>
          <h1 className="text-3xl font-bold mt-1">
            Air intelligence grounded in live data and explicit rules
          </h1>
          <div className="space-y-7 mt-7 leading-7">
            <section>
              <h2 className="font-semibold text-xl">Mission</h2>
              <p className="muted">
                AERIS turns current air-quality information into practical
                exposure-reduction, indoor-air and lower-emission planning
                guidance.
              </p>
            </section>
            <section>
              <h2 className="font-semibold text-xl">Data</h2>
              <p className="muted">
                Open-Meteo provides modelled CAMS-based air-quality estimates
                and weather data. WAQI can provide a nearby station reading when
                configured. Sources are kept separate and never averaged
                together.
              </p>
            </section>
            <section>
              <h2 className="font-semibold text-xl">AQI methodology</h2>
              <p className="muted">
                US EPA AQI is taken directly from Open-Meteo when available.
                CPCB is computed by AERIS from hourly pollutant data and may
                differ from an official CPCB station value. CPCB breakpoint
                table requires final verification against the official CPCB
                National AQI document before submission.
              </p>
            </section>
            <section>
              <h2 className="font-semibold text-xl">AI</h2>
              <p className="muted">
                Google Gemini is used at runtime for grounded chat and planner
                generation when configured. Deterministic server-side facts are
                computed first and the model is instructed not to contradict
                them. AI is not used as a substitute for live AQI retrieval.
              </p>
            </section>
            <section>
              <h2 className="font-semibold text-xl">Privacy & health</h2>
              <p className="muted">
                No accounts are required. Session chat history is browser-side.
                Server logs should not contain message content, coordinates or
                IP addresses. AERIS provides general information, not diagnosis
                or individualized medical advice. Severe symptoms require
                appropriate urgent medical care.
              </p>
            </section>
            <section>
              <h2 className="font-semibold text-xl">Attribution</h2>
              <p className="muted">
                Weather and air data by Open-Meteo.com (CC BY 4.0). Air quality
                data by the World Air Quality Index Project (waqi.info).
              </p>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
