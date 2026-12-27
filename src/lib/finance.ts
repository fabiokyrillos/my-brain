import { cache } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { cardsOf } from "./statement.ts";
import { type Subcategory, inOrder } from "./subcategories.ts";
import { counted, fold, isId } from "./text.ts";
import { addDays, isDate } from "./time.ts";
import { PAYMENT_METHODS, type MoneyKind, type Order, type PaymentMethod } from "./vocab.ts";

/**
 * Reads of the household's money, shared by the Finanças page and the agent's tools. What several parts of one page ask
 * for is read once for all of them (`cache`, which lasts as long as the page is being made).
 * Every figure comes from the SQL functions of migration 20261221021939; what code makes of them (a balance, a share)
 * is made here, in cents, and tested in finance.test.ts. No secret here: every read goes through the caller's client,
 * and the browser uses the words and the money's format too.
 */

/** What the assistant takes for the day until when the records are complete when `finance_settings` cannot be read. A page says that it could not. */
export const RECORDS_COMPLETE_UNTIL = "2026-06-30";

/**
 * The last day of the last month whose records are complete, as the owner says in "Registros completos"; later months
 * hold only what was entered since. Read once per request, and given to whatever judges. Null when it could not be read:
 * then nothing is compared, and nothing says that a month is complete, or that it is not.
 */
export const readCompleteUntil = cache(async (db: SupabaseClient): Promise<string | null> => {
  const { data, error } = await db.from("finance_settings").select("records_complete_until").maybeSingle();
  if (error) console.error("finance_settings failed", error.code);
  return (data?.records_complete_until as string | undefined) ?? null;
});

/** The day the latest imported invoice is due, or null, also when it could not be read: a help to who chooses that month, never a suggestion of one. */
export const lastInvoice = cache(async (db: SupabaseClient): Promise<string | null> => {
  const { data } = await db.from("statement_imports").select("invoice_due_on").order("invoice_due_on", { ascending: false }).limit(1).maybeSingle();
  return (data?.invoice_due_on as string | undefined) ?? null;
});

/** The months to choose from in "Registros completos", the newest first: from January of last year to the last one that is over, and the `saved` one. */
export function completeMonths(today: string, saved: string) {
  const months = monthsOf({ from: yearRange(Number(today.slice(0, 4)) - 1).from, to: monthRange(shiftMonth(today.slice(0, 7), -1)).to });
  return [...new Set([...months, saved.slice(0, 7)])].sort().reverse();
}

/** True when a period ends after `until`, the last complete day of the records. */
export const isPartial = (to: string, until: string) => to > until;

const BRL = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

/** Brazilian reais, the one place money is written: "R$ 1.234,56". */
export function formatMoney(value: number) {
  return BRL.format(value).replace(/\u00a0/g, " ");
}

/** The same, kept in one line inside a sentence: a line may end neither after "R$" nor after the sign. */
export const uncut = (value: number) => formatMoney(value).replace("R$ ", "R$\u00a0").replace(/^-/, "-\u2060");

/** The same with "+" when there is something: money that came in or was left, never told by colour alone. */
export const signedMoney = (value: number) => (value > 0 ? `+${formatMoney(value)}` : formatMoney(value));

/** Without "R$", for a table that says once that it is in reais. */
export const bareMoney = (value: number) => formatMoney(value).replace("R$ ", "");

/** Cents, so amounts are added and subtracted without floating-point drift. */
export const cents = (value: number) => Math.round(value * 100);

/** received − spent, from two totals the database returned. */
export function difference(received: number, spent: number) {
  return (cents(received) - cents(spent)) / 100;
}

/** "2026-06" → "junho de 2026". */
export function monthLabel(month: string) {
  return new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(`${month}-15T12:00:00Z`),
  );
}

/** "2026-06-05" → "5 de jun." */
export function shortDate(date: string) {
  return new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "short", timeZone: "UTC" }).format(
    new Date(`${date}T12:00:00Z`),
  );
}

/** First and last day of a `YYYY-MM` month. */
export function monthRange(month: string) {
  return { from: `${month}-01`, to: addDays(`${shiftMonth(month, 1)}-01`, -1) };
}

/** The `YYYY-MM` month `n` months after `month`. */
export function shiftMonth(month: string, n: number) {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return d.toISOString().slice(0, 7);
}

/** The same day `n` months after a date; the last day of the month when it is a shorter one. */
export function monthsAfter(date: string, n: number) {
  const { from, to } = monthRange(shiftMonth(date.slice(0, 7), n));
  const same = from.slice(0, 8) + date.slice(8);
  return same < to ? same : to;
}

/** The months until which a transaction of this date may be repeated: the twelve after it. */
export const repeatMonths = (date: string) => Array.from({ length: 12 }, (_, i) => shiftMonth(date.slice(0, 7), i + 1));

/** Whether a date is the last day of its month: a transaction repeated from it keeps to the last day of each. */
export const isMonthEnd = (date: string) => date === monthRange(date.slice(0, 7)).to;

/**
 * A transaction repeated every month until one of those: how many there are, its own the first, and whether each falls on
 * the last day of its month; null when it is none of them.
 */
export function repetition(date: string, until: string) {
  const last = repeatMonths(date).indexOf(until);
  return last < 0 ? null : { times: last + 2, monthEnd: isMonthEnd(date) };
}

// Periods. A calendar month is written `mes=YYYY-MM` in the address, any other period `inicio` and `fim`, two dates; the
// list's paging has `ate`.

