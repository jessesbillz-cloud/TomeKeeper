// The one log look (Dec 2026 redesign, after ofRecord's Inspection log): every
// list of dated things is one card that reads like a sheet. Months fold (this
// month open, older ones folded, each with its count), a tinted band names each
// day, and every item is one line: who on the left in bold, the title in the
// middle on one line, its status pill on the right. One tap opens it.
//
//   <LogCard title="Flash sales">
//     <LogFolds rows={sales} dayOf={(s) => ymd(s.starts_at)} newestFirst
//       row={(s, odd) => <LogRow left={s.shop} title={s.title} chip={...} odd={odd} onOpen={...} />} />
//   </LogCard>
import { useState, type ReactNode } from "react";
import { Card } from "../Card";

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** "2026-12-14" → "Monday, Dec 14". Parsed as a local date, never UTC. */
export function dayName(ymd: string): string {
  const [y, m, d] = ymd.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  return `${WEEKDAYS[dt.getDay()]}, ${MONTHS[m - 1].slice(0, 3)} ${d}`;
}
function monthName(ym: string): string {
  const [y, m] = ym.split("-").map(Number);
  return `${MONTHS[m - 1]} ${y}`;
}

export function LogCard({
  title,
  actions,
  children,
}: {
  title?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Card title={title} actions={actions}>
      <div className="overflow-hidden rounded-b-card">{children}</div>
    </Card>
  );
}

const CHEVRON = (open: boolean) => (
  <span aria-hidden className={`inline-block w-4 text-pink-300 transition-transform ${open ? "rotate-90" : ""}`}>
    ▶
  </span>
);

/** A day's band: the day's name on a tint, every other day pinker. */
export function DayBand({ ymd, odd, count }: { ymd: string; odd: boolean; count?: number }) {
  return (
    <h4
      className={`flex items-center gap-2 border-y border-card-edge px-4 py-1.5 text-sm font-bold text-ink ${
        odd ? "bg-band-head" : "bg-card-head"
      }`}
    >
      {dayName(ymd)}
      {count !== undefined && <span className="text-xs font-normal text-ink-3">{count}</span>}
    </h4>
  );
}

/**
 * Everything under a log's head: months that fold, a band per day, the rows.
 * `today` (yyyy-MM-dd) decides which month starts open; with nothing that
 * month, the newest month opens instead.
 */
export function LogFolds<T>({
  rows,
  dayOf,
  row,
  today,
  newestFirst = true,
  openMonth,
}: {
  rows: readonly T[];
  dayOf: (r: T) => string;
  row: (r: T, odd: boolean) => ReactNode;
  today: string;
  newestFirst?: boolean;
  /** A month (yyyy-MM) that must start open, e.g. the one holding a
   *  sale she was linked to. */
  openMonth?: string;
}) {
  // Group: month → day → rows, in the order asked for.
  const months = new Map<string, Map<string, T[]>>();
  const sorted = [...rows].sort((a, b) => {
    const da = dayOf(a);
    const db = dayOf(b);
    return newestFirst ? db.localeCompare(da) : da.localeCompare(db);
  });
  for (const r of sorted) {
    const day = dayOf(r);
    const ym = day.slice(0, 7);
    if (!months.has(ym)) months.set(ym, new Map());
    const days = months.get(ym)!;
    if (!days.has(day)) days.set(day, []);
    days.get(day)!.push(r);
  }
  const thisMonth = today.slice(0, 7);
  const keys = [...months.keys()];
  const startOpen = openMonth && months.has(openMonth)
    ? openMonth
    : months.has(thisMonth)
    ? thisMonth
    : [...keys].sort().reverse()[0] ?? null;
  const [toggled, setToggled] = useState<Record<string, boolean>>({});
  const isOpen = (ym: string) => toggled[ym] ?? ym === startOpen;

  let dayIndex = 0;
  return (
    <div>
      {keys.map((ym) => {
        const days = months.get(ym)!;
        const count = [...days.values()].reduce((n, d) => n + d.length, 0);
        const open = isOpen(ym);
        return (
          <section key={ym}>
            <button
              type="button"
              onClick={() => setToggled((t) => ({ ...t, [ym]: !open }))}
              aria-expanded={open}
              className="sticky top-0 z-10 flex min-h-[46px] w-full items-center gap-2 border-b border-card-edge bg-[#141217] px-4 text-left focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-pink-300"
            >
              {CHEVRON(open)}
              <span className="text-base font-bold text-ink">{monthName(ym)}</span>
              <span className="text-sm text-ink-3">{count}</span>
            </button>
            {open &&
              [...days.entries()].map(([day, items]) => {
                const odd = dayIndex++ % 2 === 1;
                return (
                  <div key={day}>
                    <DayBand ymd={day} odd={odd} />
                    <ul>{items.map((r, i) => <li key={i}>{row(r, odd)}</li>)}</ul>
                  </div>
                );
              })}
          </section>
        );
      })}
    </div>
  );
}

