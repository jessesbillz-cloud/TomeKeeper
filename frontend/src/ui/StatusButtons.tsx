// Purchased / No buy / Pre-order, right on the line: one tap marks it, tapping
// the lit one again clears it. White until chosen, then filled in its color.
import type { FlashSaleStatus } from "../lib/types";
import { STATUS_LOOK } from "./StatusPill";

const ORDER: FlashSaleStatus[] = ["purchased", "no_buy", "preorder"];

export function StatusButtons({
  value,
  onChange,
}: {
  value: FlashSaleStatus | null | undefined;
  onChange: (next: FlashSaleStatus | null) => void;
}) {
  return (
    <div className="grid grid-cols-3 gap-2">
      {ORDER.map((s) => {
        const on = value === s;
        return (
          <button
            key={s}
            type="button"
            aria-pressed={on}
            onClick={(e) => {
              e.stopPropagation();
              onChange(on ? null : s);
            }}
            className={`h-10 whitespace-nowrap rounded-lg px-1 text-sm font-bold transition-[box-shadow,transform] active:translate-y-px ${
              on
                ? `${STATUS_LOOK[s].cls} shadow-tile`
                : "border border-card-edge bg-card text-ink shadow-tile hover:shadow-tile-hover active:shadow-press"
            }`}
          >
            {on && <span aria-hidden className="mr-0.5 text-xs">✓</span>}
            {STATUS_LOOK[s].label}
          </button>
        );
      })}
    </div>
  );
}