export type Period = { from: string; to: string };

const NAMES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
/** "2026-03" → "março", and "mar" for where there is little room. */
export const monthName = (month: string) => NAMES[Number(month.slice(5, 7)) - 1];
export const monthShort = (month: string) => monthName(month).slice(0, 3);
/** "março", and "março de 2027" when it is not of the year of `today`. */
export const namedMonth = (month: string, today: string) => (month.slice(0, 4) === today.slice(0, 4) ? monthName(month) : monthLabel(month));

export const yearRange = (year: number): Period => ({ from: `${year}-01-01`, to: `${year}-12-31` });

/** A day that exists, in a year that someone may have meant. */
export const isDay = (v: string) => isDate(v) && addDays(v, 0) === v && v >= "1900" && v < "2200";

/** The month (`YYYY-MM`) or the year that a period is exactly, or null. */
export function monthOf(p: Period) {
  const month = p.from.slice(0, 7);
  return p.from === `${month}-01` && p.to === monthRange(month).to ? month : null;
}
export function yearOf(p: Period) {
  const year = Number(p.from.slice(0, 4));
  return p.from === yearRange(year).from && p.to === yearRange(year).to ? year : null;
}

export const periodParams = (p: Period): Record<string, string> => {
  const month = monthOf(p);
  return month ? { mes: month } : { inicio: p.from, fim: p.to };
};

/** The period of an address; when it has none, or one that cannot be, the current month, or another one that the page starts with. */
export function readPeriod(param: (name: string) => string, today: string, otherwise = monthRange(today.slice(0, 7))): Period {
  const [from, to, month] = [param("inicio"), param("fim"), param("mes")];
  if (isDay(from) && isDay(to) && from <= to) return { from, to };
  return /^\d{4}-\d{2}$/.test(month) && isDay(`${month}-01`) ? monthRange(month) : otherwise;
}

/** Whether a period is over, holds today, or is all still to come. */
export const periodState = (p: Period, today: string) => (p.from > today ? "ahead" : p.to < today ? "past" : "current");

const slashed = (date: string) => date.split("-").reverse().join("/");

/** "dezembro de 2026", "2025", "mar a ago de 2026", "01/03/2026 a 15/08/2026". */
export function periodWords(p: Period) {
  const month = monthOf(p);
  if (month) return monthLabel(month);
  const year = yearOf(p);
  if (year) return String(year);
  const [first, last] = [p.from.slice(0, 7), p.to.slice(0, 7)];
  const whole = p.from === monthRange(first).from && p.to === monthRange(last).to;
  if (whole && first.slice(0, 4) === last.slice(0, 4)) return `${monthShort(first)} a ${monthShort(last)} de ${first.slice(0, 4)}`;
  return `${slashed(p.from)} a ${slashed(p.to)}`;
}

/** The same, after what happened: "em dezembro de 2026", "em 2025", "de mar a ago de 2026". */
export const inPeriod = (p: Period) => `${monthOf(p) || yearOf(p) ? "em" : "de"} ${periodWords(p)}`;

/** The month or the year `n` steps away; null for a period of any other size. */
export function shiftPeriod(p: Period, n: number): Period | null {
  const month = monthOf(p);
  if (month) return monthRange(shiftMonth(month, n));
  const year = yearOf(p);
  return year ? yearRange(year + n) : null;
}

/** The calendar months that a period touches, the oldest first. */
export function monthsOf(p: Period) {
  const months: string[] = [];
  for (let m = p.from.slice(0, 7); m <= p.to.slice(0, 7); m = shiftMonth(m, 1)) months.push(m);
  return months;
}

/** The twelve whole months that end with the current one. */
export const lastTwelve = (today: string): Period => ({ from: `${shiftMonth(today.slice(0, 7), -11)}-01`, to: monthRange(today.slice(0, 7)).to });

/** A part of a total as a whole percentage; null when the total is not above zero. */
export const share = (part: number, whole: number) => (whole > 0 ? Math.round((cents(part) * 100) / cents(whole)) : null);
/** "18%"; "menos de 1%" for what is there but rounds to nothing. */
export function shareText(part: number, whole: number) {
  const n = share(part, whole);
  return n === null ? null : n === 0 && part > 0 ? "menos de 1%" : `${n}%`;
}

export const methodLabel = (method: string | null) =>
  method ? (PAYMENT_METHODS[method as PaymentMethod] ?? method) : "—";

/** Case and accents ignored: "alimentacao" matches "Alimentação". */
export { fold };

export const escapeLike = (value: string) => value.replace(/[\\%_]/g, (c) => `\\${c}`);

export type Category = { id: string; kind: MoneyKind; name: string; is_active: boolean; /** By name, "Outros" the last. */ subcategories: Subcategory[] };

export const readCategories = cache(async (db: SupabaseClient): Promise<Category[]> => {
  const { data, error } = await db.from("categories").select("id, kind, name, is_active, subcategories(id, name)").order("name");
  if (error) throw new Error(`categories failed: ${error.message}`);
  return (data as Category[]).map((c) => ({ ...c, subcategories: inOrder(c.subcategories) }));
});

/** The categories of a kind to choose from: the active ones and those `kept` for another reason, by name. */
export const categoriesOf = (categories: Category[], kind: MoneyKind, kept: (c: Category) => boolean = () => false) =>
  categories.filter((c) => c.kind === kind && (c.is_active || kept(c))).sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));

