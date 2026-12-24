import type { SupabaseClient } from "@supabase/supabase-js";
import { launched } from "./bulk.ts";
import { formatMoney, monthName, monthRange, signedMoney } from "./finance.ts";
import { address, listHref } from "./money-views.ts";
import { longDay } from "./time.ts";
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

/** The years to choose from, the newest first: those that have something, and the current one. A year that has only instalments to come has not begun. */
export const yearsOf = (having: number[], today: string) => [...new Set([yearOfDay(today), ...having.filter((y) => y <= yearOfDay(today))])].sort((a, b) => b - a);

// The figures.

export type ReviewRow = {
  part: "spent" | "received" | "spent_before" | "month_high" | "month_low" | "day_high";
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
  };
}

/** What a row is, what it is made of, and its amount. */
export function wordsOf(r: ReviewRow): { name: string; made: string; amount: string } {
  const amount = formatMoney(r.amount);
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
  }
}

/** Where a row leads: to the transactions that made it. */
export function wayOf(r: ReviewRow): string | undefined {
  switch (r.part) {
    case "month_high":
    case "month_low":
      return r.label ? listHref(monthRange(r.label), { kind: "expense" }) : undefined;
    case "day_high":
      return r.day ? listHref({ from: r.day, to: r.day }, { kind: "expense" }) : undefined;
  }
}

/** Under the two figures of a year: what the whole year before it cost. */
export const beforeWords = (before: ReviewRow, year: number) => `Em ${year - 1}, o gasto do ano inteiro foi ${uncut(before.amount)}.`;
/** At the foot: until when the year under way is counted; nothing for one that is over. */
export const untilWords = (year: number, today: string) => (year === yearOfDay(today) ? `Contado até hoje, ${longDay(today)}.` : null);
export const nothingWords = (year: number) => `Nenhum lançamento em ${year}.`;
