"use client";

import { useState, useSyncExternalStore } from "react";
import {
  IMPACT_ACTIONS,
  IMPACT_STORAGE_KEY,
  localDay,
  parseLog,
  toggleEntry,
  weeklySummary,
  type ImpactKind,
} from "@/lib/impact/log";

const KIND_LABELS: Record<ImpactKind, string> = {
  exposure: "Lower exposure",
  emissions: "Lower emissions",
  indoor: "Cleaner indoor air",
};

const CHANGE_EVENT = "aeris-impact-change";

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(CHANGE_EVENT, onChange);
  };
}

function readStored(): string | null {
  try {
    return localStorage.getItem(IMPACT_STORAGE_KEY);
  } catch {
    return null;
  }
}

export default function ImpactPage() {
  const stored = useSyncExternalStore(subscribe, readStored, () => null);
  const [saveFailed, setSaveFailed] = useState(false);
  const log = parseLog(stored);
  const now = new Date();
  const today = localDay(now);
  const totals = weeklySummary(log, now);

  function toggle(actionId: string) {
    try {
      localStorage.setItem(
        IMPACT_STORAGE_KEY,
        JSON.stringify(toggleEntry(log, today, actionId)),
      );
      window.dispatchEvent(new Event(CHANGE_EVENT));
      setSaveFailed(false);
    } catch {
      setSaveFailed(true);
    }
  }

  return (
    <div className="content">
      <div className="card p-5">
        <div className="label">My Impact</div>
        <h1 className="text-2xl font-bold mt-1">What you did this week</h1>
        <p className="muted mt-2">
          A self-reported log saved only in this browser. It counts actions; it
          does not measure pollution, and your actions are not shown as changing
          the city&apos;s AQI.
        </p>
        <dl className="grid sm:grid-cols-3 gap-3 mt-4" aria-live="polite">
          {(Object.keys(KIND_LABELS) as ImpactKind[]).map((kind) => (
            <div
              className="rounded-xl border border-[var(--border)] p-4"
              key={kind}
            >
              <dt className="text-sm muted">{KIND_LABELS[kind]}</dt>
              <dd className="text-2xl font-bold">{totals[kind]}</dd>
              <dd className="text-xs muted">actions in the last 7 days</dd>
            </div>
          ))}
        </dl>
      </div>

      <fieldset className="card p-5 mt-4">
        <legend className="sr-only">Actions done today</legend>
        <h2 className="font-semibold">Tick what you did today</h2>
        {saveFailed && (
          <p role="alert" className="mt-2">
            This browser blocked storage, so the change was not saved.
          </p>
        )}
        <ul className="mt-3 space-y-3">
          {IMPACT_ACTIONS.map((action) => (
            <li key={action.id}>
              <label className="flex gap-3 items-start cursor-pointer">
                <input
                  type="checkbox"
                  className="mt-1"
                  checked={log.some(
                    (e) => e.date === today && e.actionId === action.id,
                  )}
                  onChange={() => toggle(action.id)}
                  aria-describedby={`${action.id}-effect`}
                />
                <span>{action.label}</span>
              </label>
              <p id={`${action.id}-effect`} className="text-sm muted ml-7">
                {action.effect}
              </p>
            </li>
          ))}
        </ul>
      </fieldset>
    </div>
  );
}
