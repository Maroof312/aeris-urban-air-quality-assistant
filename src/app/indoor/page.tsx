export default function IndoorPage() {
  return (
    <div className="content">
      <div className="card p-6">
        <div className="label">Indoor Air Quality</div>
        <h1 className="text-3xl font-bold mt-1">
          Keep indoor particles under control
        </h1>
        <p className="muted mt-3 max-w-3xl">
          Outdoor pollution is only part of the picture. Cooking, combustion,
          dust and smoke can raise indoor PM. Use a vented kitchen exhaust,
          reduce incense/candle/mosquito-coil smoke, avoid tobacco smoke
          indoors, and use filtration appropriate to the room and purifier CADR.
        </p>
        <div className="grid md:grid-cols-2 gap-4 mt-6">
          {[
            [
              "HEPA + CADR",
              "Choose a purifier with a suitable clean-air delivery rate for the room; keep filters maintained.",
            ],
            [
              "Kitchen exhaust",
              "Use a properly vented exhaust hood while cooking and afterward when practical.",
            ],
            [
              "Windows",
              "When outdoor AQI is high, keep windows closed where practical and use filtration/recirculation. Open when outdoor conditions are meaningfully better.",
            ],
            [
              "Dust",
              "Prefer damp dusting and avoid vigorous dry sweeping that resuspends particles.",
            ],
            [
              "Combustion",
              "Incense, candles, mosquito coils, chulha/solid-fuel smoke and tobacco can add indoor PM.",
            ],
            [
              "Smoke",
              "Prevent smoke from entering living areas and address the source rather than relying only on filtration.",
            ],
          ].map(([a, b]) => (
            <div className="card p-5" key={a}>
              <h2 className="font-semibold">{a}</h2>
              <p className="muted mt-2">{b}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
