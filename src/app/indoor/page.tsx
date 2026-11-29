"use client";

import { useState } from "react";
import { DoorOpen, CookingPot, BedDouble, Sofa, ShieldCheck, TriangleAlert } from "lucide-react";
import {
  COST_LABEL,
  ROOMS,
  byCost,
  hacksFor,
  progress,
  type RoomId,
} from "@/lib/insights/rooms";
import "./indoor.css";

const ROOM_ICON: Record<RoomId, typeof DoorOpen> = {
  entrance: DoorOpen,
  kitchen: CookingPot,
  bedroom: BedDouble,
  living: Sofa,
};

export default function IndoorPage() {
  const [room, setRoom] = useState<RoomId>("entrance");
  const [done, setDone] = useState<ReadonlySet<string>>(new Set());
  const { done: count, total } = progress(done);
  const current = ROOMS.find((r) => r.id === room) ?? ROOMS[0];

  function toggle(id: string) {
    setDone((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  return (
    <div className="content">
      <section className="card indoor-hero">
        <h1>Your home is your first filter</h1>
        <p className="muted">
          Pick a room, start with the free steps, and tick off what you have done. Outdoor smog
          comes in through doors, windows and cooking, so each room gets its own plan.
        </p>
        <div className="indoor-progress" role="status" aria-live="polite">
          <div
            className="indoor-bar"
            role="progressbar"
            aria-label="Steps done"
            aria-valuemin={0}
            aria-valuemax={total}
            aria-valuenow={count}
          >
            <span style={{ width: `${(count / total) * 100}%` }} />
          </div>
          <strong>
            {count} of {total} steps done
          </strong>
        </div>
      </section>

      <div className="room-tabs" role="tablist" aria-label="Rooms">
        {ROOMS.map((r) => {
          const Icon = ROOM_ICON[r.id];
          const selected = r.id === room;
          return (
            <button
              key={r.id}
              role="tab"
              id={`tab-${r.id}`}
              aria-selected={selected}
              aria-controls="room-panel"
              className={`room-tab ${selected ? "active" : ""}`}
              onClick={() => setRoom(r.id)}
            >
              <Icon size={18} aria-hidden="true" />
              {r.label}
            </button>
          );
        })}
      </div>

      <section id="room-panel" role="tabpanel" aria-labelledby={`tab-${room}`} className="room-panel">
        <h2>{current.tagline}</h2>
        <ul className="hack-list">
          {byCost(hacksFor(room)).map((h) => {
            const checked = done.has(h.id);
            return (
              <li key={h.id} className={`hack ${checked ? "done" : ""}`}>
                <label>
                  <input type="checkbox" checked={checked} onChange={() => toggle(h.id)} />
                  <span className="hack-body">
                    <span className="hack-top">
                      <strong>{h.title}</strong>
                      <span className={`cost cost-${h.cost}`}>{COST_LABEL[h.cost]}</span>
                    </span>
                    <span className="hack-action">{h.action}</span>
                    <span className="hack-why">
                      <ShieldCheck size={14} aria-hidden="true" /> {h.why}
                    </span>
                    {h.caution && (
                      <span className="hack-caution">
                        <TriangleAlert size={14} aria-hidden="true" /> {h.caution}
                      </span>
                    )}
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
      </section>

      <p className="muted indoor-note">
        General guidance, not medical advice. Steps are shown without pollution numbers because
        the effect depends on your home.
      </p>
    </div>
  );
}