/**
 * One line of a log. Left: `left` in bold with small `under` lines. Middle: the
 * title on one line, cut with "…". Right: the chip. One tap opens it.
 */
export function LogRow({
  left,
  under,
  title,
  chip,
  odd,
  onOpen,
  muted = false,
  note,
  action,
}: {
  left: ReactNode;
  under?: ReactNode;
  title: ReactNode;
  chip?: ReactNode;
  odd: boolean;
  onOpen?: () => void;
  /** An item that's over (an ended sale): its words a step quieter. */
  muted?: boolean;
  /** Her own note, under the title (she writes one on 4 of 5 sales). */
  note?: string | null;
  /** The line's own buttons, done right there without opening anything
   *  (the status buttons: she marks a sale ~3 s after opening the app). */
  action?: ReactNode;
}) {
  // Wide screens: who | title | chip across one line. A phone: the title on
  // top in bold, who under it, the chip on the right, so neither gets cut short.
  const body = (
    <>
      <span className="hidden w-[30%] max-w-[12rem] shrink-0 sm:block">
        <span className={`block truncate text-sm font-bold ${muted ? "text-ink-3" : "text-ink"}`}>{left}</span>
        {under && <span className="block truncate text-xs text-ink-3">{under}</span>}
      </span>
      <span className={`hidden min-w-0 flex-1 truncate text-base sm:block ${muted ? "text-ink-3" : "text-ink-2"}`}>{title}</span>
      <span className="min-w-0 flex-1 sm:hidden">
        <span className={`block truncate text-base font-bold ${muted ? "text-ink-3" : "text-ink"}`}>{title}</span>
        <span className="block truncate text-sm text-ink-3">
          {left}
          {under ? <> · {under}</> : null}
        </span>
      </span>
      {chip && <span className="shrink-0">{chip}</span>}
    </>
  );
  const cls = `flex min-h-[56px] w-full items-center gap-3 border-b border-card-edge/70 px-4 py-2 text-left last:border-b-0 ${
    odd ? "bg-band" : ""
  }`;
  const extra =
    note || action ? (
      <div className={`border-b border-card-edge/70 px-4 pb-2.5 last:border-b-0 ${odd ? "bg-band" : ""}`}>
        {note && <p className="mb-2 truncate text-sm text-ink-3">{note}</p>}
        {action}
      </div>
    ) : null;
  const line = onOpen ? (
    <button
      type="button"
      onClick={onOpen}
      className={`${cls} ${extra ? "!border-b-0" : ""} hover:bg-white/[0.04] active:bg-pink-500/10 focus-visible:outline focus-visible:outline-[3px] focus-visible:-outline-offset-[3px] focus-visible:outline-pink-300`}
    >
      {body}
    </button>
  ) : (
    <div className={`${cls} ${extra ? "!border-b-0" : ""}`}>{body}</div>
  );
  return (
    <>
      {line}
      {extra}
    </>
  );
}
