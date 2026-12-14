import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { BTN_PRIMARY, BTN_SECONDARY, Card, FIELD } from "../ui/Card";

import { del, get, patch } from "../lib/api";
import type {
  Edition,
  LibraryEntry,
  LibraryStatus,
  Work,
} from "../lib/types";

const STATUS_OPTIONS: LibraryStatus[] = [
  "upcoming",
  "ordered",
  "shipped",
  "owned",
  "for_sale",
  "sold",
  "missed",
];

const STATUS_CHIP: Record<LibraryStatus, string> = {
  // Filled pills, the whole pill in its color (Dec 2026 redesign).
  upcoming: "bg-amber-400 text-black",
  ordered: "bg-sky-400 text-black",
  shipped: "bg-violet-400 text-black",
  owned: "bg-emerald-400 text-black",
  for_sale: "bg-fuchsia-400 text-black",
  sold: "bg-zinc-400 text-black",
  missed: "bg-rose-400 text-black",
};

// Server-side limit for a single search response. The library can hold
// unlimited books — we just never load them all into the browser. If a
// search hits this ceiling we tell the user to refine.
const PAGE_LIMIT = 100;

// The /library edge function now returns each entry with its edition
// and work embedded inline, so a single GET hydrates everything we
// need to render a row.
type LibraryEntryWithEmbeds = LibraryEntry & {
  edition: (Edition & { work: Work | null }) | null;
};

type Row = {
  entry: LibraryEntry;
  edition: Edition | null;
  work: Work | null;
};

function rowFromEmbed(item: LibraryEntryWithEmbeds): Row {
  // Pull the embedded edition + work apart so each shape matches the
  // plain types LibraryRow expects.
  const { edition: embedded, ...entry } = item;
  if (!embedded) {
    return { entry: entry as LibraryEntry, edition: null, work: null };
  }
  const { work, ...edition } = embedded;
  return {
    entry: entry as LibraryEntry,
    edition: edition as Edition,
    work: work ?? null,
  };
}

