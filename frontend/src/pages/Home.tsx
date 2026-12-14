import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type TouchEvent as ReactTouchEvent,
} from "react";
import { useSearchParams } from "react-router-dom";

import { HolidayTheme } from "../components/HolidayTheme";
import { ItemSheet, type SheetItem } from "../components/ItemSheet";
import { calendarEventTarget, flashSaleTargetFor } from "../lib/alerts";
import { get, getAll, patch } from "../lib/api";
import { useSelectedDay } from "../lib/selectedDayContext";
import type { CalendarEvent, FlashSale, FlashSaleStatus } from "../lib/types";
import { BTN_PRIMARY, BTN_SECONDARY, Card, FIELD } from "../ui/Card";
import { StatusButtons } from "../ui/StatusButtons";
import { StatusPill } from "../ui/StatusPill";
import { dayName, LogCard, LogFolds, LogRow } from "../ui/log/Log";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

// A shop with no name (orphan events) all share this slot. "_none" sorts last.
const UNKNOWN_SHOP = "_none";

// Shop palette tuned for a black background. Each entry has the dot color
// (used on the calendar tile) and a chip pair for the filter strip / event
// list. Backgrounds are darkened so they don't blow out on black.
const SHOP_PALETTE: Array<{ dot: string; chip: string; ring: string }> = [
  { dot: "bg-rose-400",    chip: "bg-rose-900/60 text-rose-200",       ring: "ring-rose-300" },
  { dot: "bg-amber-400",   chip: "bg-amber-900/60 text-amber-200",     ring: "ring-amber-300" },
  { dot: "bg-emerald-400", chip: "bg-emerald-900/60 text-emerald-200", ring: "ring-emerald-300" },
  { dot: "bg-sky-400",     chip: "bg-sky-900/60 text-sky-200",         ring: "ring-sky-300" },
  { dot: "bg-violet-400",  chip: "bg-violet-900/60 text-violet-200",   ring: "ring-violet-300" },
  { dot: "bg-fuchsia-400", chip: "bg-fuchsia-900/60 text-fuchsia-200", ring: "ring-fuchsia-300" },
  { dot: "bg-teal-400",    chip: "bg-teal-900/60 text-teal-200",       ring: "ring-teal-300" },
  { dot: "bg-orange-400",  chip: "bg-orange-900/60 text-orange-200",   ring: "ring-orange-300" },
];
const NEUTRAL = {
  dot: "bg-zinc-500",
  chip: "bg-zinc-800 text-pink-300",
  ring: "ring-zinc-500",
};

function shopKey(shop: string | null): string {
  return shop && shop.trim() ? shop : UNKNOWN_SHOP;
}

function shopColor(shop: string | null) {
  if (!shop || !shop.trim()) return NEUTRAL;
  // djb2-ish hash, stable across runs.
  let h = 5381;
  for (let i = 0; i < shop.length; i++) {
    h = ((h << 5) + h + shop.charCodeAt(i)) >>> 0;
  }
  return SHOP_PALETTE[h % SHOP_PALETTE.length];
}

function startOfMonth(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), 1);
}
function endOfMonth(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth() + 1, 0);
}
function addMonths(d: Date, n: number): Date {
  return new Date(d.getFullYear(), d.getMonth() + n, 1);
}
function isoDate(d: Date): string {
  // YYYY-MM-DD in local time. Calendar is local-day oriented.
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}
function sameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function buildGrid(month: Date): Date[] {
  const first = startOfMonth(month);
  const start = new Date(first);
  start.setDate(start.getDate() - first.getDay());
  return Array.from({ length: 42 }, (_, i) => {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    return d;
  });
}

/**
 * Status-filter dropdown options. "all" is a UI-only sentinel — it is NOT a
 * value that exists in `flash_sales.status`, so it must never be sent to the
 * API. Everything else maps 1:1 onto the DB CHECK constraint values
 * (`purchased` / `no_buy` / `preorder`); note the visible label differs from
 * the stored value for "No Buy" / "Pre-order", so always read `.value`.
 *
 * Rows with a NULL status ("not yet decided") appear under **All** only —
 * by definition they match none of the three concrete statuses.
 */
type StatusFilter = "all" | FlashSaleStatus;

const STATUS_FILTER_OPTIONS: ReadonlyArray<{
  value: StatusFilter;
  label: string;
}> = [
  { value: "all", label: "All" },
  { value: "purchased", label: "Purchased" },
  { value: "no_buy", label: "No Buy" },
  { value: "preorder", label: "Pre-order" },
];

type SortDir = "asc" | "desc";

