import type { SupabaseClient } from "@supabase/supabase-js";
import { launched } from "./bulk.ts";
import { type Category, type Plan, formatMoney, monthName, monthRange, shiftMonth, signedMoney, yearRange } from "./finance.ts";
import { address, listHref } from "./money-views.ts";
import { counted } from "./text.ts";
import { longDay } from "./time.ts";
import { type Spend, purchaseCount } from "./trip-costs.ts";
import type { Trip } from "./trips.ts";
import { oneOf } from "./vocab.ts";

/**
 * "Em números", the second part of "Retrospectiva": a year in figures, shared by the page and the agent's tool. Every
 * figure is a row of `year_review` (migration 20261224142116); here each is only put in words and given its way to where it
 * comes from. Nothing is added up, subtracted, divided or compared. No secrets; tested in year-review.test.ts.
 */

// The parts of "Retrospectiva", and the year that its address asks for.

export const YEAR_PARTS = { momentos: "Momentos", numeros: "Em números" } as const;
export type YearPart = keyof typeof YEAR_PARTS;
export const YEAR_PART_KEYS = Object.keys(YEAR_PARTS) as YearPart[];

export const readYearPart = (asked: string): YearPart => oneOf(YEAR_PART_KEYS, asked) ?? "momentos";

const yearOfDay = (day: string) => Number(day.slice(0, 4));
/** The year asked for, when it may have something: one that has begun, not a far one. Any other text is the current one. */
export function readYear(asked: string, today: string) {
  const [year, now] = [Number(asked), yearOfDay(today)];
  return /^\d{4}$/.test(asked) && year >= 1900 && year <= now ? year : now;
}

/** The first part, which it opens on, is not said. */
export const yearHref = (year: number, part: YearPart = "momentos") => address("/nos", { ver: "retrospectiva", ano: String(year), parte: part === "momentos" ? "" : part });

/** Where an answer leads, by the years that were read for it: "Em números" of the one year, or nowhere when there are two. */
export const yearOf = (read: number[]): { year: number } | null => (new Set(read).size === 1 ? { year: read[0] } : null);

/** The years to choose from, the newest first: those that have something, and the current one. A year that has only instalments to come has not begun. */
export const yearsOf = (having: number[], today: string) => [...new Set([yearOfDay(today), ...having.filter((y) => y <= yearOfDay(today))])].sort((a, b) => b - a);

// The figures.

export type ReviewRow = {
  part: "spent" | "received" | "spent_before" | "month_high" | "month_low" | "day_high" | "category" | "place" | "purchase" | "payer" | "trip" | "trips";
  /** Its place in its list, 1 the first. */
  place: number;
  label: string | null;
  amount: number;
  items: number;
  day: string | null;
};

export async function readYearReview(db: SupabaseClient, year: number): Promise<ReviewRow[]> {
  const { data, error } = await db.rpc("year_review", { p_year: year });
  if (error) throw new Error(`year_review failed: ${error.message}`);
  return ((data ?? []) as ReviewRow[]).map((r) => ({ ...r, amount: Number(r.amount) }));
}

/** An amount in a sentence, never cut after "R$". */
const uncut = (value: number) => formatMoney(value).replace("R$ ", "R$\u00a0");

/** What the page has to show, a list for each block, empty for one that is left out; null for a year with no transaction. */
export function blocksOf(rows: ReviewRow[]) {
  const of = (...parts: ReviewRow["part"][]) => parts.flatMap((part) => rows.filter((r) => r.part === part).sort((a, b) => a.place - b.place));
  const figures = of("spent", "received").filter((r) => r.items > 0);
  if (figures.length === 0) return null;
  return {
    figures,
    before: of("spent_before").find((r) => r.items > 0) ?? null,
    months: of("month_high", "month_low", "day_high"),
    categories: of("category"),
    places: of("place"),
    purchases: of("purchase"),
    payers: of("payer"),
    trips: of("trip"),
    /** How many trips began in the year, and what they cost together. */
    began: of("trips").find((r) => r.items > 0) ?? null,
  };
}