/** The inactive categories, by id, that a row of the period has, ones still to come too. */
export async function inactiveIn(db: SupabaseClient, p: Period) {
  const { data, error } = await db
    .from("categories")
    .select("id, transactions!inner(id)")
    .eq("is_active", false)
    .gte("transactions.occurred_on", p.from)
    .lte("transactions.occurred_on", p.to)
    .limit(1, { referencedTable: "transactions" });
  if (error) throw new Error(`inactive categories failed: ${error.message}`);
  return new Set(data.map((c) => c.id as string));
}

/** The category whose name matches what the person said, or null; never a guess. */
export function matchCategory(categories: Category[], name: string, kind?: MoneyKind | null) {
  const wanted = fold(name);
  return categories.find((c) => fold(c.name) === wanted && (!kind || c.kind === kind)) ?? null;
}

export type Filters = {
  from: string | null;
  to: string | null;
  kind: MoneyKind | null;
  category: string | null;
  method: PaymentMethod | null;
  query: string | null;
  includeFuture?: boolean;
  /** Who paid, the whole name, whatever its capitals; "" is the incomes with no payer. */
  payer?: string | null;
  /** The description, exactly as it is written. */
  description?: string | null;
  /** The name of a subcategory, whatever its capitals; "" is what has none. */
  subcategory?: string | null;
};

const args = (f: Filters) => ({
  p_from: f.from,
  p_to: f.to,
  p_kind: f.kind,
  p_category: f.category,
  p_method: f.method,
  p_query: f.query ? escapeLike(f.query) : null,
  p_include_future: f.includeFuture ?? false,
  p_counterparty: f.payer ?? null,
  p_description: f.description ?? null,
  p_subcategory: f.subcategory ?? null,
});

export type TotalRow = { label: string; total: number; items: number };

/** `finance_totals`: one kind (expense unless given), grouped one way. */
export async function totals(db: SupabaseClient, f: Filters, group: "category" | "month" | "method" | "description" | "counterparty" | "subcategory" | "total") {
  const { data, error } = await db.rpc("finance_totals", { ...args(f), p_kind: f.kind ?? "expense", p_group: group });
  if (error) throw new Error(`finance_totals failed: ${error.message}`);
  return ((data ?? []) as TotalRow[]).map((r) => ({ ...r, total: Number(r.total), items: Number(r.items) }));
}

export type DayTotals = { day: string; spent: number; received: number; items: number };

/** `finance_days`: the days of what `finance_list` lists with the same filters, each with all that was spent and received in it. */
export async function dayTotals(db: SupabaseClient, f: Filters): Promise<DayTotals[]> {
  const { data, error } = await db.rpc("finance_days", args(f));
  if (error) throw new Error(`finance_days failed: ${error.message}`);
  return ((data ?? []) as DayTotals[]).map((d) => ({ day: d.day, spent: Number(d.spent), received: Number(d.received), items: Number(d.items) }));
}

/** Who paid in a period, from the one that paid most, whatever the capitals of the name; the incomes with no payer (an empty label) come last. */
export async function payers(db: SupabaseClient, p: Period) {
  return noneLast(await totals(db, { ...ALL, ...p, kind: "income" }, "counterparty"));
}

/** How many paid, by name, and what has no name: "3 pagadores e 1 recebimento sem pagador". */
export function payersWords(rows: TotalRow[]) {
  const [named, items] = [rows.filter((r) => r.label).length, rows.find((r) => !r.label)?.items ?? 0];
  const without = items > 0 ? `${counted(items, "recebimento", "recebimentos")} sem pagador` : null;
  return [named > 0 ? counted(named, "pagador", "pagadores") : null, without].filter(Boolean).join(" e ");
}
export const noneLast = (rows: TotalRow[]) => [...rows.filter((r) => r.label), ...rows.filter((r) => !r.label)];

/** The names already used for who paid, of any day: what a field suggests. */
export const payerNames = cache(async (db: SupabaseClient) => {
  const rows = await totals(db, { ...ALL, kind: "income", includeFuture: true }, "counterparty");
  return rows.map((r) => r.label).filter(Boolean).sort((a, b) => a.localeCompare(b, "pt-BR"));
});

// Who paid, in an address (`de`) and in the select "De quem": a name, or, for the incomes with no payer, what stands for
// it there, as an empty value is one that was not chosen.
export const NOBODY = "(nenhum)";
export const NO_PAYER = "Sem pagador";
export const payerParam = (payer: string | null | undefined) => (payer === "" ? NOBODY : payer || null);
export const readPayer = (param: string) => (param === NOBODY ? "" : param || null);

/** Two spellings of one payer: the database tells them apart by nothing but the letters. */
export const samePayer = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/**
 * What the select "De quem" has to choose from: the `names`, then the incomes with no payer. The one in use keeps the
 * spelling of the address, which may be another than that of the list, and is there even when nobody has that name now.
 */
export function payerChoices(names: string[], payer: string | null) {
  const listed = names.map((name) => ({ value: payer && samePayer(name, payer) ? payer : name, label: name }));
  const unknown = payer && !names.some((name) => samePayer(name, payer)) ? [{ value: payer, label: payer }] : [];
  return [...unknown, ...listed, { value: NOBODY, label: NO_PAYER }];
}