/**
 * Sort flash sales by `starts_at`. This is the only date field reliably
 * present on these rows — `ends_at` exists too, but `edition_id` is populated
 * on almost nothing, so there is no release-date ("when the book actually
 * arrives") data to sort on. Don't invent one.
 *
 * "asc" = Oldest → Newest, "desc" = Newest → Oldest. Returns a new array;
 * never mutates the cached `allSales` list in place.
 */
function sortSales(rows: readonly FlashSale[], dir: SortDir): FlashSale[] {
  return [...rows].sort((a, b) => {
    const delta =
      new Date(a.starts_at).getTime() - new Date(b.starts_at).getTime();
    return dir === "asc" ? delta : -delta;
  });
}

/**
 * The flash-sale result row list. Extracted out of the title-search results
 * block so the status filter renders through the exact same component rather
 * than a parallel implementation — one row layout, one set of outcome chips,
 * one navigation behavior. Used for flat lists (search, All / Purchased /
 * No Buy) and once per section for the Upcoming/Past pre-order split.
 */
/**
 * Where should tapping a calendar event take the user?
 *  - releases / preorders / ships / deliveries → the edition detail page,
 *    which is the canonical place to view + edit a book and its order.
 *  - flash sales / publisher sales → their list pages, with `?id=` so the
 *    target row can scroll-into-view + highlight on arrival.
 * Returns null if we don't have enough identifying info to route anywhere
 * useful (in which case the row is rendered as a non-clickable display).
 */
function eventDetailHref(ev: CalendarEvent): string | null {
  switch (ev.type) {
    case "release":
    case "preorder_open":
    case "preorder_close":
    case "ship":
    case "deliver":
      return ev.edition_id ? `/editions/${ev.edition_id}` : null;
    case "flash_sale":
      return ev.flash_sale_id
        ? `/flash-sales?id=${ev.flash_sale_id}`
        : "/flash-sales";
    case "publisher_sale_start":
    case "publisher_sale_end":
      return ev.publisher_sale_event_id
        ? `/publisher-sales-events?id=${ev.publisher_sale_event_id}`
        : "/publisher-sales-events";
    default:
      return null;
  }
}

/** A calendar event's kind in words, for lines that aren't flash sales. */
const KIND_WORD: Record<CalendarEvent["type"], string> = {
  release: "Release",
  ship: "Ships",
  deliver: "Delivery",
  preorder_open: "Pre-order opens",
  preorder_close: "Pre-order closes",
  flash_sale: "Flash sale",
  publisher_sale_start: "Publisher sale starts",
  publisher_sale_end: "Publisher sale ends",
};

function eventKey(ev: CalendarEvent, i: number): string {
  return `${ev.type}-${ev.flash_sale_id ?? ev.publisher_sale_event_id ?? ev.library_entry_id ?? ev.order_id ?? ev.edition_id ?? i}`;
}

