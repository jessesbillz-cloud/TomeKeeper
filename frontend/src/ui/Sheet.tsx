// An item opened from a log: on a phone it slides up from the bottom, on a
// computer it opens on the right. The log stays where it was underneath, and
// closing the panel puts you right back.
import { useEffect, type ReactNode } from "react";

export function Sheet({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  children: ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[60]" role="dialog" aria-modal="true">
      <button
        type="button"
        aria-label="Close"
        onClick={onClose}
        className="absolute inset-0 bg-black/60"
      />
      <div
        className="absolute inset-x-0 bottom-0 max-h-[85vh] overflow-y-auto rounded-t-[18px] border-t border-card-edge bg-card shadow-pop sm:inset-y-0 sm:left-auto sm:right-0 sm:max-h-none sm:w-[420px] sm:rounded-none sm:border-l sm:border-t-0"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        <header className="sticky top-0 z-10 flex min-h-[56px] items-center gap-3 border-b-[3px] border-pink-500 bg-card-head px-4 py-2">
          <h2 className="min-w-0 flex-1 text-lg font-bold leading-snug text-ink">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            className="h-11 shrink-0 rounded-lg border border-card-edge bg-card px-4 font-bold text-ink shadow-tile active:shadow-press"
          >
            Close
          </button>
        </header>
        <div className="space-y-4 p-4">{children}</div>
      </div>
    </div>
  );
}
