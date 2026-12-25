/** The views of "Viagens", the tabs of a trip, and their addresses. No imports: the tabs and the failure page of Nós carry this, and not the money code. */

export const TRIP_VIEWS = { proximas: "Próximas", feitas: "Feitas", custos: "Custos", mapa: "Mapa" } as const;
export type TripsViewKey = keyof typeof TRIP_VIEWS;
export const TRIP_VIEW_KEYS = Object.keys(TRIP_VIEWS) as TripsViewKey[];

export const COST_ORDERS = { cara: "Mais cara", recente: "Mais recente" } as const;
export type CostOrder = keyof typeof COST_ORDERS;
export const COST_ORDER_KEYS = Object.keys(COST_ORDERS) as CostOrder[];

export const tripsHref = (view: TripsViewKey, order: CostOrder = "cara") => `/nos?ver=viagens&visao=${view}${view === "custos" && order !== "cara" ? `&ordem=${order}` : ""}`;

export const TRIP_TABS = ["geral", "roteiro", "checklist", "custos"] as const;
export type TripTab = (typeof TRIP_TABS)[number];
export const TAB_LABELS: Record<TripTab, string> = { geral: "Visão geral", roteiro: "Roteiro", checklist: "Checklist", custos: "Custos" };

/** `subcategory`: the id of the one whose purchases "Custos" shows. */
export const tripPage = (id: string, tab?: TripTab, subcategory?: string) =>
  `/nos?ver=viagens&viagem=${id}${tab && tab !== "geral" ? `&aba=${tab}` : ""}${subcategory ? `&subcategoria=${encodeURIComponent(subcategory)}` : ""}`;
