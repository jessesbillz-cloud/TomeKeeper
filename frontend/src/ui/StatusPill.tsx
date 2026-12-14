// A sale's outcome as a filled pill: the whole pill in its color, the word bold
// (ofRecord's status chip). One set of colors for every screen.
import type { FlashSaleStatus } from "../lib/types";

export const STATUS_LOOK: Record<FlashSaleStatus, { label: string; cls: string; bar: string }> = {
  purchased: { label: "Purchased", cls: "bg-emerald-400 text-black", bar: "bg-emerald-400" },
  no_buy: { label: "No buy", cls: "bg-zinc-400 text-black", bar: "bg-zinc-400" },
  preorder: { label: "Pre-order", cls: "bg-sky-400 text-black", bar: "bg-sky-400" },
};

// A sale she has not marked yet, on the calendar.
export const UNMARKED_BAR = "bg-pink-500";

export function StatusPill({ status }: { status: FlashSaleStatus }) {
  const look = STATUS_LOOK[status];
  return (
    <span
      className={`inline-flex h-7 items-center whitespace-nowrap rounded-md px-2.5 text-xs font-bold ${look.cls}`}
      style={{ boxShadow: "inset 0 0 0 1px rgba(0,0,0,.25)" }}
    >
      {look.label}
    </span>
  );
}
