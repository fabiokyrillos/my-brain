import type { SupabaseClient } from "@supabase/supabase-js";
import { change, formatMoney, listOf, monthLabel, monthName, monthRange, monthsSpan, moreOrLess, percentText, uncut, yearRange } from "./finance.ts";

/**
 * "Análise": a year beside another. Every figure is one that `year_analysis` (migration 20261227160620) gave, and here it
 * is only put in words: nothing is added up, and what is compared is what the database compared. No secrets; tested in
 * year-analysis.test.ts.
 */

export type YearMonth = {
  /** Its first day, as the database writes it. */
  month: string;
  state: "past" | "current" | "ahead";
  spent: number;
  received: number;
  left: number;
  items: number;
  other_spent: number;
  other_received: number;
  other_left: number;
  other_items: number;
  compared: boolean;
};
export type YearCategory = { category_id: string; category: string; before: number; after: number; diff: number };
type Money = { spent: number; received: number; left: number };
export type YearAnalysis = {
  year: number;
  other: number;
  today: string;
  so_far: Money;
  months: YearMonth[];
  compared: (Money & { months: number[]; other_spent: number; other_received: number; other_left: number; left_diff: number }) | null;
  categories: YearCategory[];
  usual: (Money & { months: string[] }) | null;
};

export async function readYearAnalysis(db: SupabaseClient, year: number, other: number): Promise<YearAnalysis> {
  const { data, error } = await db.rpc("year_analysis", { p_year: year, p_other: other });
  if (error) throw new Error(`year_analysis failed: ${error.message}`);
  return data as YearAnalysis;
}

// What the address asks for: the two years, and which segment of two of the blocks.

const FIRST = 1900;
export const readYear = (value: unknown) => (typeof value === "string" && /^(19|20|21)\d\d$/.test(value) ? Number(value) : null);
/** What a year is compared with when nothing else is asked: the one before it. */
export const yearBefore = (year: number) => (year > FIRST ? year - 1 : year + 1);
/** The two blocks with segments: the name of each in the address, and the one that is not the first. */
export const SEGMENTS = { foi: "contra", compras: "maiores" } as const;

/** The same with nothing compared: nobody could say until when the records are complete. */
export const unjudged = (a: YearAnalysis): YearAnalysis => ({ ...a, compared: null, categories: [], months: a.months.map((m) => ({ ...m, compared: false })) });

/** Whether the year has any transaction, until today. */
export const hasAny = (a: YearAnalysis) => a.months.some((m) => m.items > 0);
/** What marks a year that is not over. */
const going = (a: YearAnalysis) => yearRange(a.year).to >= a.today;

/** What the page opens with: "Sobrou em 2031, até hoje". What is missing is said by its word, and its figure has no sign. */
export function heroOf(a: YearAnalysis) {
  const { left } = a.so_far;
  return { label: `${left < 0 ? "Faltou" : "Sobrou"} em ${a.year}${going(a) ? ", até hoje" : ""}`, value: formatMoney(Math.abs(left)), missing: left < 0 };
}

/** What is said of the comparison: its amount, in bold, and the rest. Where something was missing, "a mais" could be of the spending: it says that it is of what was left. */
export function comparedSentence(a: YearAnalysis): { amount: string; rest: string } | null {
  const c = a.compared;
  if (!c) return null;
  const when = `, ${monthsSpan(c.months)}.`;
  if (c.left_diff === 0) return { amount: "Igual", rest: ` a ${a.other}${when}` };
  const missing = [a.so_far.left, c.left, c.other_left].some((left) => left < 0);
  return { amount: `${uncut(Math.abs(c.left_diff))} ${c.left_diff > 0 ? "a mais" : "a menos"}`, rest: `${missing ? " de sobra" : ""} que em ${a.other}${when}` };
}

/** The same month of the other year, `YYYY-MM`. */
const twin = (m: YearMonth, other: number) => `${other}${m.month.slice(4, 7)}`;
const capital = (text: string) => text[0].toUpperCase() + text.slice(1);

/** Why a month is not compared: one of the two is not over, or is after the complete records, or has no transaction. The first two leave it out whatever it has. */
function leftOut(m: YearMonth, a: YearAnalysis, until: string | null) {
  if (m.compared) return null;
  const [months, now] = [[m.month.slice(0, 7), twin(m, a.other)], a.today.slice(0, 7)];
  const open = months.filter((month) => month >= now).sort().at(-1);
  if (open) return { is: "open" as const, why: `${capital(monthLabel(open))} ainda não ${open > now ? "chegou" : "acabou"}.` };
  if (until === null) return { is: "unknown" as const, why: "Não sei até que mês os registros estão completos." };
  if (months.some((month) => monthRange(month).to > until)) return { is: "partial" as const, why: `Os registros estão completos só até ${monthLabel(until.slice(0, 7))}.` };
  const without = ([[m.other_items, a.other], [m.items, a.year]] as const).filter(([items]) => items === 0).map(([, year]) => String(year));
  return { is: "nothing" as const, why: `Sem lançamentos em ${listOf(without)}.` };
}