/** What was left of the money received, or what was missing, in words and never by the sign alone. */
export function leftOver(received: number, spent: number) {
  const value = difference(received, spent);
  return { label: value < 0 ? "Faltou" : "Sobrou", value, text: formatMoney(Math.abs(value)), missing: value < 0 };
}

// The comparison of two years and the forecast ("Análise"). They judge, so they rest only on months that are whole, in
// the past and not after the day until when the records are complete.

const settled = (month: string, today: string, until: string) => monthRange(month).to < today && monthRange(month).to <= until;
const monthsIn = (year: number, n = 12) => monthsOf(yearRange(year)).slice(0, n);

/**
 * How many months, from January, two years are compared by: the ones settled in both. `cut`: there would be more if the
 * records were complete.
 */
export function comparedMonths(year: number, other: number, today: string, until: string) {
  const upTo = (limit: string) => Math.min(...[year, other].map((y) => monthsIn(y).filter((m) => settled(m, today, limit)).length));
  const count = upTo(until);
  return { count, cut: count < upTo("9999-12-31") };
}

/**
 * Of the first `count` months of two years, those that have records in both (1 is January): only they are compared, as a
 * month without a row is not one in which nothing was spent. `inARow`: with no month missing between them.
 */
export function sharedMonths(every: Pick<MonthTotals, "month">[], year: number, other: number, count: number) {
  const has = new Set(every.map((m) => m.month));
  const [here, there] = [monthsIn(year, count), monthsIn(other, count)];
  const months = here.flatMap((m, i) => (has.has(m) && has.has(there[i]) ? [i + 1] : []));
  return { months, inARow: months.length > 0 && months[months.length - 1] - months[0] === months.length - 1 };
}

/** Those months in words: "em outubro", "de outubro a dezembro", "em janeiro, março e abril". */
export const monthsSpan = (months: number[]) => {
  const [first, last] = [months[0], months[months.length - 1]];
  return months.length > 1 && last - first === months.length - 1 ? `de ${NAMES[first - 1]} a ${NAMES[last - 1]}` : `em ${listOf(months.map((m) => NAMES[m - 1]))}`;
};

/** "de janeiro a junho", or "em janeiro". */
export const monthSpan = (count: number) => (count === 1 ? `em ${NAMES[0]}` : `de ${NAMES[0]} a ${NAMES[count - 1]}`);

/** "a", "a e b", "a, b e c". */
export const listOf = (names: string[]) => (names.length > 1 ? `${names.slice(0, -1).join(", ")} e ${names[names.length - 1]}` : names.join(""));

/** The first `count` months of a year; a month without rows is zero. */
export const firstMonths = (every: MonthTotals[], year: number, count: number): MonthTotals[] =>
  monthsIn(year, count).map((month) => every.find((m) => m.month === month) ?? { month, spent: 0, received: 0 });

/** From one value to another: the change in money, and as a whole percentage unless the earlier one is zero. */
export function change(before: number, after: number) {
  const value = difference(after, before);
  const percent = before > 0 ? Math.round((Math.abs(cents(value)) * 100) / cents(before)) : null;
  return { value, percent };
}

/** "subiu 12%", "caiu menos de 1%", "igual"; null when there is no percentage to give. */
export function changeWords(before: number, after: number) {
  const { value, percent } = change(before, after);
  if (value === 0) return "igual";
  return percent === null ? null : `${value > 0 ? "subiu" : "caiu"} ${percentText(percent)}`;
}
export const percentText = (percent: number) => (percent === 0 ? "menos de 1%" : `${percent}%`);

/** "R$ 10,00 a mais", "R$ 10,00 a menos", "igual". */
export function moreOrLess(before: number, after: number) {
  const value = difference(after, before);
  return value === 0 ? "igual" : `${formatMoney(Math.abs(value))} ${value > 0 ? "a mais" : "a menos"}`;
}

/** The first days of a month: "1 a 26 de novembro", "1º de novembro". */
const firstDays = (day: number, name: string) => `${day === 1 ? "1º" : `1 a ${day}`} de ${name}`;

/**
 * What a whole calendar month is compared with: the month before it and the same month a year before. While the month is
 * under way, only its days until today count, and the same days of the other one. `known`: both are inside the complete
 * records. `words`: the other's name, with its days when they are not all of them. Nothing for a month not begun.
 */
export function comparisons(month: string, today: string, until: string) {
  const { from, to } = monthRange(month);
  if (from > today) return [];
  const running = today <= to;
  return [-1, -12].map((n) => {
    const other = shiftMonth(month, n);
    const whole = monthRange(other);
    const day = running ? Math.min(Number(today.slice(8)), Number(whole.to.slice(8))) : 0;
    const name = other.slice(0, 4) === month.slice(0, 4) ? monthName(other) : monthLabel(other);
    return {
      period: { from: whole.from, to: running ? `${other}-${String(day).padStart(2, "0")}` : whole.to },
      known: (running ? today : to) <= until,
      name,
      words: running ? firstDays(day, name) : name,
    };
  });
}

/** The days of another month that are those of the month under way until today. `known`: that month is whole inside the records. */
type SameDays = { from: string; to: string; spent: number; received: number; known: boolean };
/** What the month under way has until today, and the same days of the month before and of a year before. */
export type MonthToDate = { month: string; spent: number; received: number; last_month: SameDays; last_year: SameDays };

