import { formatMoney, monthLabel } from "./finance.ts";
import { counted, fold } from "./text.ts";
import { type Spend, purchaseCount, toCome } from "./trip-costs.ts";
import type { Trip } from "./trips.ts";

/**
 * The four views of "Viagens", their addresses, and the rows of "Custos": which come first and what they say. Every amount
 * and count is one that `trip_spend` gives; nothing is added up here. No secrets; tested in trip-views.test.ts.
 */

export const TRIP_VIEWS = { proximas: "Próximas", feitas: "Feitas", custos: "Custos", mapa: "Mapa" } as const;
export type TripsViewKey = keyof typeof TRIP_VIEWS;
export const TRIP_VIEW_KEYS = Object.keys(TRIP_VIEWS) as TripsViewKey[];

export const COST_ORDERS = { cara: "Mais cara", recente: "Mais recente" } as const;
export type CostOrder = keyof typeof COST_ORDERS;
export const COST_ORDER_KEYS = Object.keys(COST_ORDERS) as CostOrder[];

export const tripsHref = (view: TripsViewKey, order: CostOrder = "cara") => `/nos?ver=viagens&visao=${view}${view === "custos" && order !== "cara" ? `&ordem=${order}` : ""}`;

type Status = Pick<Trip, "status">;
/** The one that "Viagens" opens on: what is on or ahead, a trip without a date too, else what is over. */
export const openingView = (trips: Status[]): TripsViewKey => (trips.some((t) => t.status !== "past") ? "proximas" : "feitas");

type Dated = Pick<Trip, "trip_id" | "title" | "starts_on">;
/** The trips that have purchases, each with its cost, in the order asked for; those without a date are the last of "Mais recente". */
export function costRows<T extends Dated>(trips: T[], spent: Map<string, Spend>, order: CostOrder) {
  const rows = trips.flatMap((trip) => {
    const cost = spent.get(trip.trip_id);
    return cost ? [{ trip, cost }] : [];
  });
  type Line = (typeof rows)[number];
  const dearer = (a: Line, b: Line) => b.cost.total - a.cost.total;
  const later = (a: Line, b: Line) => (b.trip.starts_on ?? "").localeCompare(a.trip.starts_on ?? "");
  const byName = (a: Line, b: Line) => fold(a.trip.title).localeCompare(fold(b.trip.title));
  return rows.sort((a, b) => (order === "cara" ? dearer(a, b) || later(a, b) : later(a, b) || dearer(a, b)) || byName(a, b));
}

/** Beside the name of a trip that is not over; nothing for one without a date, which nobody knows. */
export const costMark = (t: Status) => (t.status === "ongoing" ? "agora" : t.status === "upcoming" ? "por vir" : null);

/** Under the name: the month it starts and how long it is. */
export const costWhen = (t: Pick<Trip, "starts_on" | "days">) => (t.starts_on && t.days ? `${monthLabel(t.starts_on.slice(0, 7))} · ${counted(t.days, "dia", "dias")}` : "sem data");

/** Under the bar: how many purchases, and what is still to come due, whose amount stays in one line. */
export function costMade(cost: Spend) {
  const rest = toCome(cost);
  return [purchaseCount(cost.purchases), rest > 0 && `${formatMoney(rest).replace(" ", "\u00a0")} a vencer`].filter(Boolean).join(" · ");
}

export const withoutCostWords = (n: number) => `${counted(n, "viagem", "viagens")} ainda sem compras ligadas.`;
export const looseWords = (n: number) =>
  `${n === 1 ? "1 compra da categoria Viagens não é" : `${n} compras da categoria Viagens não são`} de nenhuma viagem. Entre em uma viagem e use “Adicionar compras”.`;

export const TRIP_TABS = ["geral", "roteiro", "checklist", "custos"] as const;
export type TripTab = (typeof TRIP_TABS)[number];
export const TAB_LABELS: Record<TripTab, string> = { geral: "Visão geral", roteiro: "Roteiro", checklist: "Checklist", custos: "Custos" };

/** `subcategory`: the id of the one whose purchases "Custos" shows. */
export const tripPage = (id: string, tab?: TripTab, subcategory?: string) =>
  `/nos?ver=viagens&viagem=${id}${tab && tab !== "geral" ? `&aba=${tab}` : ""}${subcategory ? `&subcategoria=${encodeURIComponent(subcategory)}` : ""}`;
