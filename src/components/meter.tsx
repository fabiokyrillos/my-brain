import { type Look, type Piece, ratio } from "@/lib/chart";

/** The looks of the pieces of a bar, and of a swatch that says what one is. */
export const LOOKS: Record<Look, string> = {
  done: "bg-night",
  other: "bg-control",
  /** What it is of the largest of its list, where the other bars are of a limit. */
  share: "bg-compare",
  none: "track",
  coming: "hatched",
  past: "bg-danger",
  "past-coming": "hatched [--hatch:var(--color-danger)] [--hatch-ground:var(--color-danger-tint)]",
  // The month of the account, on night. What passes the income is red, which alone is too dark there: its edge is what is seen.
  paid: "bg-on-night",
  due: "hatched [--hatch:var(--color-on-night)] [--hatch-ground:var(--color-night)]",
  foreseen: "border border-dashed border-forecast-tint",
  left: "bg-sun",
  "paid-past": "border border-on-night bg-danger",
  "due-past": "hatched [--hatch:var(--color-danger)] [--hatch-ground:var(--color-danger-tint)]",
  "foreseen-past": "border border-dashed border-on-night bg-danger",
};

/** What marks what is usual, on a bar and in its key: broken, as the line of a usual month in a chart is, where a limit is whole. */
export const USUAL_TICK = "w-0.5 rounded-[1px] usual-tick";

/**
 * The one bar: 8 px, always beside the same thing in words. Its track is a whole, so its length is the part that its words
 * tell of it: `done` of a `total`, or some `pieces` of it one after the other (`least`: the pixels one never goes under).
 * `mark`: where on it a limit is; `usual`: where what is usual is. `open`: with no track, for what is part of no whole: only the lengths of one list say something.
 * `label`: what it says, when nothing beside it does.
 */
export function Meter({ done = 0, total = 0, pieces, mark, usual, open = false, label }: { done?: number; total?: number; pieces?: (Piece & { least?: number })[]; mark?: number; usual?: number; open?: boolean; label?: string }) {
  const drawn = (pieces ?? [{ size: ratio(done, total), look: "done" as const, least: undefined }]).filter((p) => p.size > 0);
  const rest = Math.max(1 - drawn.reduce((n, p) => n + p.size, 0), 0);
  return (
    <span {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })} data-meter className="relative block w-full">
      <span className={`flex h-2 overflow-hidden rounded-full ${open ? "" : "track"}`}>
        {/* The gap between two pieces is inside the second one, and an edge is never of the box that grows: each ends exactly where its part does. */}
        {drawn.map((p, i) => (
          <span key={p.look} className="flex basis-0 transition-[flex-grow] duration-base" style={{ flexGrow: p.size * 100, minWidth: (p.least ?? 2) + (i ? 2 : 0) }}>
            <span data-piece={p.look} className={`min-w-0 flex-1 rounded-full ${i ? "ml-0.5" : ""} ${LOOKS[p.look]}`} />
          </span>
        ))}
        {rest > 0 ? <span className="basis-0" style={{ flexGrow: rest * 100 }} /> : null}
      </span>
      {mark === undefined ? null : <span data-mark className="absolute -top-1 -bottom-1 w-0.5 -translate-x-1/2 rounded-full bg-ink outline-1 outline-paper in-data-[on=panel]:bg-on-night in-data-[on=panel]:outline-night" style={{ left: `min(${mark * 100}%, 100% - 1px)` }} />}
      {usual === undefined ? null : <span data-usual className={`absolute -top-1 -bottom-1 -translate-x-1/2 outline-1 outline-paper ${USUAL_TICK}`} style={{ left: `min(${usual * 100}%, 100% - 1px)` }} />}
    </span>
  );
}
