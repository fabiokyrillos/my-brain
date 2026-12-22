"use client";

import { useSearchParams } from "next/navigation";
import { Tabs } from "@/components/tabs";

/**
 * The tabs of the pages that have more than one view. They read the address by themselves, so that a page and what it
 * shows while it loads have the same ones.
 */
export function MoneyTabs() {
  const params = useSearchParams();
  const period = ["mes", "inicio", "fim"].flatMap((name) => (params.get(name) ? [[name, params.get(name)!]] : []));
  const href = (view: string | null) => {
    const query = new URLSearchParams([...(view ? [["ver", view]] : []), ...period]).toString();
    return query ? `/financas?${query}` : "/financas";
  };
  const view = params.get("ver");
  return (
    <Tabs
      label="Finanças"
      tabs={[
        { href: href(null), label: "Período", active: view !== "parcelas" && view !== "recorrencias" },
        { href: href("parcelas"), label: "Parcelamentos", active: view === "parcelas" },
        { href: href("recorrencias"), label: "Recorrências", active: view === "recorrencias" },
      ]}
    />
  );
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
