"use client";

import { useId, useRef, useState } from "react";
import { filledOf, starsAt, starsText, stepStars, typedStars } from "@/lib/stars";
import { STAR } from "./icons";

/** One star: its outline, and as much of it filled as `of` says. */
const Star = ({ of, className }: { of: number; className: string }) => (
  <svg aria-hidden viewBox="2.5 2.5 19 18" strokeWidth="1.6" strokeLinejoin="round" className={className}>
    <path d={STAR} className="fill-card stroke-control" />
    {of > 0 ? <path d={STAR} style={of < 1 ? { clipPath: `inset(0 ${(1 - of) * 100}% 0 0)` } : undefined} className="fill-sun stroke-ink" /> : null}
  </svg>
);

/**
 * The one control of a rating: five stars, in halves, by a press, by dragging along them or by the keyboard; for a screen
 * reader a slider. A second press on what it already says takes it away, as Delete does. What was saved is shown as it is
 * (4,3), and is sent as it is while nobody touches it. `small`: of a dish, in a line of its own. `focus`: the form it is in begins on it.
 */
export function Stars({ name, label, value = null, small = false, focus = false }: { name: string; label: string; value?: number | null; small?: boolean; focus?: boolean }) {
  const [now, setNow] = useState(value);
  const track = useRef<HTMLDivElement>(null);
  /** The press under way: what it said before it, where it began, and whether it was dragged. */
  const press = useRef<{ before: number | null; x: number; dragged: boolean } | null>(null);
  const id = useId();
  const under = (x: number) => {
    const box = track.current!.getBoundingClientRect();
    return starsAt((x - box.left) / box.width);
  };
  const keys: Record<string, () => number | null> = {
    ArrowRight: () => stepStars(now, true),
    ArrowUp: () => stepStars(now, true),
    ArrowLeft: () => stepStars(now, false),
    ArrowDown: () => stepStars(now, false),
    Home: () => 1,
    End: () => 5,
    Delete: () => null,
    Backspace: () => null,
  };
  return (
    <div className={`flex min-w-0 flex-wrap items-center ${small ? "gap-x-2" : "flex-col items-start"}`}>
      <span id={id} className={small ? "sr-only" : "text-label"}>
        {label}
      </span>
      <span className="flex max-w-full items-center gap-3">
        <div
          ref={track}
          role="slider"
          tabIndex={0}
          data-focus={focus ? "" : undefined}
          aria-labelledby={id}
          aria-valuemin={0}
          aria-valuemax={5}
          aria-valuenow={now ?? 0}
          aria-valuetext={starsText(now)}
          onPointerDown={(e) => {
            if (e.button !== 0) return;
            press.current = { before: now, x: e.clientX, dragged: false };
            e.currentTarget.setPointerCapture(e.pointerId);
            setNow(under(e.clientX));
          }}
          onPointerMove={(e) => {
            if (!press.current) return;
            if (Math.abs(e.clientX - press.current.x) > 4) press.current.dragged = true;
            if (press.current.dragged) setNow(under(e.clientX));
          }}
          onPointerUp={(e) => {
            const { before, dragged } = press.current ?? { before: null, dragged: true };
            press.current = null;
            if (!dragged && before === under(e.clientX)) setNow(null);
          }}
          // The finger went on to scroll the page.
          onPointerCancel={() => {
            if (press.current) setNow(press.current.before);
            press.current = null;
          }}
          onKeyDown={(e) => {
            const to = keys[e.key];
            if (!to || e.altKey || e.ctrlKey || e.metaKey) return;
            e.preventDefault();
            setNow(to());
          }}
          className={`flex min-h-[44px] min-w-0 cursor-pointer touch-pan-y items-center rounded-field select-none ${small ? "" : "-ml-1"}`}
        >
          {[0, 1, 2, 3, 4].map((i) => (
            // The room between two stars is of the stars, so that none is without an answer.
            <span key={i} className={`min-w-0 ${small ? "px-0.5" : "px-1"}`}>
              <Star of={filledOf(now, i)} className={`max-w-full ${small ? "size-7" : "size-9"}`} />
            </span>
          ))}
        </div>
        <span aria-hidden className={`min-w-8 shrink-0 font-semibold ${small ? "text-label" : "text-title-2"}`}>
          {now === null ? "" : typedStars(now)}
        </span>
      </span>
      <input type="hidden" name={name} value={typedStars(now)} />
    </div>
  );
}