/**
 * What the comparison leaves out and why. `missing`: nothing can be compared, and this is the reason, in one or two
 * sentences; `why`: only some months are, and what is said of the others; `mark`: the end of the complete records has to do with it.
 */
export function comparison(a: YearAnalysis, until: string) {
  const { year, other, compared } = a;
  const each = a.months.map((m) => leftOut(m, a, until)?.is ?? null);
  // The months that are over and complete in both years: from January, with none missing between them.
  const known = a.months.filter((_, i) => each[i] === null || each[i] === "nothing");
  const cut = each.includes("partial");
  const without = ([[other, "other_items"], [year, "items"]] as const).flatMap(([y, items]) => {
    const names = known.filter((m) => m[items] === 0).map((m) => monthName(m.month));
    return names.length > 0 ? [`Sem lançamentos em ${y}: ${listOf(names)}.`] : [];
  });
  if (compared) {
    const why = without.length > 0 ? [...without, "Esses meses ficam fora da comparação."] : [];
    if (cut) why.unshift(`A comparação usa os mesmos meses dos dois anos: ${compared.months.length === 1 ? "só " : ""}${monthsSpan(compared.months).slice(3)}.`);
    return { missing: null, why, mark: cut };
  }
  const span = monthsSpan(known.map((_, i) => i + 1));
  const nothing = known.every((m) => m.items === 0) ? year : known.every((m) => m.other_items === 0) ? other : null;
  const missing =
    known.length === 0
      ? `Ainda não dá para comparar ${year} com ${other}. A comparação usa os meses completos dos dois anos, e nenhum deles está completo ainda. Escolha outro ano.`
      : nothing
        ? `Nenhum lançamento em ${nothing}, ${span}: não há o que comparar.`
        : `Nenhum mês tem lançamentos em ${other} e em ${year}, ${span}: não há o que comparar.`;
  return { missing, why: [], mark: cut || (known.length === 0 && yearRange(year).to > until) };
}

/** "Só os meses completos dos dois anos, de janeiro a junho." */
export const onlyWords = (compared: NonNullable<YearAnalysis["compared"]>) => `Só os meses completos dos dois anos, ${monthsSpan(compared.months)}.`;

export const KINDS = { spent: "Gasto", received: "Recebido", left: "Sobra" } as const;
export type Kind = keyof typeof KINDS;

/** One kind of the twelve months, for the chart and its table: the other year then this one, null where a month has no transaction. */
export function monthsOfKind(a: YearAnalysis, kind: Kind, until: string | null) {
  return a.months.map((m) => {
    const of: [number | null, number | null] = [m.other_items > 0 ? m[`other_${kind}`] : null, m.items > 0 ? m[kind] : null];
    const out = leftOut(m, a, until);
    return { values: of, result: out ? { label: "Sem comparação", text: out.why, none: true } : { label: "Diferença", text: moreOrLess(m[`other_${kind}`], m[kind]).replace("R$ ", "R$\u00a0") } };
  });
}

/** The last row of the table: both years, by the months compared. */
export const comparedTotals = ({ compared: c }: YearAnalysis, kind: Kind) => (c ? [{ label: capital(monthsSpan(c.months)), values: [c[`other_${kind}`], c[kind]] }] : []);

/** Which month the chart opens on: the last that is over, or the first of a year that has none. */
export const startOf = (a: YearAnalysis) => Math.max(a.months.findLastIndex((m) => m.state === "past"), 0);

/** A category in two years: what it was, what changed, and the part of what it was, or that it is new or gone. `more`: more was spent. */
export function againstWords(c: YearCategory, year: number) {
  const { percent } = change(c.before, c.after);
  return {
    under: `${uncut(c.before)} → ${uncut(c.after)}`,
    amount: c.diff === 0 ? "igual" : `${uncut(Math.abs(c.diff))} ${c.diff > 0 ? "a mais" : "a menos"}`,
    more: c.diff > 0,
    /** Beside its arrow; nothing beside "igual", which says all of it. */
    part: c.diff === 0 ? null : c.before === 0 ? "novo" : c.after === 0 ? `sem gasto em ${year}` : percent === null ? null : percentText(percent),
  };
}
