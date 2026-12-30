import { formatMoney, perDay, uncut } from "./finance.ts";
import { counted } from "./text.ts";
import { shortMonth } from "./time.ts";
import { type Spend, purchaseCount, toCome } from "./trip-costs.ts";
import type { Trip } from "./trips.ts";

/**
 * The rows of "Quanto custou cada uma" (its address: trip-address.ts) and what they say; their order: list-order.ts. Every
 * amount and count is one that `trip_spend` gives, or that over the days of the trip; nothing is added up here. No secrets; tested in trip-views.test.ts.
 */

export * from "./trip-address.ts";

type Status = Pick<Trip, "status">;

type Dated = Pick<Trip, "trip_id" | "title" | "starts_on" | "days" | "status">;
/** A trip that has purchases: what it cost, and that for each of its days (`each`), null for one that has no dates. */
export type CostRow = { trip: Dated; cost: Spend; each: number | null };
export const costRows = (trips: Dated[], spent: Map<string, Spend>): CostRow[] =>
  trips.flatMap(({ trip_id, title, starts_on, days, status }) => {
    const cost = spent.get(trip_id);
    return cost ? [{ trip: { trip_id, title, starts_on, days, status }, cost, each: perDay(cost.total, starts_on ? days : null) }] : [];
  });

/** Beside the name of a trip that is not over; nothing for one without a date, which nobody knows. */
export const costMark = (t: Status) => (t.status === "ongoing" ? "agora" : t.status === "upcoming" ? "por vir" : null);

/** The month it starts and how long it is: "nov 2026 · 5 dias". */
export const costWhen = (t: Pick<Trip, "starts_on" | "days">) => (t.starts_on && t.days ? `${shortMonth(t.starts_on)} · ${counted(t.days, "dia", "dias")}` : "sem data");
/** Under the bar; where the amount is that of a day (`byDay`), it says the total too. */
export const costUnder = ({ trip, cost }: CostRow, byDay: boolean) => [costWhen(trip), byDay && `${uncut(cost.total)} no total`].filter(Boolean).join(" · ");

/** Under it: how many purchases, and what is still to come due, whose amount stays in one line. */
export function costMade(cost: Spend) {
  const rest = toCome(cost);
  return [purchaseCount(cost.purchases), rest > 0 && `${formatMoney(rest).replace(" ", "\u00a0")} a vencer`].filter(Boolean).join(" · ");
}

/** Under "Quanto custou cada uma": how many trips have something to compare. */
export const linkedWords = (n: number) => (n === 0 ? "nenhuma tem compras ligadas ainda" : n === 1 ? "1 tem compras ligadas" : `${n} têm compras ligadas`);
export const withoutCostWords = (n: number) => `${counted(n, "viagem", "viagens")} ainda sem compras ligadas.`;
export const looseWords = (n: number) =>
  `${n === 1 ? "1 compra da categoria Viagens não é" : `${n} compras da categoria Viagens não são`} de nenhuma viagem. Entre em uma viagem e use “Adicionar compras”.`;