/** `month_to_date`, of the current month (`YYYY-MM`); null when the database calls it another one, as at midnight. */
export async function readMonthToDate(db: SupabaseClient, month: string): Promise<MonthToDate | null> {
  const { data, error } = await db.rpc("month_to_date", { p_month: `${month}-01` });
  if (error) throw new Error(`month_to_date failed: ${error.message}`);
  return data.state === "current" ? (data as MonthToDate) : null;
}

/**
 * The same of `comparisons`, as `month_to_date` gave it: `before` has the sums of a month whose days can be compared, and is null for
 * any other; `known` is then only why not: the records end before that month does, or else begin after it. `upTo`: its last day, in full.
 */
export function sameDays(of: MonthToDate, until: string) {
  return [of.last_month, of.last_year].map((o) => {
    const [month, day] = [o.to.slice(0, 7), Number(o.to.slice(8))];
    const name = namedMonth(month, of.month);
    return {
      name,
      words: firstDays(day, name),
      upTo: `até ${day === 1 ? "1º" : day} de ${name}`,
      known: monthRange(month).to <= until,
      before: o.known ? { expense: o.spent, income: o.received } : null,
    };
  });
}

/** Why a figure is compared with nothing, or not with some of what it would be: those of `comparisons` that could not be. */
export function uncomparedWords(others: { words: string; known: boolean }[]) {
  const of = (known: boolean) => listOf(others.filter((o) => o.known === known).map((o) => o.words));
  return [of(false) && `Registros incompletos para comparar com ${of(false)}.`, of(true) && `Sem registros de ${of(true)} para comparar.`].filter(Boolean).join(" ");
}

/** The one reason why none of these figures is compared with anything, which is then said once for all of them; null when one is compared, has nothing to say, or has another reason. */
export const sharedWhy = (figures: { why: string; compared: boolean }[]) => (figures.length > 0 && figures.every((f) => f.why && !f.compared && f.why === figures[0].why) ? figures[0].why : null);

/**
 * How a month's total stands to that of another, `before`, in one line: `text` is the way ("12% a mais", "5% a menos", "mais de 10
 * vezes" when a percentage would say nothing) and `than` the other month after it ("que novembro"); of one that rounds to no
 * difference, "igual a novembro" is all of it. Null when there is nothing to compare with.
 */
export function comparedWords(before: number, after: number, name: string) {
  const { value, percent } = change(before, after);
  if (percent === null) return null;
  if (percent === 0) return { way: "same" as const, text: `igual a ${name}`, than: "" };
  if (value < 0) return { way: "less" as const, text: `${percent}% a menos`, than: `que ${name}` };
  return percent > 999 ? { way: "more" as const, text: "mais de 10 vezes", than: name } : { way: "more" as const, text: `${percent}% a mais`, than: `que ${name}` };
}

/** What a comparison opens when it is pressed, the amount of the other month, or of its days: "Novembro: R$ …", "Até 26 de novembro: R$ …". */
export function comparedWith({ words, upTo }: { words: string; upTo: string | null }, before: number) {
  const of = upTo ?? words;
  return `${of[0].toUpperCase()}${of.slice(1)}: ${uncut(before)}`;
}

/** What is said under the figures of the month under way: until when they count, and what they are compared with when they are (`compared`). Null on the last day of a month that is compared with nothing: all of it is there. */
export function untilTodayWords(today: string, compared: boolean) {
  const day = Number(today.slice(8));
  if (compared) return `Totais e comparações até hoje, dia ${day === 1 ? "1º" : day}.`;
  return today < monthRange(today.slice(0, 7)).to ? "Os totais contam só até hoje." : null;
}

export type Moved = { label: string; before: number | null; after: number | null; value: number; percent: number | null };

/** The categories of two periods, from the largest rise to the largest fall; null where one has no row of it. */
export function whatMoved(before: TotalRow[], after: TotalRow[]): Moved[] {
  const of = (rows: TotalRow[], label: string) => rows.find((r) => r.label === label)?.total ?? null;
  return [...new Set([...after, ...before].map((r) => r.label))]
    .map((label) => {
      const [b, a] = [of(before, label), of(after, label)];
      return { label, before: b, after: a, ...change(b ?? 0, a ?? 0) };
    })
    .sort((x, y) => y.value - x.value || x.label.localeCompare(y.label, "pt-BR"));
}

/** The middle value, to the cent; of an even number of them, halfway between the two in the middle. */
export function median(values: number[]) {
  const sorted = values.map(cents).sort((a, b) => a - b);
  const half = sorted.length / 2;
  return Math.round((sorted[Math.ceil(half) - 1] + sorted[Math.floor(half)]) / 2) / 100;
}

const BASIS = 6;
/**
 * What the next months would be if they repeated the last six settled ones, whatever years are being compared: the
 * median of each kind, and the lowest and the highest spent. Null with fewer than three months since the first row.
 */
export function forecast(every: MonthTotals[], today: string, until: string) {
  const first = every[0]?.month;
  if (!first || first > today) return null;
  const months = monthsOf({ from: `${first}-01`, to: today }).filter((m) => settled(m, today, until)).slice(-BASIS);
  if (months.length < 3) return null;
  const basis = months.map((month) => every.find((m) => m.month === month) ?? { month, spent: 0, received: 0 });
  const spentEach = basis.map((m) => m.spent);
  const [received, spent] = [median(basis.map((m) => m.received)), median(spentEach)];
  const left = difference(received, spent);
  return { months, received, spent, lowest: Math.min(...spentEach), highest: Math.max(...spentEach), left, year: (cents(left) * 12) / 100 };
}

