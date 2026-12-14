import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import { BTN_PRIMARY, BTN_SECONDARY, FIELD } from "../ui/Card";

import { NotifyToggle } from "../components/NotifyToggle";
import { pacificDay } from "../lib/alerts";
import { del, get, patch, post } from "../lib/api";
import type {
  Edition,
  LibraryEntry,
  LibraryStatus,
  Order,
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
  upcoming: "bg-amber-400 text-black",
  ordered: "bg-sky-400 text-black",
  shipped: "bg-violet-400 text-black",
  owned: "bg-emerald-400 text-black",
  for_sale: "bg-fuchsia-400 text-black",
  sold: "bg-zinc-400 text-black",
  missed: "bg-rose-400 text-black",
};

const INPUT_DARK = `${FIELD} h-11 w-full`;

export function EditionDetail() {
  const { id } = useParams<{ id: string }>();
  const [edition, setEdition] = useState<Edition | null>(null);
  const [work, setWork] = useState<Work | null>(null);
  const [entries, setEntries] = useState<LibraryEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Editable buffer for the (single) library entry, if it exists.
  const entry = entries[0] ?? null;
  const [notes, setNotes] = useState("");
  const [savingNotes, setSavingNotes] = useState(false);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    (async () => {
      try {
        const ed = await get<Edition>(`/editions/${id}`);
        if (cancelled) return;
        setEdition(ed);
        const [wk, libs] = await Promise.all([
          get<Work>(`/works/${ed.work_id}`).catch(() => null),
          get<LibraryEntry[]>(`/library?edition_id=${id}`).catch(
            () => [] as LibraryEntry[],
          ),
        ]);
        if (cancelled) return;
        setWork(wk);
        setEntries(libs);
        setNotes(libs[0]?.notes ?? "");
      } catch (e: unknown) {
        if (!cancelled) setError(e instanceof Error ? e.message : String(e));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [id]);

  async function setStatus(s: LibraryStatus) {
    if (!entry) return;
    setEntries((prev) => prev.map((e) => ({ ...e, status: s })));
    try {
      await patch<LibraryEntry>(`/library/${entry.id}`, { status: s });
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  async function saveNotes() {
    if (!entry) return;
    setSavingNotes(true);
    try {
      const updated = await patch<LibraryEntry>(`/library/${entry.id}`, {
        notes: notes.trim() === "" ? null : notes,
      });
      setEntries([updated, ...entries.slice(1)]);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setSavingNotes(false);
    }
  }

  const meta = useMemo(() => {
    if (!edition) return [] as Array<[string, string | null | undefined]>;
    return [
      ["Edition", edition.edition_name],
      ["Publisher / shop", edition.publisher_or_shop],
      ["Retailer", edition.retailer],
      ["Release date", edition.release_date],
      ["Edition size", edition.edition_size?.toString() ?? null],
      ["ISBN", edition.isbn],
      ["Special features", edition.special_features],
    ];
  }, [edition]);

  if (loading && !edition) {
    return <p className="text-sm text-ink-3">Loading…</p>;
  }
  if (error && !edition) {
    return (
      <p className="text-sm text-red-300 border border-red-700 bg-red-950/60 rounded-lg p-2">
        {error}
      </p>
    );
  }
  if (!edition) {
    return <p className="text-sm text-ink-3">Not found.</p>;
  }

  return (
    <div className="space-y-4">
      <div className="text-xs">
        <Link to="/library" className="text-ink-3 hover:underline">
          ← Back to library
        </Link>
      </div>

      <div className="flex gap-4">
        <div className="h-44 w-32 shrink-0 overflow-hidden rounded-lg border border-card-edge bg-card shadow-tile">
          {edition.cover_url && (
            <img
              src={edition.cover_url}
              alt=""
              className="w-full h-full object-cover"
            />
          )}
        </div>
        <div className="flex-1 min-w-0">
          <h1 className="text-xl font-bold text-ink">
            {work?.title ?? "Untitled"}
          </h1>
          {work?.author && (
            <p className="text-sm text-ink-2">{work.author}</p>
          )}
          {work?.series && (
            <p className="text-xs text-ink-3">
              {work.series}
              {work.series_number != null && ` #${work.series_number}`}
            </p>
          )}
          {entry && (
            <div className="mt-3 flex items-center gap-2">
              <span className="text-xs text-ink-3">Status:</span>
              <select
                value={entry.status}
                onChange={(e) => void setStatus(e.target.value as LibraryStatus)}
                className={[
                  "h-8 rounded-md px-2 text-xs font-bold",
                  STATUS_CHIP[entry.status],
                ].join(" ")}
              >
                {STATUS_OPTIONS.map((s) => (
                  <option key={s} value={s} className="bg-card text-ink">
                    {s.replace("_", " ")}
                  </option>
                ))}
              </select>
            </div>
          )}
          {/* Notifications for this edition's own dates. Each is
              labelled, because three unlabelled bells in a row would be
              indistinguishable once they're all lit. Only rendered when
              the date exists — with nothing to resolve, the sender would
              have nothing to fire on. */}
          {(edition.release_date ||
            edition.preorder_start_at ||
            edition.preorder_end_at) && (
            <div className="mt-3 space-y-1.5">
              {edition.release_date && (
                <div className="flex items-center gap-2">
                  <span className="text-xs text-ink-3 w-28 shrink-0">
                    Release day
                  </span>
                  <NotifyToggle
                    target={{
                      kind: "release",
                      sourceId: edition.id,
                      notifyDay: edition.release_date.slice(0, 10),
                    }}
                  />
                </div>
              )}
              {edition.preorder_start_at && (
                <div className="flex items-center gap-2">
                  <span className="text-xs text-ink-3 w-28 shrink-0">
                    Pre-order opens
                  </span>
                  <NotifyToggle
                    target={{
                      kind: "preorder_open",
                      sourceId: edition.id,
                      notifyDay: pacificDay(edition.preorder_start_at),
                    }}
                  />
                </div>
              )}
              {edition.preorder_end_at && (
                <div className="flex items-center gap-2">
                  <span className="text-xs text-ink-3 w-28 shrink-0">
                    Pre-order closes
                  </span>
                  <NotifyToggle
                    target={{
                      kind: "preorder_close",
                      sourceId: edition.id,
                      notifyDay: pacificDay(edition.preorder_end_at),
                    }}
                  />
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {error && (
        <p className="text-sm text-red-300 border border-red-700 bg-red-950/60 rounded-lg p-2">
          {error}
        </p>
      )}

      <div className="card">
        <div className="flex min-h-[50px] items-center gap-2 rounded-t-card border-b-[3px] border-pink-500 bg-card-head px-4 py-2 text-lg font-bold text-ink">
          Edition details
        </div>
        <dl className="divide-y divide-card-edge">
          {meta.map(([k, v]) => (
            <div key={k} className="flex px-4 py-2.5 text-base">
              <dt className="w-36 shrink-0 text-sm font-bold text-ink-3">{k}</dt>
              <dd className="flex-1 text-ink">
                {v || <span className="text-ink-3/70">—</span>}
              </dd>
            </div>
          ))}
        </dl>
      </div>

      {edition && <OrdersPanel editionId={edition.id} />}

      {entry && (
        <div className="card">
          <div className="flex min-h-[50px] items-center gap-2 rounded-t-card border-b-[3px] border-pink-500 bg-card-head px-4 py-2 text-lg font-bold text-ink">
            Your copy
          </div>
          <dl className="divide-y divide-card-edge">
            <Row label="Condition" value={entry.condition} />
            <Row label="Purchase price" value={entry.purchase_price} />
            <Row label="Sale price" value={entry.sale_price} />
            <Row
              label="Status changed"
              value={new Date(entry.status_changed_at).toLocaleString()}
            />
          </dl>
          <div className="px-3 py-2 border-t border-card-edge">
            <label className="block text-xs text-ink-3 mb-1">Notes</label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={3}
              className={INPUT_DARK}
            />
            <div className="mt-2">
              <button
                onClick={() => void saveNotes()}
                disabled={savingNotes || notes === (entry.notes ?? "")}
                className={`${BTN_PRIMARY} h-11 px-4 text-sm`}
              >
                {savingNotes ? "Saving…" : "Save notes"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Row({
  label,
  value,
}: {
  label: string;
  value: string | null | undefined;
}) {
  return (
    <div className="flex px-4 py-2.5 text-base">
      <dt className="w-36 shrink-0 text-sm font-bold text-ink-3">{label}</dt>
      <dd className="flex-1 text-ink">
        {value || <span className="text-ink-3/70">—</span>}
      </dd>
    </div>
  );
}

type OrderForm = {
  vendor: string;
  order_date: string;
  ship_date: string;
  delivery_date: string;
  tracking_number: string;
};

const EMPTY_ORDER: OrderForm = {
  vendor: "",
  order_date: "",
  ship_date: "",
  delivery_date: "",
  tracking_number: "",
};

function OrdersPanel({ editionId }: { editionId: string }) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState<OrderForm>(EMPTY_ORDER);
  const [saving, setSaving] = useState(false);

  async function load() {
    setLoading(true);
    setErr(null);
    try {
      const data = await get<Order[]>(`/orders?edition_id=${editionId}`);
      setOrders(data);
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editionId]);

  async function onAdd(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setErr(null);
    try {
      const created = await post<Order>("/orders", {
        edition_id: editionId,
        vendor: form.vendor.trim() || null,
        order_date: form.order_date || null,
        ship_date: form.ship_date || null,
        delivery_date: form.delivery_date || null,
        tracking_number: form.tracking_number.trim() || null,
      });
      setOrders((prev) => [...prev, created]);
      setForm(EMPTY_ORDER);
      setAdding(false);
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  }

  async function patchOrder(id: string, patchBody: Partial<OrderForm>) {
    try {
      const updated = await patch<Order>(`/orders/${id}`, {
        vendor: patchBody.vendor ?? undefined,
        order_date: patchBody.order_date || null,
        ship_date: patchBody.ship_date || null,
        delivery_date: patchBody.delivery_date || null,
        tracking_number: patchBody.tracking_number ?? undefined,
      });
      setOrders((prev) => prev.map((o) => (o.id === id ? updated : o)));
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : String(e));
    }
  }

  async function removeOrder(id: string) {
    const prev = orders;
    setOrders(prev.filter((o) => o.id !== id));
    try {
      await del(`/orders/${id}`);
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : String(e));
      setOrders(prev);
    }
  }

  return (
    <div className="card">
      <div className="flex min-h-[50px] items-center gap-2 rounded-t-card border-b-[3px] border-pink-500 bg-card-head px-4 py-2">
        <span className="text-lg font-bold text-ink">
          Orders & shipping
        </span>
        <button
          onClick={() => setAdding((v) => !v)}
          className={`${BTN_SECONDARY} ml-auto h-9 px-3 text-sm`}
        >
          {adding ? "Cancel" : "+ Add order"}
        </button>
      </div>

      {err && (
        <p className="text-sm text-red-300 border-b border-red-700 bg-red-950/60 rounded-lg p-2">
          {err}
        </p>
      )}

      {loading && (
        <p className="text-sm text-ink-3 px-3 py-2">Loading orders…</p>
      )}

      {!loading && orders.length === 0 && !adding && (
        <p className="text-sm text-ink-3 px-3 py-2">
          No orders logged for this edition yet.
        </p>
      )}

      {orders.length > 0 && (
        <div className="divide-y divide-card-edge">
          {orders.map((o) => (
            <OrderRow
              key={o.id}
              order={o}
              onPatch={(p) => void patchOrder(o.id, p)}
              onDelete={() => void removeOrder(o.id)}
            />
          ))}
        </div>
      )}

      {adding && (
        <form
          onSubmit={onAdd}
          className="border-t border-card-edge p-3 grid grid-cols-2 gap-2 text-sm"
        >
          <label className="block">
            <span className="block text-xs text-ink-3">Vendor</span>
            <input
              value={form.vendor}
              onChange={(e) => setForm({ ...form, vendor: e.target.value })}
              className={INPUT_DARK}
            />
          </label>
          <label className="block">
            <span className="block text-xs text-ink-3">Tracking #</span>
            <input
              value={form.tracking_number}
              onChange={(e) =>
                setForm({ ...form, tracking_number: e.target.value })
              }
              className={INPUT_DARK}
            />
          </label>
          <label className="block">
            <span className="block text-xs text-ink-3">Order date</span>
            <input
              type="date"
              value={form.order_date}
              onChange={(e) => setForm({ ...form, order_date: e.target.value })}
              className={INPUT_DARK}
            />
          </label>
          <label className="block">
            <span className="block text-xs text-ink-3">Ship date</span>
            <input
              type="date"
              value={form.ship_date}
              onChange={(e) => setForm({ ...form, ship_date: e.target.value })}
              className={INPUT_DARK}
            />
          </label>
          <label className="block">
            <span className="block text-xs text-ink-3">Delivery date</span>
            <input
              type="date"
              value={form.delivery_date}
              onChange={(e) =>
                setForm({ ...form, delivery_date: e.target.value })
              }
              className={INPUT_DARK}
            />
          </label>
          <div className="col-span-2 flex gap-2">
            <button
              type="submit"
              disabled={saving}
              className={`${BTN_PRIMARY} h-11 px-4 text-sm`}
            >
              {saving ? "Saving…" : "Save order"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

function OrderRow({
  order,
  onPatch,
  onDelete,
}: {
  order: Order;
  onPatch: (p: Partial<OrderForm>) => void;
  onDelete: () => void;
}) {
  const [edit, setEdit] = useState(false);
  const [form, setForm] = useState<OrderForm>({
    vendor: order.vendor ?? "",
    order_date: order.order_date ?? "",
    ship_date: order.ship_date ?? "",
    delivery_date: order.delivery_date ?? "",
    tracking_number: order.tracking_number ?? "",
  });

  if (!edit) {
    return (
      <div className="px-3 py-2 text-sm flex items-center gap-3">
        <div className="flex-1 min-w-0">
          <div className="text-sm text-ink">
            {order.vendor || <span className="text-ink-3/70">No vendor</span>}
          </div>
          <div className="text-xs text-ink-3 flex gap-3 flex-wrap">
            {order.order_date && <span>Ordered {order.order_date}</span>}
            {order.ship_date && <span>Shipped {order.ship_date}</span>}
            {order.delivery_date && (
              <span>Delivered {order.delivery_date}</span>
            )}
            {order.tracking_number && (
              <span>Tracking {order.tracking_number}</span>
            )}
          </div>
        </div>
        <button
          onClick={() => setEdit(true)}
          className={`${BTN_SECONDARY} h-9 px-3 text-sm`}
        >
          Edit
        </button>
        <button
          onClick={onDelete}
          className={`${BTN_SECONDARY} h-9 px-3 text-sm`}
        >
          Delete
        </button>
      </div>
    );
  }

  return (
    <div className="px-3 py-2 grid grid-cols-2 gap-2 text-sm">
      <label className="block">
        <span className="block text-xs text-ink-3">Vendor</span>
        <input
          value={form.vendor}
          onChange={(e) => setForm({ ...form, vendor: e.target.value })}
          className={INPUT_DARK}
        />
      </label>
      <label className="block">
        <span className="block text-xs text-ink-3">Tracking #</span>
        <input
          value={form.tracking_number}
          onChange={(e) =>
            setForm({ ...form, tracking_number: e.target.value })
          }
          className={INPUT_DARK}
        />
      </label>
      <label className="block">
        <span className="block text-xs text-ink-3">Order date</span>
        <input
          type="date"
          value={form.order_date}
          onChange={(e) => setForm({ ...form, order_date: e.target.value })}
          className={INPUT_DARK}
        />
      </label>
      <label className="block">
        <span className="block text-xs text-ink-3">Ship date</span>
        <input
          type="date"
          value={form.ship_date}
          onChange={(e) => setForm({ ...form, ship_date: e.target.value })}
          className={INPUT_DARK}
        />
      </label>
      <label className="block col-span-2">
        <span className="block text-xs text-ink-3">Delivery date</span>
        <input
          type="date"
          value={form.delivery_date}
          onChange={(e) => setForm({ ...form, delivery_date: e.target.value })}
          className={INPUT_DARK}
        />
      </label>
      <div className="col-span-2 flex gap-2">
        <button
          onClick={() => {
            onPatch(form);
            setEdit(false);
          }}
          className={`${BTN_PRIMARY} h-11 px-4 text-sm`}
        >
          Save
        </button>
        <button
          onClick={() => setEdit(false)}
          className={`${BTN_SECONDARY} h-11 px-4 text-sm`}
        >
          Cancel
        </button>
      </div>
    </div>
  );
}