/** What a row is, what it is made of, and its amount. */
export function wordsOf(r: ReviewRow): { name: string; made: string; amount: string } {
  const [name, amount] = [(r.label ?? "").trim(), formatMoney(r.amount)];
  switch (r.part) {
    case "spent":
      return { name: "Gasto no ano", made: `em ${launched(r.items)}`, amount };
    case "received":
      return { name: "Recebido no ano", made: `em ${launched(r.items)}`, amount: signedMoney(r.amount) };
    case "spent_before":
      return { name: "Gasto no ano anterior", made: `em ${launched(r.items)}`, amount };
    case "month_high":
    case "month_low":
      return { name: r.part === "month_high" ? "Mês mais caro" : "Mês mais leve", made: `${monthName(r.label ?? "")} · ${launched(r.items)}`, amount };
    case "day_high":
      return { name: "Dia mais caro", made: `${longDay(r.day ?? "")} · ${launched(r.items)}`, amount };
    case "category":
      return { name, made: launched(r.items), amount };
    case "place":
      return { name, made: purchaseCount(r.items), amount };
    case "purchase":
      return { name, made: r.items > 1 ? `em ${r.items} vezes · começou em ${longDay(r.day ?? "")}` : `de uma vez · ${longDay(r.day ?? "")}`, amount };
    case "payer":
      return { name, made: counted(r.items, "recebimento", "recebimentos"), amount: signedMoney(r.amount) };
    case "trip":
      return { name, made: `começou em ${longDay(r.day ?? "")} · ${purchaseCount(r.items)}`, amount };
    case "trips":
      return { name: "As viagens", made: counted(r.items, "viagem", "viagens"), amount };
  }
}

/** What the rows do not say, and the addresses need. `trips`: the id of the trip of each row, by its place. */
export type Known = { year: number; categories: Category[]; plans: Plan[]; trips: Map<number, string> };

/** Where a row leads: to the transactions that made it, or to the "Custos" of a trip. */
export function wayOf(r: ReviewRow, known: Known): string | undefined {
  const year = yearRange(known.year);
  switch (r.part) {
    case "category": {
      const category = known.categories.find((c) => c.kind === "expense" && c.name === r.label);
      return category && listHref(year, { kind: "expense", category });
    }
    case "place":
      return listHref(year, { kind: "expense", query: r.label?.trim() });
    case "purchase":
      return r.day ? listHref({ from: r.day, to: lastDay(r, known.plans) }, { kind: "expense", query: r.label?.trim() }) : undefined;
    case "payer":
      return listHref(year, { kind: "income", payer: r.label });
    case "trip": {
      const id = known.trips.get(r.place);
      return id && address("/nos", { ver: "viagens", viagem: id, aba: "custos" });
    }
    case "month_high":
    case "month_low":
      return r.label ? listHref(monthRange(r.label), { kind: "expense" }) : undefined;
    case "day_high":
      return r.day ? listHref({ from: r.day, to: r.day }, { kind: "expense" }) : undefined;
  }
}

/** The day of the last instalment of a purchase, also one to come: of the purchases that began that day in as many times, the one that ends last. */
function lastDay(r: ReviewRow, plans: Plan[]) {
  const first = r.day ?? "";
  if (r.items === 1) return first;
  const ends = plans.filter((p) => p.first_on === first && p.paid + p.remaining === r.items).map((p) => p.last_on);
  return ends.sort().at(-1) ?? monthRange(shiftMonth(first.slice(0, 7), r.items - 1)).to;
}

/** The id of the trip of each row, by its place: that of its name, its first day and what it cost; of two the same, in the order of the function, by id. */
export function tripsOf(rows: ReviewRow[], trips: Pick<Trip, "trip_id" | "title" | "starts_on">[], spend: Map<string, Pick<Spend, "total" | "purchases">>) {
  const left = [...trips].sort((a, b) => (a.trip_id < b.trip_id ? -1 : 1));
  const found = new Map<number, string>();
  for (const r of rows) {
    const at = left.findIndex((t) => t.title === r.label && t.starts_on === r.day && spend.get(t.trip_id)?.total === r.amount && spend.get(t.trip_id)?.purchases === r.items);
    if (at >= 0) found.set(r.place, left.splice(at, 1)[0].trip_id);
  }
  return found;
}

/** Beside "As viagens": how many began in the year, and what they cost together, when any has a purchase. */
export const beganWords = (began: ReviewRow, trips: ReviewRow[]) => (trips.length > 0 ? `${wordsOf(began).made} · ${uncut(began.amount)}` : wordsOf(began).made);
/** Under "As maiores compras". */
export const WHOLE = "O valor é o da compra inteira, com as parcelas que ainda vão vencer.";
/** Under the two figures of a year: what the whole year before it cost. */
export const beforeWords = (before: ReviewRow, year: number) => `Em ${year - 1}, o gasto do ano inteiro foi ${uncut(before.amount)}.`;
/** At the foot: until when the year under way is counted; nothing for one that is over. */
export const untilWords = (year: number, today: string) => (year === yearOfDay(today) ? `Contado até hoje, ${longDay(today)}.` : null);
export const nothingWords = (year: number) => `Nenhum lançamento em ${year}.`;