export function Home() {
  const [currentMonth, setCurrentMonth] = useState<Date>(() =>
    startOfMonth(new Date()),
  );
  const [selectedDate, setSelectedDate] = useState<Date>(() => new Date());
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // null = "show all shops". Non-null = whitelist of shop keys to show.
  const [activeShops, setActiveShops] = useState<Set<string> | null>(null);

  // --- Flash-sale search --------------------------------------------------
  // Janelle wanted a fast way to pull up a flash sale by shop OR title right
  // from the home screen, without thumbing through the calendar. The box
  // lives in the quick-action row next to "Scan QR / ISBN". Results filter
  // LIVE as she types — no Search button to push. The full list (past +
  // upcoming) is fetched once, lazily, the first time she touches the box,
  // then every keystroke just filters that cached list in memory. We
  // include past/expired sales on purpose — she searches old ones to check
  // whether she ended up buying them.
  const [searchQuery, setSearchQuery] = useState("");
  // --- Status filter + sort ----------------------------------------------
  // Sits inline with the search box, above the calendar. `null` = nothing
  // picked, so the results panel stays hidden and the calendar day-detail is
  // the only thing below the grid (the page's default state).
  //
  // Search and filter are deliberately LAST-ONE-WINS rather than combined:
  // touching one clears the other, so the results panel always has exactly
  // one owner and the header never has to explain a compound query.
  const [statusFilter, setStatusFilter] = useState<StatusFilter | null>(null);
  // Default matches the behavior the title search already had before the
  // toggle existed: most recent sale on top.
  const [sortDir, setSortDir] = useState<SortDir>("desc");
  const [allSales, setAllSales] = useState<FlashSale[] | null>(null);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  // Guards the one-time fetch so we don't re-pull on every keystroke.
  const salesLoadedRef = useRef(false);

  // Pull every flash sale once, the first time she focuses or types in the
  // box. Cached in `allSales` thereafter; the actual filtering is a cheap
  // in-memory useMemo below, so typing stays instant.
  async function ensureSalesLoaded() {
    if (salesLoadedRef.current) return;
    salesLoadedRef.current = true;
    setSearchLoading(true);
    setSearchError(null);
    try {
      const all = await getAll<FlashSale>("/flash-sales");
      setAllSales(all);
    } catch (e: unknown) {
      setSearchError(e instanceof Error ? e.message : String(e));
      salesLoadedRef.current = false; // let a later keystroke retry
    } finally {
      setSearchLoading(false);
    }
  }

  // Live results — recomputed on every keystroke from the cached list.
  // null = no query yet (panel hidden); array (possibly empty) = active search.
  const trimmedQuery = searchQuery.trim();
  const searchResults = useMemo<FlashSale[] | null>(() => {
    const q = trimmedQuery.toLowerCase();
    if (!q || allSales === null) return null;
    const matches = allSales.filter(
      (s) =>
        (s.shop ?? "").toLowerCase().includes(q) ||
        (s.title ?? "").toLowerCase().includes(q),
    );
    // The sort toggle governs the results panel regardless of which control
    // populated it, so search results honor it too.
    return sortSales(matches, sortDir);
  }, [trimmedQuery, allSales, sortDir]);

  // Rows for the status filter. `null` when no filter is picked (or the cache
  // hasn't landed yet) so the panel stays hidden. "all" includes the
  // NULL-status "not yet decided" rows; the three concrete filters can't, by
  // definition, match them.
  const filterResults = useMemo<FlashSale[] | null>(() => {
    if (statusFilter === null || allSales === null) return null;
    const rows =
      statusFilter === "all"
        ? allSales
        : allSales.filter((s) => s.status === statusFilter);
    return sortSales(rows, sortDir);
  }, [statusFilter, allSales, sortDir]);

  // Pre-orders straddle today: some presales have already closed, others
  // haven't opened yet, and a single flat sort interleaves the dead ones with
  // the ones she can still act on. So for `preorder` only, split into two
  // labeled sections instead of overriding her sort choice — the chosen
  // direction then applies within each section independently, which makes
  // "Oldest → Newest" read as "opening soonest first" under Upcoming.
  //
  // The split compares absolute instants (epoch ms on both sides), NOT
  // formatted local dates, so a sale lands in the same section no matter what
  // timezone the viewer is in. `nowMs` is sampled once per recompute so a row
  // can never appear in both sections. Other filters get a flat list.
  const preorderSections = useMemo(() => {
    if (statusFilter !== "preorder" || filterResults === null) return null;
    const nowMs = Date.now();
    const upcoming: FlashSale[] = [];
    const past: FlashSale[] = [];
    for (const s of filterResults) {
      if (new Date(s.ends_at).getTime() >= nowMs) upcoming.push(s);
      else past.push(s);
    }
    // filterResults is already sorted, and a stable partition preserves that
    // order inside each bucket — no re-sort needed.
    return { upcoming, past };
  }, [statusFilter, filterResults]);

  // Which control owns the results panel right now.
  // Janelle, Dec 14: "When in select one it only gives current and future, I
  // want to see past too." Picking shops in Filter shops also lists every sale
  // from those shops, past and upcoming.
  const resultsMode: "search" | "filter" | "shops" | null =
    trimmedQuery !== ""
      ? "search"
      : statusFilter !== null
        ? "filter"
        : activeShops !== null
          ? "shops"
          : null;

  const activeFilterLabel =
    STATUS_FILTER_OPTIONS.find((o) => o.value === statusFilter)?.label ?? "";

  // Clears the results panel whichever control populated it.
  function clearResults() {
    setSearchQuery("");
    setStatusFilter(null);
    setSearchError(null);
  }

  /**
   * Tapping a calendar day is the THIRD way to populate the area below the
   * grid, alongside the title search and the status filter — and it wins the
   * same way they win over each other. Picking a day clears whatever query or
   * filter was showing, so that space always holds exactly one list: the day
   * you just tapped. Otherwise search results and day events stack up and it
   * is not obvious which list is which, or why the page suddenly got long.
   */
  function selectDay(d: Date) {
    clearResults();
    setSelectedDate(d);
  }

  // Last-one-wins: picking a status filter drops whatever was in the search
  // box, so the panel below never shows a compound search-AND-filter result.
  function onStatusFilterChange(raw: string) {
    if (raw === "") {
      setStatusFilter(null);
      return;
    }
    void ensureSalesLoaded();
    setSearchQuery("");
    setSearchError(null);
    setStatusFilter(raw as StatusFilter);
  }

  // Mark a result row's outcome (Purchased / No buy / Pre-order) straight
  // from the results list. Optimistic on the cached list, with rollback on
  // failure — same pattern as the calendar day-detail chips. Tapping the
  // active chip clears it back to undecided.
  async function setSearchResultStatus(
    id: string,
    next: FlashSaleStatus | null,
  ) {
    const previous = allSales;
    setAllSales((rows) =>
      rows ? rows.map((s) => (s.id === id ? { ...s, status: next } : s)) : rows,
    );
    try {
      await patch<FlashSale>(`/flash-sales/${id}`, { status: next });
    } catch (e: unknown) {
      setAllSales(previous ?? null);
      setSearchError(e instanceof Error ? e.message : String(e));
    }
  }

  // Read ?added=N&addedErrors=M off the URL — set by PhotoCaptureButton
  // after a multi-item screenshot bulk-save. We surface a one-shot success
  // banner the first time the user lands here with that param, then clear
  // it on dismiss.
  const [searchParams, setSearchParams] = useSearchParams();
  const addedCountStr = searchParams.get("added");
  const addedErrorsStr = searchParams.get("addedErrors");
  const addedCount = addedCountStr ? parseInt(addedCountStr, 10) : null;
  const addedErrors = addedErrorsStr ? parseInt(addedErrorsStr, 10) : null;
  function dismissAddedBanner() {
    const next = new URLSearchParams(searchParams);
    next.delete("added");
    next.delete("addedErrors");
    setSearchParams(next, { replace: true });
  }

  /**
   * Set the status of a flash sale from the inline chip strip on a
   * day-detail row. Optimistically flips the chip in local state, then
   * PATCHes `/flash-sales/:id`. If the request fails we roll the chip
   * back and surface an error in the day-detail panel — same error slot
   * the calendar-load uses so Janelle sees it without scrolling.
   *
   * Passing the chip's current value as `next` (when she taps the
   * already-active chip) clears the field back to null, matching the
   * "tap-active-to-clear" behavior the previous FlashSales form had.
   */
  async function setFlashSaleStatus(
    flashSaleId: string,
    next: FlashSaleStatus | null,
  ) {
    const previous = events;
    setEvents((prev) =>
      prev.map((ev) =>
        ev.type === "flash_sale" && ev.flash_sale_id === flashSaleId
          ? { ...ev, status: next }
          : ev,
      ),
    );
    try {
      await patch<FlashSale>(`/flash-sales/${flashSaleId}`, { status: next });
    } catch (e: unknown) {
      setEvents(previous);
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    const start = new Date(currentMonth);
    start.setDate(start.getDate() - 7);
    const end = endOfMonth(currentMonth);
    end.setDate(end.getDate() + 7);
    // Forward the browser's IANA timezone so the calendar function can
    // place each sale on the user's local calendar day, not UTC. Without
    // this, evening sales bleed into "tomorrow" on the grid.
    const tz =
      Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
    get<CalendarEvent[]>(
      `/calendar?start=${isoDate(start)}&end=${isoDate(end)}&tz=${encodeURIComponent(tz)}`,
    )
      .then((data) => {
        if (!cancelled) setEvents(data);
      })
      .catch((e: unknown) => {
        if (!cancelled) setError(e instanceof Error ? e.message : String(e));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [currentMonth]);

  // Every shop she has a sale with, not just the ones in the month on
  // screen, so a shop with only past sales can still be picked.
  const shops = useMemo(() => {
    const seen = new Set<string>();
    for (const ev of events) seen.add(shopKey(ev.shop));
    for (const s of allSales ?? []) seen.add(shopKey(s.shop));
    return Array.from(seen).sort((a, b) => {
      if (a === UNKNOWN_SHOP) return 1;
      if (b === UNKNOWN_SHOP) return -1;
      return a.localeCompare(b);
    });
  }, [events, allSales]);

  // All of the picked shops' sales, past and upcoming, in the chosen order.
  const shopResults = useMemo<FlashSale[] | null>(() => {
    if (activeShops === null || allSales === null) return null;
    return sortSales(
      allSales.filter((s) => activeShops.has(shopKey(s.shop))),
      sortDir,
    );
  }, [activeShops, allSales, sortDir]);

  const isShopActive = (key: string) =>
    activeShops === null ? true : activeShops.has(key);

  // Chips start unselected ("All shops" is the lit one). Tapping a shop
  // filters to just that shop; tapping more adds them. Un-tapping the
  // last one goes back to all shops. Jesse's rule: never make her un-click
  // every other shop to get to the one she wants.
  const toggleShop = (key: string) => {
    void ensureSalesLoaded();
    setActiveShops((prev) => {
      const next = new Set(prev ?? []);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      if (next.size === 0) return null;
      return next;
    });
  };
  const isShopChipOn = (key: string) =>
    activeShops !== null && activeShops.has(key);

  const filteredEvents = useMemo(
    () => events.filter((ev) => isShopActive(shopKey(ev.shop))),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [events, activeShops],
  );

  const eventsByDay = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>();
    for (const ev of filteredEvents) {
      const key = ev.date;
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(ev);
    }
    return map;
  }, [filteredEvents]);

  // ---- Swipe the grid to change month -------------------------------
  //
  // Kept in refs, not state: a finger moving across the screen must not
  // re-render the calendar on every frame.
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);
  // Set when a swipe actually changed the month, so the day cell the
  // finger happened to lift over doesn't also register as a tap and
  // select a day she never meant to pick.
  const swipeConsumedRef = useRef(false);

  /** Past this, a horizontal movement is a deliberate swipe. */
  const SWIPE_MIN_PX = 50;
  /** And it has to be this much more horizontal than vertical. */
  const SWIPE_AXIS_RATIO = 1.5;

  function onGridTouchStart(e: ReactTouchEvent) {
    // Two fingers means a pinch/zoom — not ours.
    if (e.touches.length !== 1) {
      swipeStartRef.current = null;
      return;
    }
    const t = e.touches[0];
    swipeStartRef.current = { x: t.clientX, y: t.clientY };
  }

  function onGridTouchEnd(e: ReactTouchEvent) {
    const start = swipeStartRef.current;
    swipeStartRef.current = null;
    if (!start) return;
    const t = e.changedTouches[0];
    if (!t) return;

    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;

    if (Math.abs(dx) < SWIPE_MIN_PX) return;
    if (Math.abs(dx) < Math.abs(dy) * SWIPE_AXIS_RATIO) return;

    // Swipe left = go forward, matching every calendar and photo roll
    // she already uses.
    setCurrentMonth((m) => addMonths(m, dx < 0 ? 1 : -1));
    swipeConsumedRef.current = true;
    // Cleared on a timer because the synthetic click lands after
    // touchend; 400ms is comfortably longer than that gap and far
    // shorter than any real follow-up tap.
    window.setTimeout(() => {
      swipeConsumedRef.current = false;
    }, 400);
  }

  // When the user taps a calendar day, scroll the day-detail panel
  // below the grid into view so they don't have to thumb-scroll. We
  // skip the very first render so opening the page doesn't auto-jump.
  const dayDetailRef = useRef<HTMLDivElement>(null);
  const isInitialMount = useRef(true);
  useEffect(() => {
    if (isInitialMount.current) {
      isInitialMount.current = false;
      return;
    }
    dayDetailRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  }, [selectedDate]);

  // Mirror the calendar's selected day up into shared layout state so
  // the global floating "+ Sale" button (rendered by Layout) can
  // forward it on to /flash-sales as ?starts=YYYY-MM-DD — preserving
  // the date-prefill behavior the old inline "+ Flash sale" Link on
  // this dashboard used to provide. Cleared on unmount so other pages
  // don't carry stale day-context: from Library/Assistant/etc. the
  // floating button should open the form with today's defaults, not
  // whatever day was last selected here.
  const { setSelectedDay } = useSelectedDay();
  useEffect(() => {
    setSelectedDay(isoDate(selectedDate));
    return () => setSelectedDay(null);
  }, [selectedDate, setSelectedDay]);

  // Whole weeks only, and no trailing week that holds none of this month.
  const grid = useMemo(() => {
    const all = buildGrid(currentMonth);
    const weeks = [];
    for (let i = 0; i < all.length; i += 7) {
      const wk = all.slice(i, i + 7);
      if (wk.some((d) => d.getMonth() === currentMonth.getMonth())) weeks.push(...wk);
    }
    return weeks;
  }, [currentMonth]);
  const monthLabel = currentMonth.toLocaleDateString(undefined, {
    month: "long",
    year: "numeric",
  });
  const today = new Date();
  const selectedKey = isoDate(selectedDate);
  const selectedEvents = eventsByDay.get(selectedKey) ?? [];

  // The line she tapped, open in the panel: a sale from the search/status
  // log, or an event from the day's log.
  const [sheet, setSheet] = useState<
    { kind: "sale"; id: string } | { kind: "event"; key: string } | null
  >(null);
  const sheetEvent =
    sheet?.kind === "event"
      ? selectedEvents.find((ev, i) => eventKey(ev, i) === sheet.key) ?? null
      : null;
  const sheetSale =
    sheet?.kind === "sale" ? allSales?.find((s) => s.id === sheet.id) ?? null : null;
  const sheetItem: SheetItem | null = sheetSale
    ? {
        title: sheetSale.title ?? sheetSale.shop,
        shop: sheetSale.shop,
        day: dayName(isoDate(new Date(sheetSale.starts_at))),
        url: sheetSale.url ?? null,
        notes: sheetSale.notes ?? null,
        notify: flashSaleTargetFor(sheetSale),
        status: sheetSale.status,
        href: `/flash-sales?id=${sheetSale.id}`,
        hrefLabel: "Open in Flash sales",
      }
    : sheetEvent
      ? {
          title: sheetEvent.title,
          shop: sheetEvent.shop ?? null,
          day: dayName(sheetEvent.date),
          kind: sheetEvent.type === "flash_sale" ? undefined : KIND_WORD[sheetEvent.type],
          url: sheetEvent.url ?? null,
          notes: sheetEvent.notes ?? null,
          notify: calendarEventTarget(sheetEvent),
          status: sheetEvent.type === "flash_sale" && sheetEvent.flash_sale_id ? sheetEvent.status ?? null : undefined,
          href: eventDetailHref(sheetEvent),
          hrefLabel: sheetEvent.type === "flash_sale" ? "Open in Flash sales" : "Open",
        }
      : null;

  // Keep the cached sales list in step when a sale is marked from the day's
  // panel, so the search/status log shows the same answer.
  function setSearchResultStatusLocal(id: string, next: FlashSaleStatus | null) {
    setAllSales((rows) =>
      rows ? rows.map((s) => (s.id === id ? { ...s, status: next } : s)) : rows,
    );
  }

  // The search or status results, as one or two logs.
  const resultLogs: Array<{ title: string; rows: FlashSale[]; empty: string; clear: boolean }> =
    resultsMode === "search"
      ? searchResults === null
        ? []
        : [{ title: `"${trimmedQuery}"`, rows: searchResults, empty: `No flash sales match "${trimmedQuery}".`, clear: true }]
      : resultsMode === "filter"
        ? preorderSections !== null
          ? [
              { title: "Pre-orders still open", rows: preorderSections.upcoming, empty: "No pre-orders still open.", clear: true },
              { title: "Pre-orders closed", rows: preorderSections.past, empty: "No closed pre-orders.", clear: false },
            ]
          : filterResults === null
            ? []
            : [{ title: activeFilterLabel, rows: filterResults, empty: `No flash sales marked "${activeFilterLabel}".`, clear: true }]
        : resultsMode === "shops"
          ? shopResults === null
            ? []
            : [{
                title: Array.from(activeShops ?? []).map((k) => (k === UNKNOWN_SHOP ? "Other" : k)).join(", "),
                rows: shopResults,
                empty: "No sales from this shop yet.",
                clear: true,
              }]
          : [];

  return (
    <div>
      {/* Holiday banner + particle overlay. Renders nothing on an ordinary
          day; which holiday is up, and for how long, lives entirely in
          lib/holidays.ts. */}
      <HolidayTheme />

      {/* One-shot success banner after a multi-item AI screenshot scan
          drops the user back here with ?added=N. Shows a count plus, if
          any rows failed during the bulk save, a soft warning so Janelle
          knows to spot-check the calendar. Dismissible via × — the URL is
          rewritten to drop the query so a refresh doesn't bring it back. */}
      {addedCount !== null && addedCount > 0 && (
        <div
          role="status"
          className="mb-3 flex items-start gap-2 border border-pink-400 bg-pink-950/40 text-pink-100 px-3 py-2 text-sm"
        >
          <span aria-hidden>✨</span>
          <div className="flex-1">
            <div className="font-medium">
              Added {addedCount} event{addedCount === 1 ? "" : "s"} to your
              calendar.
            </div>
            {addedErrors !== null && addedErrors > 0 && (
              <div className="text-xs text-amber-200 mt-0.5">
                {addedErrors} item{addedErrors === 1 ? "" : "s"} couldn't be
                saved — check the screenshot and add anything missing by hand.
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={dismissAddedBanner}
            aria-label="Dismiss"
            className="text-pink-300 hover:text-pink-100 text-base leading-none"
          >
            ×
          </button>
        </div>
      )}

      {/* Shop filter — tucked behind one button so a dozen shops don't
          crowd the top of the screen. */}
      {shops.length > 0 && (
        <details
          className="group mb-3"
          onToggle={(e) => {
            if ((e.currentTarget as HTMLDetailsElement).open) void ensureSalesLoaded();
          }}
        >
          <summary className={`${BTN_SECONDARY} h-10 cursor-pointer list-none px-3 text-sm [&::-webkit-details-marker]:hidden`}>
            <span aria-hidden className="inline-block transition-transform group-open:rotate-90">▶</span>
            Filter shops
            {activeShops !== null && (
              <span className="text-ink-3">
                {" "}
                ({activeShops.size}/{shops.length})
              </span>
            )}
          </summary>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setActiveShops(null)}
              className={
                activeShops === null
                  ? `${BTN_PRIMARY} h-9 px-3 text-sm`
                  : `${BTN_SECONDARY} h-9 px-3 text-sm`
              }
            >
              All shops
            </button>
            {shops.map((key) => {
              const c = shopColor(key === UNKNOWN_SHOP ? null : key);
              const on = isShopChipOn(key);
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => toggleShop(key)}
                  className={`${BTN_SECONDARY} h-9 px-3 text-sm ${on ? "!border-pink-400 ring-2 ring-pink-400/60" : ""}`}
                >
                  <span className={`inline-block h-2.5 w-2.5 rounded-full ${on ? c.dot : "bg-zinc-600"}`} />
                  {key === UNKNOWN_SHOP ? "Other" : key}
                </button>
              );
            })}
          </div>
        </details>
      )}

      {/* Search + status + sort, on one line directly above the grid. */}
      <div className="mb-3 flex items-center gap-2">
        <input
          type="search"
          value={searchQuery}
          onFocus={() => void ensureSalesLoaded()}
          onChange={(e) => {
            void ensureSalesLoaded();
            if (e.target.value.trim() !== "") setStatusFilter(null);
            setSearchQuery(e.target.value);
          }}
          enterKeyHint="search"
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              e.currentTarget.blur();
            }
          }}
          placeholder="Search sales"
          aria-label="Search flash sales by shop or title"
          className={`${FIELD} h-11 min-w-0 flex-1`}
        />
        <select
          value={statusFilter ?? ""}
          onFocus={() => void ensureSalesLoaded()}
          onChange={(e) => onStatusFilterChange(e.target.value)}
          aria-label="Filter flash sales by status"
          className={`${FIELD} h-11 w-[7.75rem] shrink-0 px-2`}
        >
          <option value="">Status</option>
          {STATUS_FILTER_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={() => setSortDir((d) => (d === "asc" ? "desc" : "asc"))}
          aria-label={sortDir === "asc" ? "Oldest first. Switch to newest first." : "Newest first. Switch to oldest first."}
          className={`${BTN_SECONDARY} h-11 w-11 shrink-0 text-lg`}
          title={sortDir === "asc" ? "Oldest first" : "Newest first"}
        >
          <span aria-hidden>{sortDir === "asc" ? "↑" : "↓"}</span>
        </button>
      </div>

      {/* The month. Each day is its own box with its date in the corner and
          a thin bar per shop along the bottom. Swipe left / right to change
          month; tap the month's name to jump back to today. */}
      <Card
        className="overflow-hidden"
        title={
          <button
            type="button"
            onClick={() => {
              const now = new Date();
              setCurrentMonth(startOfMonth(now));
              selectDay(now);
            }}
            title="Jump back to today"
            className="w-full text-center"
          >
            {monthLabel}
          </button>
        }
        actions={null}
      >
        <div
          style={{ touchAction: "pan-y" }}
          onTouchStart={onGridTouchStart}
          onTouchEnd={onGridTouchEnd}
          onTouchCancel={() => {
            swipeStartRef.current = null;
          }}
          className="rounded-b-card bg-[#0f0e12] p-1.5"
        >
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setCurrentMonth((m) => addMonths(m, -1))}
              aria-label="Previous month"
              className={`${BTN_SECONDARY} h-11 w-14 text-xl`}
            >
              <span aria-hidden>◀</span>
            </button>
            <div className="grid flex-1 grid-cols-7 text-center">
              {WEEKDAYS.map((d) => (
                <span key={d} className="text-xs font-bold text-ink-3">
                  {d.slice(0, 2)}
                </span>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setCurrentMonth((m) => addMonths(m, 1))}
              aria-label="Next month"
              className={`${BTN_SECONDARY} h-11 w-14 text-xl`}
            >
              <span aria-hidden>▶</span>
            </button>
          </div>
          <div className="grid grid-cols-7 gap-1">
            {grid.map((d) => {
              const inMonth = d.getMonth() === currentMonth.getMonth();
              const isToday = sameDay(d, today);
              const isSelected = sameDay(d, selectedDate);
              const dayEvents = eventsByDay.get(isoDate(d)) ?? [];
              const dayShops = Array.from(new Set(dayEvents.map((ev) => shopKey(ev.shop))));
              if (!inMonth) return <span key={d.toISOString()} aria-hidden className="min-h-[52px]" />;
              return (
                <button
                  key={d.toISOString()}
                  type="button"
                  onClick={() => {
                    if (swipeConsumedRef.current) return;
                    selectDay(d);
                  }}
                  aria-label={`${d.toDateString()}${dayEvents.length ? `, ${dayEvents.length} events` : ""}`}
                  aria-pressed={isSelected}
                  className={[
                    "relative flex min-h-[52px] flex-col overflow-hidden rounded-md border bg-card text-left shadow-tile transition-shadow active:shadow-press",
                    isSelected ? "border-pink-400 ring-2 ring-pink-400" : "border-card-edge",
                  ].join(" ")}
                >
                  <span
                    className={[
                      "m-1 inline-flex h-6 min-w-6 items-center justify-center self-start rounded px-1 text-xs font-bold",
                      isToday ? "bg-pink-500 text-black" : "text-ink-2",
                    ].join(" ")}
                  >
                    {d.getDate()}
                  </span>
                  {dayShops.length > 0 && (
                    <span className="mt-auto flex flex-col gap-0.5">
                      {dayShops.slice(0, 4).map((sk) => (
                        <span
                          key={sk}
                          className={`block h-1.5 w-full ${shopColor(sk === UNKNOWN_SHOP ? null : sk).dot}`}
                          title={sk === UNKNOWN_SHOP ? "Other" : sk}
                        />
                      ))}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </Card>

      {/* Search or status results: the same log as every other list. */}
      {resultsMode !== null && (
        <div className="mt-4 space-y-4">
          {searchLoading && searchResults === null && filterResults === null && (
            <p className="text-base text-ink-2">Loading sales…</p>
          )}
          {searchError && (
            <p className="rounded-lg border border-red-700 bg-red-950/60 p-3 text-base text-red-200">{searchError}</p>
          )}
          {!searchError &&
            resultLogs.map((log) => (
              <LogCard
                key={log.title}
                title={
                  <>
                    {log.title} <span className="font-normal text-ink-3">{log.rows.length}</span>
                  </>
                }
                actions={
                  log.clear ? (
                    <button
                      type="button"
                      onClick={() => (resultsMode === "shops" ? setActiveShops(null) : clearResults())}
                      className={`${BTN_SECONDARY} h-9 px-3 text-sm`}
                    >
                      Clear
                    </button>
                  ) : null
                }
              >
                {log.rows.length === 0 ? (
                  <p className="px-4 py-4 text-base text-ink-2">{log.empty}</p>
                ) : (
                  <LogFolds
                    rows={log.rows}
                    dayOf={(s) => isoDate(new Date(s.starts_at))}
                    today={isoDate(today)}
                    newestFirst={sortDir === "desc"}
                    row={(s, odd) => (
                      <LogRow
                        odd={odd}
                        left={s.shop}
                        title={s.title ?? s.shop}
                        chip={null}
                        note={s.notes}
                        muted={new Date(s.ends_at).getTime() < Date.now()}
                        onOpen={() => setSheet({ kind: "sale", id: s.id })}
                        action={<StatusButtons value={s.status} onChange={(next) => void setSearchResultStatus(s.id, next)} />}
                      />
                    )}
                  />
                )}
              </LogCard>
            ))}
        </div>
      )}

      {/* The tapped day's log, right under the month. */}
      <div ref={dayDetailRef} className="mt-4 scroll-mt-2">
        <LogCard title={dayName(selectedKey)}>
          {loading && <p className="px-4 py-4 text-base text-ink-2">Loading…</p>}
          {error && <p className="m-3 rounded-lg border border-red-700 bg-red-950/60 p-3 text-base text-red-200">{error}</p>}
          {!loading && !error && selectedEvents.length === 0 && (
            <p className="px-4 py-4 text-base text-ink-2">Nothing on this day.</p>
          )}
          {selectedEvents.length > 0 && (
            <ul>
              {selectedEvents.map((ev, i) => (
                <li key={eventKey(ev, i)}>
                  <LogRow
                    odd={false}
                    left={ev.shop ?? KIND_WORD[ev.type]}
                    under={ev.type === "flash_sale" ? undefined : KIND_WORD[ev.type]}
                    title={ev.title}
                    chip={ev.type === "flash_sale" ? null : ev.status ? <StatusPill status={ev.status} /> : null}
                    note={ev.notes}
                    onOpen={() => setSheet({ kind: "event", key: eventKey(ev, i) })}
                    action={
                      ev.type === "flash_sale" && ev.flash_sale_id ? (
                        <StatusButtons
                          value={ev.status}
                          onChange={(next) => {
                            void setFlashSaleStatus(ev.flash_sale_id!, next);
                            setSearchResultStatusLocal(ev.flash_sale_id!, next);
                          }}
                        />
                      ) : undefined
                    }
                  />
                </li>
              ))}
            </ul>
          )}
        </LogCard>
      </div>

      <ItemSheet
        item={sheetItem}
        onClose={() => setSheet(null)}
        onStatus={(next) => {
          if (sheet?.kind === "sale") void setSearchResultStatus(sheet.id, next);
          else if (sheetEvent?.flash_sale_id) {
            void setFlashSaleStatus(sheetEvent.flash_sale_id, next);
            if (allSales) void setSearchResultStatusLocal(sheetEvent.flash_sale_id, next);
          }
        }}
      />
    </div>
  );
}