export function Library() {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<LibraryStatus | "all">(
    "all",
  );
  const [query, setQuery] = useState("");
  // Tracks whether we actually ran a search. Used to distinguish
  // "empty state — type to search" from "we searched and got 0 hits".
  const [hasSearched, setHasSearched] = useState(false);
  const [truncated, setTruncated] = useState(false);

  // Bumped on every status change / remove so the search effect can
  // ignore late responses from cancelled requests.
  const requestSeq = useRef(0);

  /**
   * Run a server-side search. The library can be arbitrarily large
   * (3000+ books), so we never bulk-load — only what matches `q` and/or
   * `statusFilter`, capped at PAGE_LIMIT. The endpoint embeds
   * edition + work in each row so this is a single round trip.
   */
  async function runSearch(q: string, status: LibraryStatus | "all") {
    const seq = ++requestSeq.current;
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (q) params.set("q", q);
      if (status !== "all") params.set("status_filter", status);
      params.set("limit", String(PAGE_LIMIT));
      const data = await get<LibraryEntryWithEmbeds[]>(
        `/library?${params.toString()}`,
      );
      // Drop the response if a newer search has already been kicked off.
      if (seq !== requestSeq.current) return;
      setRows(data.map(rowFromEmbed));
      setTruncated(data.length >= PAGE_LIMIT);
      setHasSearched(true);
    } catch (e: unknown) {
      if (seq !== requestSeq.current) return;
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      if (seq === requestSeq.current) setLoading(false);
    }
  }

  // Debounced search: refire 300ms after the user stops typing / changes
  // the status filter. If both inputs are empty we clear results and
  // show the prompt-to-search empty state — no fetch at all.
  useEffect(() => {
    const q = query.trim();
    if (!q && statusFilter === "all") {
      requestSeq.current++; // cancel any in-flight
      setRows([]);
      setTruncated(false);
      setHasSearched(false);
      setError(null);
      setLoading(false);
      return;
    }
    const timer = setTimeout(() => {
      void runSearch(q, statusFilter);
    }, 300);
    return () => clearTimeout(timer);
  }, [query, statusFilter]);

  async function setStatus(entryId: string, status: LibraryStatus) {
    // Optimistic — flip the chip immediately, then PATCH. If the
    // server rejects we surface the error and re-run the current
    // search to resync.
    setRows((prev) =>
      prev.map((r) =>
        r.entry.id === entryId
          ? { ...r, entry: { ...r.entry, status } }
          : r,
      ),
    );
    try {
      await patch<LibraryEntry>(`/library/${entryId}`, { status });
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e));
      void runSearch(query.trim(), statusFilter);
    }
  }

  /**
   * Remove a library entry. Optimistic — drop it from the visible list
   * immediately, then DELETE on the server. If the server rejects the
   * delete (e.g. transient network error) we restore the row so Janelle
   * doesn't lose track of it. Note this only deletes the *library entry*
   * (the "this is in my collection" row); the underlying work + edition
   * stay around so the same book can be re-added later or referenced
   * from drops/calendar events.
   */
  async function removeEntry(entryId: string) {
    const prev = rows;
    setRows(rows.filter((r) => r.entry.id !== entryId));
    setError(null);
    try {
      await del(`/library/${entryId}`);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e));
      setRows(prev);
    }
  }

  /**
   * Replace the cached `work` for every row whose edition references the
   * given work id. Called after the inline title-edit form on a row PATCHes
   * /works/{id} so the UI reflects the new title without a full reload.
   */
  function replaceWork(updated: Work) {
    setRows((prev) =>
      prev.map((r) =>
        r.edition?.work_id === updated.id ? { ...r, work: updated } : r,
      ),
    );
  }

  const showingEmptyState =
    !loading && !error && rows.length === 0 && !hasSearched;
  const showingNoResults =
    !loading && !error && rows.length === 0 && hasSearched;

  const statusLabel = useMemo(() => {
    if (statusFilter === "all") return "all statuses";
    return statusFilter.replace("_", " ");
  }, [statusFilter]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-xl font-bold text-ink">Library</h1>
        <Link to="/capture" className={`${BTN_PRIMARY} h-11 px-4`}>
          + Add edition
        </Link>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {/* 16px+ input: iOS Safari won't zoom in on focus. autoFocus kept so
            the keyboard still pops up on arrival. */}
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search title, author, or series…"
          className={`${FIELD} h-11 min-w-[200px] flex-1`}
          autoFocus
        />
        <select
          value={statusFilter}
          onChange={(e) =>
            setStatusFilter(e.target.value as LibraryStatus | "all")
          }
          className={`${FIELD} h-11 px-2`}
        >
          <option value="all">All statuses</option>
          {STATUS_OPTIONS.map((s) => (
            <option key={s} value={s}>
              {s.replace("_", " ")}
            </option>
          ))}
        </select>
        {(query || statusFilter !== "all") && (
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setStatusFilter("all");
            }}
            className={`${BTN_SECONDARY} h-11 px-3 text-sm`}
          >
            Clear
          </button>
        )}
      </div>

      {loading && <p className="text-base text-ink-2">Searching…</p>}
      {error && (
        <p className="rounded-lg border border-red-700 bg-red-950/60 p-3 text-base text-red-200">
          {error}
        </p>
      )}

      {showingEmptyState && (
        <Card title="Search your library" padded>
          <p className="text-base text-ink-2">
            Type a title, author, or series above — or pick a status to
            browse. Your library isn't loaded into the browser, so it can
            grow as large as you want without slowing this page down.
          </p>
        </Card>
      )}

      {showingNoResults && (
        <p className="text-base text-ink-2">
          No books match{" "}
          {query ? <>“{query}”</> : <>that filter</>} in {statusLabel}.
        </p>
      )}

      {rows.length > 0 && (
        <Card
          title={
            truncated
              ? `First ${PAGE_LIMIT} matches`
              : `${rows.length} ${rows.length === 1 ? "book" : "books"}`
          }
        >
          {truncated && (
            <p className="border-b border-card-edge px-4 py-2 text-sm text-ink-3">
              Refine your search to narrow further.
            </p>
          )}
          <ul className="overflow-hidden rounded-b-card">
            {rows.map((row, i) => (
              <li key={row.entry.id}>
                <LibraryRow
                  row={row}
                  odd={i % 2 === 1}
                  onSetStatus={(s) => void setStatus(row.entry.id, s)}
                  onRemove={() => void removeEntry(row.entry.id)}
                  onWorkUpdated={replaceWork}
                />
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}

function LibraryRow({
  row,
  odd,
  onSetStatus,
  onRemove,
  onWorkUpdated,
}: {
  row: Row;
  /** Every other line a soft pink tint, like the day bands in the logs. */
  odd: boolean;
  onSetStatus: (s: LibraryStatus) => void;
  onRemove: () => void;
  onWorkUpdated: (work: Work) => void;
}) {
  const { entry, edition, work } = row;
  const [open, setOpen] = useState(false);

  // Inline title edit. `editingTitle === null` means we're not editing;
  // a string means the input is open and holding the current draft.
  const [editingTitle, setEditingTitle] = useState<string | null>(null);
  const [savingTitle, setSavingTitle] = useState(false);
  const [titleError, setTitleError] = useState<string | null>(null);

  function confirmRemove() {
    const title = work?.title ?? "this book";
    if (window.confirm(`Remove "${title}" from your library?`)) {
      onRemove();
    }
  }

  async function saveTitle() {
    if (!work || editingTitle === null) return;
    const next = editingTitle.trim();
    if (!next) {
      setTitleError("Title can't be empty.");
      return;
    }
    if (next === work.title) {
      setEditingTitle(null);
      setTitleError(null);
      return;
    }
    setSavingTitle(true);
    setTitleError(null);
    try {
      const updated = await patch<Work>(`/works/${work.id}`, { title: next });
      onWorkUpdated(updated);
      setEditingTitle(null);
    } catch (e: unknown) {
      setTitleError(e instanceof Error ? e.message : String(e));
    } finally {
      setSavingTitle(false);
    }
  }

  return (
    <div className={`border-b border-card-edge/70 ${odd ? "bg-band" : ""}`}>
      <div className="flex min-h-[56px] items-center gap-3 px-4 py-2">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="flex min-w-0 flex-1 items-center gap-3 text-left focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-pink-300"
          aria-expanded={open}
        >
          <span
            className={[
              "inline-block w-4 shrink-0 text-pink-300 transition-transform",
              open ? "rotate-90" : "",
            ].join(" ")}
            aria-hidden
          >
            ▶
          </span>
          <div className="min-w-0 flex-1">
            <div className="break-words text-base font-bold text-ink">
              {work?.title ?? "Unknown title"}
              {work?.series && (
                <span className="font-normal text-ink-3">
                  {" "}
                  — {work.series}
                  {work.series_number != null && ` #${work.series_number}`}
                </span>
              )}
            </div>
            {work?.author && (
              <div className="break-words text-sm text-ink-3">{work.author}</div>
            )}
          </div>
        </button>
        <div className="flex shrink-0 flex-col items-end gap-1">
          <select
            value={entry.status}
            onChange={(e) => onSetStatus(e.target.value as LibraryStatus)}
            className={[
              "h-8 rounded-md px-2 text-xs font-bold",
              STATUS_CHIP[entry.status],
            ].join(" ")}
            style={{ boxShadow: "inset 0 0 0 1px rgba(0,0,0,.25)" }}
          >
            {STATUS_OPTIONS.map((s) => (
              <option key={s} value={s} className="bg-card text-ink">
                {s.replace("_", " ")}
              </option>
            ))}
          </select>
          {edition?.release_date && (
            <span className="text-xs tabular-nums text-ink-3">
              {edition.release_date}
            </span>
          )}
        </div>
      </div>

      {open && (
        <div className="space-y-1.5 px-4 pb-4 pl-11 text-sm text-ink-2">
          {work && (
            <div>
              {editingTitle === null ? (
                <button
                  type="button"
                  onClick={() => {
                    setEditingTitle(work.title ?? "");
                    setTitleError(null);
                  }}
                  className={`${BTN_SECONDARY} h-9 px-3 text-sm`}
                >
                  Edit title
                </button>
              ) : (
                <div className="flex flex-col gap-1">
                  <div className="flex items-center gap-2">
                    <input
                      autoFocus
                      value={editingTitle}
                      onChange={(e) => setEditingTitle(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") void saveTitle();
                        if (e.key === "Escape") {
                          setEditingTitle(null);
                          setTitleError(null);
                        }
                      }}
                      disabled={savingTitle}
                      className={`${FIELD} h-10 min-w-0 flex-1`}
                      placeholder="Book title"
                    />
                    <button
                      type="button"
                      onClick={() => void saveTitle()}
                      disabled={savingTitle}
                      className={`${BTN_PRIMARY} h-10 px-3 text-sm`}
                    >
                      {savingTitle ? "Saving…" : "Save"}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingTitle(null);
                        setTitleError(null);
                      }}
                      disabled={savingTitle}
                      className={`${BTN_SECONDARY} h-10 px-3 text-sm`}
                    >
                      Cancel
                    </button>
                  </div>
                  {titleError && (
                    <div className="text-red-300">{titleError}</div>
                  )}
                </div>
              )}
            </div>
          )}
          {edition?.edition_name && (
            <div>
              <span className="font-bold text-ink-3">Edition: </span>
              {edition.edition_name}
            </div>
          )}
          {edition?.publisher_or_shop && (
            <div>
              <span className="font-bold text-ink-3">Shop: </span>
              {edition.publisher_or_shop}
            </div>
          )}
          {edition?.retailer && (
            <div>
              <span className="font-bold text-ink-3">Retailer: </span>
              {edition.retailer}
            </div>
          )}
          {edition?.isbn && (
            <div>
              <span className="font-bold text-ink-3">ISBN: </span>
              {edition.isbn}
            </div>
          )}
          {edition?.special_features && (
            <div>
              <span className="font-bold text-ink-3">Features: </span>
              {edition.special_features}
            </div>
          )}
          {entry.condition && (
            <div>
              <span className="font-bold text-ink-3">Condition: </span>
              {entry.condition}
            </div>
          )}
          {entry.purchase_price && (
            <div>
              <span className="font-bold text-ink-3">Paid: </span>
              {entry.purchase_price}
            </div>
          )}
          {entry.notes && (
            <div className="break-words">
              <span className="font-bold text-ink-3">Notes: </span>
              {entry.notes}
            </div>
          )}
          <div className="flex items-center gap-3 pt-2">
            <Link
              to={`/editions/${entry.edition_id}`}
              className={`${BTN_SECONDARY} h-10 px-3 text-sm`}
            >
              Open full details →
            </Link>
            <button
              type="button"
              onClick={confirmRemove}
              className="ml-auto h-10 rounded-lg border border-red-700 px-3 text-sm font-bold text-red-300 shadow-tile hover:bg-red-950/40 active:shadow-press"
            >
              Remove from library
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
