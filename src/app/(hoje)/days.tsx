"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { button } from "@/components/button";
import { reread } from "@/components/reread";
import { todayLocal } from "@/lib/time";
import type { dayNamed } from "@/lib/today";

/** `dots`: one for each thing that is open, true for one that is late. */
export type DayShown = ReturnType<typeof dayNamed> & { date: string; dots: boolean[]; list: React.ReactNode };

/** How many dots a day has at most. */
const DOTS = 4;

/** Reads the page again when the day of the person turns while it is open: what was of today is late then. */
function useTurn(today: string, timezone: string) {
  const router = useRouter();
  useEffect(() => {
    const look = () => {
      if (!document.hidden && todayLocal(timezone) !== today) void reread(router);
    };
    const each = setInterval(look, 30_000);
    document.addEventListener("visibilitychange", look);
    return () => {
      clearInterval(each);
      document.removeEventListener("visibilitychange", look);
    };
  }, [today, timezone, router]);
}

/** The strip of the seven days, and the list of the one that is pressed. All of them are in the page: a press asks the server nothing. */
export function Days({ days, timezone }: { days: DayShown[]; timezone: string }) {
  const today = days[0].date;
  // None is today, whichever day that is by then.
  const [pressed, setPressed] = useState<string | null>(null);
  const chosen = days.some((d) => d.date === pressed) ? pressed : today;
  useTurn(today, timezone);
  return (
    <div className="flex min-w-0 flex-col gap-2.5">
      <div role="group" aria-label="Dias" className="-m-1 flex gap-0.5 overflow-x-auto p-1 [scrollbar-width:none] desk:gap-1.5">
        {days.map((d) => {
          const on = d.date === chosen;
          return (
            <button
              key={d.date}
              type="button"
              aria-label={d.said}
              aria-pressed={on}
              onClick={() => setPressed(d.date === today ? null : d.date)}
              className={`press flex min-h-16.5 max-w-15 min-w-9.5 flex-1 flex-col items-center justify-center rounded-card ${on ? "bg-night text-on-night" : ""}`}
            >
              <span className={`text-nav font-semibold ${on ? "text-on-night-muted" : "text-muted"}`}>{d.short}</span>
              <span className="font-display text-title-2 leading-tight font-bold">{d.number}</span>
              <span aria-hidden className="mt-1 flex h-1.25 gap-0.75">
                {d.dots.slice(0, DOTS).map((late, i) => (
                  <span key={i} data-dot={late ? "late" : "open"} className={`size-1.25 rounded-full ${late ? (on ? "bg-[color-mix(in_srgb,var(--color-danger)_45%,var(--color-on-night))]" : "bg-danger") : on ? "bg-sun" : "bg-control"}`} />
                ))}
              </span>
            </button>
          );
        })}
      </div>
      {days.map((d) => (
        <section key={d.date} aria-label={d.long} data-day={d.date} hidden={d.date !== chosen}>
          {d.list}
        </section>
      ))}
    </div>
  );
}

/** All of the day is done: it says so, and opens what was, each to be put back. */
export function AllDone({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <div className="flex flex-col items-center gap-1 pt-5 pb-3 text-center">
        <p className="font-display text-title-2 font-bold">Tudo feito por hoje</p>
        <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className={button.tonal}>
          {open ? "Esconder o que foi feito" : "Ver o que foi feito"}
        </button>
      </div>
      {open ? children : null}
    </>
  );
}
