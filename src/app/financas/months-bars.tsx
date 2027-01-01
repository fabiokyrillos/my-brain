"use client";

import Link from "next/link";
import { useState } from "react";
import { Badge } from "@/components/badge";
import { Block, Empty } from "@/components/block";
import { LinkPending } from "@/components/link-pending";
import { type MonthOut, FORECAST } from "@/lib/account";
import { ratio } from "@/lib/chart";
import { formatMoney, monthShort } from "@/lib/finance";
import { TABS } from "@/lib/money-views";

/** What leaves the account in each of the `months` around one, `shown`, as small bars and nothing else: the month after it is chosen, and a press chooses another. The amount of that one, over them, opens its month. */
export function MonthsBars({ months, shown }: { months: MonthOut[]; shown: string }) {
  const [chosen, choose] = useState(() => Math.min(months.findIndex((m) => m.month === shown) + 1, months.length - 1));
  const largest = Math.max(...months.map((m) => m.whole));
  if (largest <= 0) return <Block title="Mês a mês"><Empty>Nada sai da conta nestes meses, pelo que está lançado.</Empty></Block>;
  const at = months[chosen];
  const words = (
    <>
      {monthShort(at.month)} <span className="whitespace-nowrap">{formatMoney(at.whole)}</span>
    </>
  );
  return (
    <Block
      title="Mês a mês"
      action={
        <p aria-live="polite" className="flex flex-wrap items-center justify-end gap-x-2 font-semibold">
          {at.month === shown ? (
            <span>{words}</span>
          ) : (
            <Link href={`${TABS.resumo}?mes=${at.month}`} aria-label={`${at.open}: ${formatMoney(at.whole)}`} className="press relative inline-flex min-h-control items-center gap-1 rounded-full">
              {words}
              <LinkPending />
            </Link>
          )}
          {at.ahead || at.foreseen ? <Badge look="forecast">{FORECAST.toLowerCase()}</Badge> : null}
        </p>
      }
    >
      <div role="group" aria-label="O que sai da conta em cada mês" className="@container flex h-28 gap-1.5">
        {months.map((m, i) => (
          <button key={m.month} type="button" aria-pressed={i === chosen} aria-label={m.said} onClick={() => choose(i)} className="group/bar flex min-w-0 flex-1 flex-col justify-end gap-1.5 rounded-field">
            {/* The bar never has less than what its edge needs to be seen; its length is the part of the longest. */}
            <span className="flex min-h-0 w-full flex-1 items-end">
              <span
                style={{ height: `${ratio(m.whole, largest) * 100}%` }}
                className={`block min-h-1 w-full rounded-field ${i === chosen ? `border-[1.5px] border-ink bg-sun ${m.ahead ? "border-dashed" : ""}` : m.ahead ? "foreseen" : "bg-night"}`}
              />
            </span>
            <span aria-hidden className={`fit-in-nav/6 w-full text-center leading-none ${i === chosen ? "font-bold" : "font-semibold text-muted"}`}>
              {monthShort(m.month)}
            </span>
          </button>
        ))}
      </div>
    </Block>
  );
}
