"use client";

import Link from "next/link";
import { useState } from "react";
import { Badge } from "@/components/badge";
import { Block, Empty } from "@/components/block";
import { LinkPending } from "@/components/link-pending";
import { type MonthOut, FORECAST } from "@/lib/account";
import { formatMoney, monthShort } from "@/lib/finance";
import { TABS } from "@/lib/money-views";
import { Bars } from "./bars";

/** What leaves the account in each of the `months` around one, `shown`, as small bars and nothing else: the month after it is chosen, and a press chooses another. The amount of that one, over them, opens its month. */
export function MonthsBars({ months, shown }: { months: MonthOut[]; shown: string }) {
  const [chosen, choose] = useState(() => Math.min(months.findIndex((m) => m.month === shown) + 1, months.length - 1));
  if (months.every((m) => m.whole <= 0)) return <Block title="Mês a mês"><Empty>Nada sai da conta nestes meses, pelo que está lançado.</Empty></Block>;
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
      <Bars months={months} chosen={chosen} choose={choose} />
    </Block>
  );
}