/** "janeiro a junho de 2031", "outubro de 2030 a março de 2031". */
export function spanWords(months: string[]) {
  const [first, last] = [months[0], months[months.length - 1]];
  return first.slice(0, 4) === last.slice(0, 4) ? `${monthName(first)} a ${monthLabel(last)}` : `${monthLabel(first)} a ${monthLabel(last)}`;
}

/** "800", "1,5 mil", "10 mil", "2 mi": the label of a line of a chart. */
export function shortAmount(value: number) {
  const [n, word] = Math.abs(value) >= 1e6 ? [value / 1e6, "mi"] : Math.abs(value) >= 1000 ? [value / 1000, "mil"] : [value, ""];
  return `${n.toLocaleString("pt-BR", { maximumFractionDigits: 2 })} ${word}`.trim();
}

const ALL = { from: null, to: null, category: null, method: null, query: null };

/** How many transactions each subcategory of a category has, of any day, by its name. */
export async function subcategoryCounts(db: SupabaseClient, c: Category) {
  const rows = await totals(db, { ...ALL, kind: c.kind, category: c.name, includeFuture: true }, "subcategory");
  return new Map(rows.map((r) => [r.label, r.items]));
}

export type MonthTotals = { month: string; spent: number; received: number };

/** The totals of every month that has a row, of either kind, the ones launched ahead too, the oldest first. */
export const everyMonth = cache(async (db: SupabaseClient): Promise<MonthTotals[]> => {
  const [spent, received] = await Promise.all((["expense", "income"] as const).map((kind) => totals(db, { ...ALL, kind, includeFuture: true }, "month")));
  const of = (rows: TotalRow[]) => new Map(rows.map((r) => [r.label, r.total]));
  const [out, back] = [of(spent), of(received)];
  return [...new Set([...out.keys(), ...back.keys()])].sort().map((month) => ({ month, spent: out.get(month) ?? 0, received: back.get(month) ?? 0 }));
});

/** The totals of both kinds in each month of a period, and how many transactions each is; a month without rows is zero. A month after the current one holds what is already launched for it. */
export async function byMonth(db: SupabaseClient, f: Filters & Period, today: string): Promise<(MonthTotals & { items: Record<MoneyKind, number> })[]> {
  const read = (range: Period, includeFuture: boolean) =>
    range.from > range.to
      ? Promise.resolve([[], []] as TotalRow[][])
      : Promise.all((["expense", "income"] as const).map((kind) => totals(db, { ...f, ...range, kind, includeFuture }, "month")));
  const next = `${shiftMonth(today.slice(0, 7), 1)}-01`;
  const parts = await Promise.all([
    read({ from: f.from, to: f.to < today ? f.to : today }, false),
    read({ from: f.from > next ? f.from : next, to: f.to }, true),
  ]);
  const of = (kind: 0 | 1, month: string) => parts.flatMap((part) => part[kind]).find((r) => r.label === month) ?? { total: 0, items: 0 };
  return monthsOf(f).map((month) => {
    const [spent, received] = [of(0, month), of(1, month)];
    return { month, spent: spent.total, received: received.total, items: { expense: spent.items, income: received.items } };
  });
}

/** A period's single total for one kind; zero when it has no rows. */
export async function total(db: SupabaseClient, f: Filters) {
  const [row] = await totals(db, f, "total");
  return row ?? { label: "total", total: 0, items: 0 };
}

export type Transaction = {
  id: string;
  occurred_on: string;
  kind: MoneyKind;
  description: string;
  amount: number;
  category: string;
  subcategory: string | null;
  payment_method: PaymentMethod | null;
  counterparty: string | null;
  installment_plan_id: string | null;
  installment_number: number | null;
  /** "3 de 10", or "parcela 3" when the plan's total is not known. */
  installment: string | null;
};

type ListRow = Omit<Transaction, "installment">;

/** `finance_list`: at most `limit` rows, in an order, after skipping some. */
export async function listRows(db: SupabaseClient, f: Filters, limit: number, order: Order = "newest", skip = 0): Promise<ListRow[]> {
  const { data, error } = await db.rpc("finance_list", { ...args(f), p_limit: limit, p_order: order, p_offset: skip });
  if (error) throw new Error(`finance_list failed: ${error.message}`);
  return (data ?? []) as ListRow[];
}

const MOST = 100;
/** Every row of the filters, in an order: `finance_list` gives a hundred at most, so what comes after them is asked for again. `enough`: stops before, once it has what it looks for. */
export async function allRows(db: SupabaseClient, f: Filters, order?: Order, enough: (rows: ListRow[]) => boolean = () => false): Promise<ListRow[]> {
  const rows: ListRow[] = [];
  for (;;) {
    const more = await listRows(db, f, MOST, order, rows.length);
    rows.push(...more);
    if (more.length < MOST || enough(rows)) return rows;
  }
}

/** Rows read by their ids, a hundred at a time, as the address of one question holds no more. What cannot be read is an error, not a row that is missing. */
export async function byIds<T>(ids: string[], read: (some: string[]) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>) {
  const parts = Array.from({ length: Math.ceil(ids.length / MOST) }, (_, i) => ids.slice(i * MOST, (i + 1) * MOST));
  const answers = await Promise.all(parts.map(read));
  return answers.flatMap(({ data, error }) => {
    if (error) throw new Error(`read by id failed: ${error.message}`);
    return data ?? [];
  });
}

