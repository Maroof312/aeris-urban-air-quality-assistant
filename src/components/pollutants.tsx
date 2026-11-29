import type { PollutantName, PollutantReading } from "@/lib/types";
const order: PollutantName[] = [
  "pm2_5",
  "pm10",
  "no2",
  "o3",
  "so2",
  "co",
  "nh3",
];
export function Pollutants({
  data,
}: {
  data: Record<PollutantName, PollutantReading>;
}) {
  return (
    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
      {order.map((k) => {
        const p = data[k];
        return (
          <div key={k} className="rounded-xl border border-[var(--border)] p-4">
            <div className="flex justify-between">
              <span className="text-sm muted">{p.label}</span>
              <span className="text-xs muted">{p.unit}</span>
            </div>
            <div className="mt-2 text-xl font-bold value">
              {p.reported && p.value != null ? p.value : "Not reported"}
            </div>
            <div
              aria-hidden="true"
              className="mt-3 h-1.5 rounded-full bg-white/5 overflow-hidden"
            >
              <div
                className="h-full bg-emerald-400/60"
                style={{
                  width:
                    p.value == null ? "0%" : `${Math.min(100, p.value / 3)}%`,
                }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
