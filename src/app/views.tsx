"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";
import { BackLink } from "@/components/back-link";
import { Tabs } from "@/components/tabs";
import { type MoneyTab, tabHref } from "@/lib/money-views";
import { TAB_LABELS, TRIP_TABS, tripPage } from "@/lib/trip-address";
import { kept, readLeft, remember, tabOf, watch } from "@/lib/tab-memory";

/**
 * The tabs of the pages that have more than one view. They read the address by themselves, so that a page and what it
 * shows while it loads have the same ones.
 */
export function MoneyTabs() {
  const [here, params] = [tabOf(usePathname()), useSearchParams()];
  // What is on the page is how the tab is left, whatever the way in was.
  const left = readLeft(useSyncExternalStore(watch, kept, () => null));
  const query = params.toString();
  useEffect(() => {
    if (here) remember(here, query);
  }, [here, query]);
  const tab = (of: MoneyTab, label: string) => ({ href: tabHref(of, (name) => params.get(name) ?? "", left), label, active: of === here });
  return <Tabs label="Finanças" tabs={[tab("resumo", "Resumo"), tab("lancamentos", "Lançamentos"), tab("analise", "Análise")]} />;
}

/** The way from "Compromissos" up to "Resumo", on the month of the address. */
export function ToSummary() {
  const params = useSearchParams();
  return <BackLink href={tabHref("resumo", (name) => params.get(name) ?? "")}>Resumo</BackLink>;
}

export function HouseTabs() {
  const view = useSearchParams().get("ver");
  return (
    <Tabs
      label="Casa"
      tabs={[
        { href: "/lar", label: "Tarefas", active: view !== "compras" && view !== "datas" },
        { href: "/lar?ver=compras", label: "Compras", active: view === "compras" },
        { href: "/lar?ver=datas", label: "Datas", active: view === "datas" },
      ]}
    />
  );
}

export function UsTabs() {
  const params = useSearchParams();
  const view = params.get("ver");
  const trips = view !== "lugares" && view !== "retrospectiva";
  // Inside a trip, and in a city or a tip opened from one, the trip has its own tabs or the way back to them. "Onde já estivemos" has its own.
  if (trips && (params.get("viagem") || params.get("lista") === "paises" || (params.get("parada") && (params.get("cidade") || params.get("dica"))))) return null;
  const cities = params.get("lista") === "cidades" || params.has("cidade") || params.has("dica");
  return (
    <Tabs
      label="Nós"
      tabs={[
        { href: "/nos", label: "Viagens", active: trips && !cities },
        { href: "/nos?ver=viagens&lista=cidades", label: "Cidades", active: trips && cities },
        { href: "/nos?ver=lugares", label: "Lugares", active: view === "lugares" },
        { href: "/nos?ver=retrospectiva", label: "Retrospectiva", active: view === "retrospectiva" },
      ]}
    />
  );
}

/** The parts of one trip, in the place of the tabs of Nós. */
export function TripTabs() {
  const params = useSearchParams();
  const [id, asked] = [params.get("viagem")?.trim() ?? "", params.get("aba")?.trim()];
  const open = TRIP_TABS.find((tab) => tab === asked) ?? "geral";
  return <Tabs label="Partes da viagem" tabs={TRIP_TABS.map((tab) => ({ href: tripPage(id, tab), label: TAB_LABELS[tab], active: tab === open }))} />;
}
