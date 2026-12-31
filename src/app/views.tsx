"use client";

import { useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { useAreaPages, useAsked } from "@/components/area-pages";
import { BackLink } from "@/components/back-link";
import { Tabs } from "@/components/tabs";
import { hasOwnHead } from "@/lib/areas";
import { tabHref } from "@/lib/money-views";
import { TAB_LABELS, TRIP_TABS, tripPage } from "@/lib/trip-address";
import { remember, tabOf } from "@/lib/tab-memory";

/**
 * The tabs of the pages that have more than one view, which a computer has in its rail (`pagesOf`). They read the address
 * by themselves, so that a page and what it shows while it loads have the same ones. `loose`: they go up with the page.
 */
export function MoneyTabs({ loose = false }: { loose?: boolean }) {
  const { path, pages } = useAreaPages();
  const here = tabOf(path);
  // What is on the page is how the tab is left, whatever the way in was.
  const query = useSearchParams().toString();
  useEffect(() => {
    if (here) remember(here, query);
  }, [here, query]);
  return <Tabs rail loose={loose} label="Finanças" tabs={pages.slice(0, 3)} />;
}

/** The way from "Compromissos" up to "Resumo", on the month of the address. */
export function ToSummary() {
  const params = useSearchParams();
  return <BackLink href={tabHref("resumo", (name) => params.get(name) ?? "")}>Resumo</BackLink>;
}

export const HouseTabs = () => <Tabs rail label="Casa" tabs={useAreaPages().pages} />;

export function UsTabs() {
  const { asks, pages } = useAreaPages();
  // Inside a trip, and in a city or a tip opened from one, the trip has its own tabs or the way back to them. "Onde já estivemos" has its own.
  return hasOwnHead(asks) ? null : <Tabs rail label="Nós" tabs={pages} />;
}

/** The parts of one trip, in the place of the tabs of Nós. */
export function TripTabs() {
  const params = useSearchParams();
  const id = params.get("viagem")?.trim() ?? "";
  const { asks } = useAsked();
  const asked = asks("viagem") === id ? asks("aba") : params.get("aba")?.trim();
  const open = TRIP_TABS.find((tab) => tab === asked) ?? "geral";
  return <Tabs label="Partes da viagem" tabs={TRIP_TABS.map((tab) => ({ href: tripPage(id, tab), label: TAB_LABELS[tab], active: tab === open }))} />;
}
