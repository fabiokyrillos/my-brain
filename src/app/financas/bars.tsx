"use client";

import type { MonthOut } from "@/lib/account";
import { ratio } from "@/lib/chart";
import { monthShort } from "@/lib/finance";

/** What leaves the account in each of some months, as small bars with their names and nothing else; a press chooses one. On night, every one that is not chosen is a lighter night. */
export function Bars({ months, chosen, choose }: { months: MonthOut[]; chosen: number; choose: (at: number) => void }) {
  const largest = Math.max(...months.map((m) => m.whole));
  return (
    <div role="group" aria-label="O que sai da conta em cada mês" className={`flex h-28 ${months.length > 8 ? "gap-1" : "gap-1.5"}`}>
      {months.map((m, i) => (
        <button key={m.month} type="button" aria-pressed={i === chosen} aria-label={m.said} onClick={() => choose(i)} className="group/bar @container flex min-w-0 flex-1 flex-col justify-end gap-1.5 rounded-field">
          {/* The bar never has less than what its edge needs to be seen; its length is the part of the longest. */}
          <span className="flex min-h-0 w-full flex-1 items-end">
            <span
              style={{ height: `${ratio(m.whole, largest) * 100}%` }}
              className={`block min-h-1 w-full rounded-field ${i === chosen ? `border-[1.5px] border-ink bg-sun in-data-[on=panel]:border-sun ${m.ahead ? "border-dashed" : ""}` : `${m.ahead ? "foreseen" : "bg-night"} in-data-[on=panel]:border-transparent in-data-[on=panel]:bg-on-night-muted/55`}`}
            />
          </span>
          <span aria-hidden className={`fit-in-nav/46 w-full text-center leading-none ${i === chosen ? "font-bold" : "font-semibold text-muted"}`}>
            {monthShort(m.month)}
          </span>
        </button>
      ))}
    </div>
  );
}