/** The same rows, with each instalment's place in its plan. */
export async function withInstallments(db: SupabaseClient, rows: ListRow[]): Promise<Transaction[]> {
  const planIds = [...new Set(rows.map((r) => r.installment_plan_id).filter((id): id is string => Boolean(id)))];
  const plans = await byIds(planIds, (some) => db.from("installment_plans").select("id, installments").in("id", some));
  const sizeOf = new Map(plans.map((p) => [p.id as string, p.installments as number | null]));

  return rows.map((r) => {
    const size = r.installment_plan_id ? sizeOf.get(r.installment_plan_id) : null;
    const installment = r.installment_number
      ? size
        ? `${r.installment_number} de ${size}`
        : `parcela ${r.installment_number}`
      : null;
    return { ...r, amount: Number(r.amount), installment };
  });
}

export const list = async (db: SupabaseClient, f: Filters, limit: number, order?: Order) => withInstallments(db, await listRows(db, f, limit, order));

export type Plan = {
  plan_id: string;
  description: string;
  installment_amount: number;
  installments: number;
  total_is_known: boolean;
  paid: number;
  remaining: number;
  remaining_amount: number;
  first_on: string;
  next_on: string | null;
  last_on: string;
};

/** `installment_overview`: open plans, or every plan with `onlyOpen` false. */
export async function plans(db: SupabaseClient, query: string | null, onlyOpen: boolean): Promise<Plan[]> {
  const { data, error } = await db.rpc("installment_overview", {
    p_query: query ? escapeLike(query) : null,
    p_only_open: onlyOpen,
  });
  if (error) throw new Error(`installment_overview failed: ${error.message}`);
  return ((data ?? []) as Plan[]).map((p) => ({
    ...p,
    installment_amount: Number(p.installment_amount),
    remaining_amount: Number(p.remaining_amount),
  }));
}

/** The orders of "Compras parceladas"; the first is the one it opens with. */
export const PLAN_ORDERS = { termina: "Termina antes", parcela: "Maior parcela", pagar: "Mais a pagar" } as const;
export type PlanOrder = keyof typeof PLAN_ORDERS;

/**
 * The purchases in one of those orders. A finished one has nothing to pay and ends no more: it goes after the open ones,
 * the last to end first, but for "Maior parcela", which looks only at the instalment. Equal ones always stand the same way.
 */
export function orderPlans(rows: Plan[], order: PlanOrder) {
  const by = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
  const over = (p: Plan) => Number(p.remaining === 0);
  const first = {
    termina: () => 0,
    parcela: (a: Plan, b: Plan) => cents(b.installment_amount) - cents(a.installment_amount),
    pagar: (a: Plan, b: Plan) => over(a) - over(b) || cents(b.remaining_amount) - cents(a.remaining_amount),
  }[order];
  return [...rows].sort(
    (a, b) =>
      first(a, b) ||
      over(a) - over(b) ||
      (over(a) ? by(b.last_on, a.last_on) : by(a.last_on, b.last_on)) ||
      a.description.localeCompare(b.description, "pt-BR") ||
      by(a.plan_id, b.plan_id),
  );
}

/** "4 de 10 pagas", or "4 pagas de pelo menos 6" when the first instalments predate the records. */
export function paidOf(p: Plan) {
  return p.total_is_known ? `${p.paid} de ${p.installments} pagas` : `${p.paid} pagas de pelo menos ${p.installments}`;
}

/** What is said of a text that is no amount to launch, or to set as a limit. */
export const ABOVE_ZERO = "O valor precisa ser um número maior que zero, como 50 ou 1.234,56.";

/** An amount typed by a person, "1.234,56" or "1234.56", to two decimals; null when it is not a non-zero number. */
export function parseAmount(text: string) {
  let s = text.replace(/R\$|\s/g, "");
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  if (!/^-?\d+(\.\d{1,2})?$/.test(s)) return null;
  const n = Number(s);
  return n !== 0 && Math.abs(n) < 1e10 ? n : null;
}

/** The rows `add_transaction` created. */
export type Added = { transaction_id: string; plan_id: string | null; number: number | null; on_date: string; row_amount: number };

export type NewTransaction = {
  kind: MoneyKind;
  date: string;
  description: string;
  amount: number;
  categoryId: string;
  method: PaymentMethod | null;
  installments: number | null;
  amountIsTotal: boolean;
  source: "app" | "whatsapp";
  bank: string | null;
  counterparty: string | null;
};

/** One transaction of the form or the conversation, or a purchase in instalments, through `add_transaction`; it raises on bad input. */
export async function addTransaction(db: SupabaseClient, t: NewTransaction): Promise<Added[]> {
  const card = t.kind === "expense" && t.method === "credit_card";
  const { data, error } = await db.rpc("add_transaction", {
    p_kind: t.kind,
    p_occurred_on: t.date,
    p_description: t.description,
    p_amount: t.amount,
    p_category_id: t.categoryId,
    p_payment_method: t.method,
    p_installments: card && t.installments && t.installments > 1 ? t.installments : null,
    p_amount_is_total: t.amountIsTotal,
    p_source: t.source,
    p_bank: card ? t.bank : null,
    p_counterparty: t.kind === "income" ? t.counterparty : null,
  });
  if (error) throw new Error(`add_transaction failed: ${error.message}`);
  return ((data ?? []) as Added[])
    .map((r) => ({ ...r, row_amount: Number(r.row_amount) }))
    .sort((a, b) => (a.number ?? 1) - (b.number ?? 1));
}

