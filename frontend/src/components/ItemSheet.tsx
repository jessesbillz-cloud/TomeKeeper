// What opens when she taps a line in a log: everything about that sale or
// event in one panel — the shop, the day, the link, notes, the bell, and the
// Purchased / No buy / Pre-order buttons — plus a button to its full page.
import { useNavigate } from "react-router-dom";
import type { AlertTarget } from "../lib/alerts";
import type { FlashSaleStatus } from "../lib/types";
import { BTN_PRIMARY, BTN_SECONDARY } from "../ui/Card";
import { Sheet } from "../ui/Sheet";
import { STATUS_LOOK } from "../ui/StatusPill";
import { NotifyToggle } from "./NotifyToggle";

export interface SheetItem {
  title: string;
  shop: string | null;
  /** The day it sits on, already written for people ("Monday, Dec 14"). */
  day: string;
  /** What kind of thing it is, when it isn't a flash sale ("Release", "Ships"). */
  kind?: string;
  url: string | null;
  notes: string | null;
  notify: AlertTarget | null;
  /** A flash sale's outcome; undefined for anything that isn't a sale. */
  status?: FlashSaleStatus | null;
  /** Its full page, and what the button says. */
  href: string | null;
  hrefLabel: string;
}

const ORDER: FlashSaleStatus[] = ["purchased", "no_buy", "preorder"];

export function ItemSheet({
  item,
  onClose,
  onStatus,
}: {
  item: SheetItem | null;
  onClose: () => void;
  /** Tapping the chosen one again clears it back to undecided. */
  onStatus: (next: FlashSaleStatus | null) => void;
}) {
  const navigate = useNavigate();
  if (item === null) return null;
  return (
    <Sheet open onClose={onClose} title={item.title}>
      <dl className="space-y-1">
        {item.shop && <dd className="text-lg font-bold text-ink">{item.shop}</dd>}
        <dd className="text-base text-ink-2">
          {item.kind ? `${item.kind} · ` : ""}
          {item.day}
        </dd>
        {item.notes && <dd className="whitespace-pre-wrap text-base text-ink-2">{item.notes}</dd>}
      </dl>

      {item.status !== undefined && (
        <div>
          <p className="mb-2 text-sm font-bold text-ink-3">Status</p>
          <div className="grid grid-cols-3 gap-2">
            {ORDER.map((s) => {
              const on = item.status === s;
              return (
                <button
                  key={s}
                  type="button"
                  aria-pressed={on}
                  onClick={() => onStatus(on ? null : s)}
                  className={`h-12 rounded-lg px-2 text-sm font-bold transition-[box-shadow,transform] active:translate-y-px ${
                    on
                      ? `${STATUS_LOOK[s].cls} shadow-tile`
                      : "border border-card-edge bg-card text-ink shadow-tile hover:shadow-tile-hover active:shadow-press"
                  }`}
                >
                  {on && <span aria-hidden>✓ </span>}
                  {STATUS_LOOK[s].label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      <NotifyToggle target={item.notify} />

      <div className="flex flex-wrap gap-2 pt-1">
        {item.url && (
          <a href={item.url} target="_blank" rel="noreferrer" className={`${BTN_SECONDARY} h-12 px-4`}>
            Open the shop's page
          </a>
        )}
        {item.href && (
          <button
            type="button"
            onClick={() => navigate(item.href!)}
            className={`${BTN_PRIMARY} h-12 px-4`}
          >
            {item.hrefLabel}
          </button>
        )}
      </div>
    </Sheet>
  );
}
