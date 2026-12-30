/** The addresses of "Viagens", of its page "Quanto custou cada uma" and of the tabs of a trip. No imports: the tabs and the failure page of Nós carry this, and not the money code. */

export const TRIPS = "/nos?ver=viagens";
/** The parts of "Viagens" that an address may name (`visao`): what is over, and the way to "Onde já estivemos". */
export const TRIPS_PARTS = ["feitas", "mapa"] as const;
export type TripsPart = (typeof TRIPS_PARTS)[number];
export const partOfTrips = (part: TripsPart) => `${TRIPS}&visao=${part}`;

/** "Quanto custou cada uma", what every trip cost, side by side: a page of its own. */
export const COSTS = `${TRIPS}&visao=custos`;

export const TRIP_TABS = ["geral", "roteiro", "checklist", "custos"] as const;
export type TripTab = (typeof TRIP_TABS)[number];
export const TAB_LABELS: Record<TripTab, string> = { geral: "Resumo", roteiro: "Roteiro", checklist: "Checklist", custos: "Custos" };

/** Whose purchases "Custos" shows, one of the two: the id of a subcategory, or that of a city of the trip, "toda" for what is of the whole of it. */
export type CostFilter = { subcategory: string; city?: undefined } | { city: string; subcategory?: undefined };
export const tripPage = (id: string, tab?: TripTab, only?: CostFilter) =>
  `${TRIPS}&viagem=${id}${tab && tab !== "geral" ? `&aba=${tab}` : ""}${only?.city ? `&cidade=${only.city}` : only?.subcategory ? `&subcategoria=${encodeURIComponent(only.subcategory)}` : ""}`;

/** All the photos of a trip: a page of its own, named in the place of a tab. */
export const ALBUM = "fotos";
export const albumPage = (id: string) => `${TRIPS}&viagem=${id}&aba=${ALBUM}`;

/** On a device that sees them in cards: "Já fizemos", and "Quanto custou cada uma". */
export const CARDS_COOKIES = { feitas: "viagens-em-cartoes", custos: "custos-em-cartoes" } as const;
export type Looked = keyof typeof CARDS_COOKIES;
