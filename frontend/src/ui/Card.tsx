// A card: the one box every screen is built from (Dec 2026 redesign, ofRecord's
// look in Janelle's black and pink). A crisp edge and a deep drop shadow; a head
// band with a bold pink rule under it when the card has a title.
import type { ReactNode } from "react";

export function Card({
  title,
  actions,
  children,
  padded = false,
  className = "",
}: {
  title?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  padded?: boolean;
  className?: string;
}) {
  return (
    <section className={`rounded-card bg-card shadow-card ${className}`}>
      {title !== undefined && (
        <header className="flex min-h-[50px] items-center justify-between gap-3 rounded-t-card border-b-[3px] border-pink-500 bg-card-head px-4 py-2">
          <h2 className="min-w-0 truncate text-lg font-bold text-ink">{title}</h2>
          {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
        </header>
      )}
      <div className={padded ? "p-4" : ""}>{children}</div>
    </section>
  );
}

/** Buttons with depth: they lift, deepen on hover, and press in when tapped. */
export const BTN_BASE =
  "inline-flex select-none items-center justify-center gap-1.5 rounded-lg font-bold transition-[box-shadow,transform,background-color] duration-150 active:translate-y-px focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-pink-300 disabled:opacity-50";
export const BTN_PRIMARY = `${BTN_BASE} bg-pink-500 text-black shadow-primary hover:bg-pink-400 active:shadow-press`;
export const BTN_SECONDARY = `${BTN_BASE} border border-card-edge bg-card text-ink shadow-tile hover:shadow-tile-hover active:shadow-press`;
/** A field: input or select. */
export const FIELD =
  "rounded-lg border border-card-edge bg-[#121115] px-3 py-2 text-base text-ink placeholder:text-pink-300/60 shadow-press focus:outline focus:outline-[3px] focus:outline-pink-400";
