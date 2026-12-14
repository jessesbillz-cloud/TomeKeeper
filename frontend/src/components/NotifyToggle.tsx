import type { MouseEvent } from "react";

import {
  notifyDayIsPast,
  notifyDayLabel,
  type AlertTarget,
} from "../lib/alerts";
import { useAlerts } from "../lib/alertsContext";

/**
 * The bell. One control, on every event surface in the app.
 *
 * Off  →  "🔔 Notify me"
 * On   →  "🔔 8 AM Sep 3"     (the exact morning the banner will land)
 * On, but the day has already gone by → "🔔 On · day passed", muted.
 *
 * Showing the date on the button is deliberate: the state that decides
 * whether a tap does anything is visible before the tap, not explained
 * after it.
 *
 * Rows are frequently clickable themselves (a calendar row navigates to
 * the sale), so every click here stops propagation.
 */
export function NotifyToggle({
  target,
  className = "",
}: {
  /** Null when the row carries no id to hang an alert on — renders nothing. */
  target: AlertTarget | null;
  className?: string;
}) {
  const { isOn, isBusy, toggle, ready } = useAlerts();

  if (!target) return null;

  const on = isOn(target);
  const busy = isBusy(target);
  const past = on && notifyDayIsPast(target.notifyDay);

  function onClick(e: MouseEvent) {
    e.stopPropagation();
    e.preventDefault();
    if (!ready || busy) return;
    void toggle(target!);
  }

  const label = !on
    ? "Notify me"
    : past
      ? "On · day passed"
      : target.notifyDay
        ? `8 AM ${notifyDayLabel(target.notifyDay)}`
        : "On";

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!ready || busy}
      aria-pressed={on}
      title={
        on
          ? past
            ? "This event's day has already passed, so no notification will be sent. Tap to switch it off."
            : `You'll get a phone notification at 8 AM Pacific on ${notifyDayLabel(target.notifyDay!)}.`
          : "Get a phone notification at 8 AM Pacific on the day of this event"
      }
      className={[
        // Same depth as every other button (Dec 2026 redesign).
        "inline-flex h-10 items-center gap-1.5 rounded-lg px-3 text-sm font-bold transition-[box-shadow,transform] active:translate-y-px disabled:opacity-50",
        on
          ? past
            ? "border border-card-edge bg-card text-ink-3 shadow-tile"
            : "bg-pink-500 text-black shadow-primary"
          : "border border-card-edge bg-card text-ink shadow-tile hover:shadow-tile-hover active:shadow-press",
        className,
      ].join(" ")}
    >
      <span aria-hidden>{on ? "🔔" : "🔕"}</span>
      <span>{label}</span>
    </button>
  );
}
