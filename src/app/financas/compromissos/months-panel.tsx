"use client";

import Link from "next/link";
import { useState } from "react";
import { Empty } from "@/components/block";
import { fitted } from "@/components/figure";
import { Icon } from "@/components/icons";
import { LinkPending } from "@/components/link-pending";
import { Surface } from "@/components/surface";
import { type MonthOut, accountTitle } from "@/lib/account";
import { formatMoney } from "@/lib/finance";
import { TABS } from "@/lib/money-views";
import { Bars } from "../bars";

/** What opens "Compromissos" on a phone: what is foreseen to leave the account in one of the months ahead, the next one to begin with, and small bars to choose another. The amount opens its month in "Resumo". `nothing`: what it says when nothing leaves in any. */
export function MonthsPanel({ months, today, nothing }: { months: MonthOut[]; today: string; nothing: string }) {
  const [chosen, choose] = useState(0);
  if (months.every((m) => m.whole <= 0)) return <Surface><Empty>{nothing}</Empty></Surface>;
  const at = months[chosen];
  const amount = formatMoney(at.whole);
  return (
    <Surface as="section" on="panel" room="px-4.5 pt-4.5 pb-4" className="@container flex min-w-0 flex-col">
      <h2 aria-live="polite" className="font-sans text-label font-normal text-muted">{accountTitle("ahead", at.month, today)}</h2>
      <Link href={`${TABS.resumo}?mes=${at.month}`} aria-label={`${at.open}: ${amount}`} className="press mb-3 inline-flex min-h-control max-w-full items-center gap-1 self-start rounded-field">
        <span style={fitted(`${amount}00`, "2.25rem")} className="font-display leading-[1.2] font-extrabold whitespace-nowrap">
          {amount}
        </span>
        <Icon name="right" size={20} className="shrink-0 text-muted" />
        <LinkPending />
      </Link>
      <Bars months={months} chosen={chosen} choose={choose} />
    </Surface>
  );
}