/** The same transaction in each of several months, all or none, through `add_transaction_monthly`; the ids of what it created. */
export async function addMonthly(
  db: SupabaseClient,
  t: Omit<NewTransaction, "installments" | "amountIsTotal" | "source">,
  { times, monthEnd }: { times: number; monthEnd: boolean },
): Promise<string[]> {
  const { data, error } = await db.rpc("add_transaction_monthly", {
    p_times: times,
    p_month_end: monthEnd,
    p_kind: t.kind,
    p_occurred_on: t.date,
    p_description: t.description,
    p_amount: t.amount,
    p_category_id: t.categoryId,
    p_payment_method: t.method,
    p_bank: t.kind === "expense" && t.method === "credit_card" ? t.bank : null,
    p_counterparty: t.counterparty,
  });
  if (error) throw new Error(`add_transaction_monthly failed: ${error.message}`);
  return (data as { transaction_id: string }[]).map((r) => r.transaction_id);
}

/** Gives one subcategory to all that a launch created, or to none of them when it is not of their category. */
export async function setSubcategory(db: SupabaseClient, ids: string[], subcategory: string) {
  const { error } = await db.rpc("transactions_bulk_set", { p_ids: ids, p_expected: ids.length, p_patch: { subcategory_id: subcategory } });
  if (error) console.error("setSubcategory failed", error.message);
  return !error;
}

/** What a copy takes from a transaction, "Duplicar"; null when there is nothing to copy: gone, an instalment or a refund. */
export async function readForCopy(db: SupabaseClient, id: string) {
  if (!isId(id)) return null;
  const { data, error } = await db
    .from("transactions")
    .select("id, kind, occurred_on, description, amount, category_id, subcategory_id, payment_method, bank, counterparty")
    .eq("id", id)
    .is("installment_plan_id", null)
    .is("installment_number", null)
    .gt("amount", 0)
    .maybeSingle();
  if (error) throw new Error(`transaction to copy failed: ${error.message}`);
  return data && { ...data, kind: data.kind as MoneyKind, amount: Number(data.amount) };
}

/** The sum of some amounts, in cents. */
export const sum = (values: number[]) => values.reduce((s, v) => s + cents(v), 0) / 100;

/** A month still to come, with what is launched for it; `others`: how many of the `items` are not instalments. */
export type AheadMonth = { month: string; total: number; items: number; others: number };

/** Parcelamentos: every month from the next one on that has something launched, and the whole of them. */
export async function monthsAhead(db: SupabaseClient, today: string): Promise<{ months: AheadMonth[]; total: number }> {
  const from = `${shiftMonth(today.slice(0, 7), 1)}-01`;
  const ahead: Filters = { from, to: null, kind: "expense", category: null, method: null, query: null, includeFuture: true };
  const [rows, whole, others] = await Promise.all([
    totals(db, ahead, "month"),
    total(db, ahead),
    db.from("transactions").select("occurred_on").eq("kind", "expense").gte("occurred_on", from).is("installment_plan_id", null).is("installment_number", null),
  ]);
  if (others.error) throw new Error(`the months ahead failed: ${others.error.message}`);
  const count = (month: string) => (others.data ?? []).filter((r) => String(r.occurred_on).startsWith(month)).length;
  return { months: rows.map((r) => ({ month: r.label, total: r.total, items: r.items, others: count(r.label) })).sort((a, b) => (a.month < b.month ? -1 : 1)), total: whole.total };
}

/** "em 7 parcelas", "em 2 lançamentos", "em 7 parcelas e 1 outro lançamento": what a month still to come is made of. */
export function aheadWords({ items, others }: Pick<AheadMonth, "items" | "others">) {
  const instalments = items - others;
  if (instalments <= 0) return `em ${counted(items, "lançamento", "lançamentos")}`;
  return `em ${counted(instalments, "parcela", "parcelas")}${others > 0 ? ` e ${counted(others, "outro lançamento", "outros lançamentos")}` : ""}`;
}

export type Details = {
  id: string;
  bank: string | null;
  statement_text: string | null;
  statement_imports: { bank: string; invoice_due_on: string; file_name: string | null } | null;
};

/** What `finance_list` does not return: the card's bank, the statement's own text and the import a row came from. */
export async function details(db: SupabaseClient, ids: string[]) {
  const rows = await byIds(ids, (some) => db.from("transactions").select("id, bank, statement_text, statement_imports(bank, invoice_due_on, file_name)").in("id", some));
  return new Map((rows as unknown as Details[]).map((d) => [d.id, d]));
}

/**
 * How many transactions an import has, and the cards they are of. Read to the end, however many rows one answer brings:
 * a purchase in instalments has a row for every month. Null when they cannot be read.
 */
export async function readImported(db: SupabaseClient, id: string) {
  const cards: (string | null)[] = [];
  for (;;) {
    const { data, count, error } = await db
      .from("transactions")
      .select("card_last4", { count: "exact" })
      .eq("import_id", id)
      .order("id")
      .range(cards.length, cards.length + 999);
    if (error) return null;
    cards.push(...(data as { card_last4: string | null }[]).map((t) => t.card_last4));
    if (data.length === 0 || cards.length >= (count ?? 0)) return { count: cards.length, cards: cardsOf(cards) };
  }
}
