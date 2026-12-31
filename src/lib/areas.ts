import { COMMITMENTS, type MoneyTab, TABS, tabHref } from "./money-views.ts";
import type { Left } from "./tab-memory.ts";

// The areas of the app and the pages of each, and which of them an address is: the tabs of a phone and the rail of a
// computer say the same. No secrets; tested in areas.test.ts.

/** What an address says after the "?", "" for what it does not say. */
export type Asks = (name: string) => string;
export type AreaPage = { href: string; label: string; active: boolean };

export const AREAS = [
  { href: "/", label: "Hoje" },
  { href: "/financas", label: "Finanças" },
  { href: "/lar", label: "Casa" },
  { href: "/nos", label: "Nós" },
  { href: "/trabalho", label: "Trabalho" },
  { href: "/registros", label: "Registros" },
  { href: "/lembretes", label: "Lembretes" },
  { href: "/mais", label: "Conta" },
] as const;
export type AreaHref = (typeof AREAS)[number]["href"];

/** Whether a path is that of an area, or of a page under it. */
export const isUnder = (href: string, path: string) => (href === "/" ? path === "/" : path === href || path.startsWith(`${href}/`));
/** Pages whose address is of the account, and which are tools of Finanças. */
const TOOLS = ["/mais/arrumar", "/mais/subcategorias"];
export const areaOf = (path: string) => {
  const area = TOOLS.some((tool) => isUnder(tool, path)) ? "/financas" : path;
  return AREAS.find(({ href }) => isUnder(href, area)) ?? null;
};
/** Whether an area is the one that a path is in. */
export const isOf = (href: AreaHref, path: string) => areaOf(path)?.href === href;

const MONEY_TABS: [MoneyTab, string][] = [["resumo", "Resumo"], ["lancamentos", "Lançamentos"], ["analise", "Análise"]];
/** The three tabs of Finanças, each leading to how it was left. */
const moneyTabs = (path: string, asks: Asks, left: Left): AreaPage[] => MONEY_TABS.map(([tab, label]) => ({ href: tabHref(tab, asks, left), label, active: path === TABS[tab] }));

const house = (asks: Asks): AreaPage[] => {
  const view = asks("ver");
  return [
    { href: "/lar", label: "Tarefas", active: view !== "compras" && view !== "datas" },
    { href: "/lar?ver=compras", label: "Compras", active: view === "compras" },
    { href: "/lar?ver=datas", label: "Datas", active: view === "datas" },
  ];
};

/** Whether "Nós" shows its trips or its cities, and not one of the other two views. */
const inTrips = (asks: Asks) => asks("ver") !== "lugares" && asks("ver") !== "retrospectiva";
/** "Quanto custou cada uma", a page that "Viagens" leads to. */
export const inCosts = (asks: Asks) => inTrips(asks) && asks("visao") === "custos" && !["viagem", "cidade", "dica"].some((name) => asks(name)) && asks("lista") !== "cidades" && asks("lista") !== "paises";
/** The round of the photos of the cities, a page that "Cidades" leads to. */
const inRound = (asks: Asks) => inTrips(asks) && asks("lista") === "cidades" && asks("fotos") === "1" && !["viagem", "cidade", "dica"].some((name) => asks(name));
const us = (asks: Asks): AreaPage[] => {
  const [view, trips] = [asks("ver"), inTrips(asks)];
  // One that was opened from a trip is still of the trip, and inside a trip a city is a filter of its costs.
  const cities = asks("lista") === "cidades" || (!asks("parada") && !asks("viagem") && Boolean(asks("cidade") || asks("dica")));
  return [
    { href: "/nos", label: "Viagens", active: trips && !cities },
    { href: "/nos?ver=viagens&lista=cidades", label: "Cidades", active: trips && cities },
    { href: "/nos?ver=lugares", label: "Lugares", active: view === "lugares" },
    { href: "/nos?ver=retrospectiva", label: "Retrospectiva", active: view === "retrospectiva" },
  ];
};

/** The pages of the area that a path is in, one of them active at most; none for an area that is a single page. */
export function pagesOf(path: string, asks: Asks, left: Left = {}): AreaPage[] {
  if (path === "/lar") return house(asks);
  if (path === "/nos") return us(asks);
  if (!isOf("/financas", path)) return [];
  const tabs = moneyTabs(path, asks, left);
  // It keeps the month of "Resumo", which it leads back to.
  return [...tabs, { href: tabs[0].href.replace(TABS.resumo, COMMITMENTS), label: "Compromissos", active: path === COMMITMENTS }];
}

/** Whether a page of "Nós" has, in the place of the tabs of the area, those of a trip or none: a trip, "Onde já estivemos", "Quanto custou cada uma", the round of the photos, and a city or a tip opened from a trip. */
export const hasOwnHead = (asks: Asks) => inCosts(asks) || inRound(asks) || (inTrips(asks) && Boolean(asks("viagem") || asks("lista") === "paises" || (asks("parada") && (asks("cidade") || asks("dica")))));

/** Whether an address is of one thing inside its area, which is then the first step of the way to it. */
export const isInside = (path: string, asks: Asks) => {
  const area = areaOf(path);
  if (!area) return false;
  if (path !== area.href) return true;
  if (path === "/nos") return ["lugar", "viagem", "cidade", "dica"].some((name) => asks(name)) || (inTrips(asks) && asks("lista") === "paises") || inCosts(asks) || inRound(asks);
  return (path === "/registros" || path === "/trabalho") && Boolean(asks("id") || asks("novo"));
};
