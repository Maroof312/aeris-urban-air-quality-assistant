import { Baby, Check, HardHat, HeartPulse, ShieldAlert, TriangleAlert, User } from "lucide-react";
import { formatHour, type ProfileId } from "@/lib/exposure/model";
import { VERDICT_LABEL, type FamilyRow } from "@/lib/insights/family";

const ICONS: Record<ProfileId, typeof User> = {
  adult: User,
  child: Baby,
  elder: HeartPulse,
  worker: HardHat,
};

/* State is carried by icon and words as well as colour. */
const VERDICT_ICON = { go: Check, limit: TriangleAlert, avoid: ShieldAlert } as const;

export function FamilyBoard({ rows }: { rows: FamilyRow[] }) {
  if (rows.length === 0) return null;
  return (
    <section aria-labelledby="family-title" className="family">
      <div className="family-head">
        <h2 id="family-title">Who can go out right now?</h2>
        <p>
          Children, elders and people with asthma get stricter limits than healthy adults.
        </p>
      </div>
      <ul className="family-grid">
        {rows.map((r) => {
          const Icon = ICONS[r.id];
          const V = VERDICT_ICON[r.verdict];
          return (
            <li key={r.id} className={`fam fam-${r.verdict}`}>
              <span className="fam-avatar">
                <Icon size={22} aria-hidden="true" />
              </span>
              <div className="fam-name">{r.label}</div>
              <div className="fam-verdict">
                <V size={15} aria-hidden="true" />
                {VERDICT_LABEL[r.verdict]}
              </div>
              <p>{r.line}</p>
              {r.bestClock !== null && r.bestVerdict && (
                <div className="fam-best">
                  At {formatHour(r.bestClock)}: {VERDICT_LABEL[r.bestVerdict].toLowerCase()}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
