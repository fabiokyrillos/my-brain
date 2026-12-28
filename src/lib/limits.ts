import type { SupabaseClient } from "@supabase/supabase-js";
import { ABOVE_ZERO, type TotalRow, cents, formatMoney, parseAmount, type periodState, shareText, spanWords, uncut } from "./finance.ts";

// "Para onde foi": what each category may cost in a month, or what it usually does, beside what it did. Every figure is one that
// `limits_overview` or `category_usual` gives; here they are only put in words, and what the dialog says is told apart from what was saved.

export type Limit = {
  category_id: string;
  category: string;
  monthly_limit: number;
  /** Up to today, and in how many transactions. */
  spent: number;
  items: number;
  /** Already launched for the rest of the month. */
  to_come: number;
  /** The limit less both: negative when it is passed. */
  left_amount: number;
  over: boolean;
};

/** `limits_overview`: each limit against a month (`YYYY-MM`), the most used first. A limit has no history: a past month is read against that of today. */
export async function limitsOverview(db: SupabaseClient, month: string): Promise<Limit[]> {
  const { data, error } = await db.rpc("limits_overview", { p_month: `${month}-01` });
  if (error) throw new Error(`limits_overview failed: ${error.message}`);
  return ((data ?? []) as Limit[]).map((l) => ({
    ...l,
    monthly_limit: Number(l.monthly_limit),
    spent: Number(l.spent),
    to_come: Number(l.to_come),
    left_amount: Number(l.left_amount),
  }));
}

/** What is usual for the categories of a month; the comment of its migration says what each figure is. `usual`: null with fewer than three months to go by; `over_usual`: how much the month has over it, with what is launched for its days to come. */
export type Usual = { month: string; usual_months: string[]; rows: { category: string; spent: number; to_come: number; usual: number | null; over_usual: number | null }[] };

/** `category_usual`, of a `YYYY-MM` month. */
export async function categoryUsual(db: SupabaseClient, month: string): Promise<Usual> {
  const { data, error } = await db.rpc("category_usual", { p_month: `${month}-01` });
  if (error) throw new Error(`category_usual failed: ${error.message}`);
  return data as Usual;
}

/** What is usual, for the month that it was asked of: none for one before the first of the months that it is made of, which all came after it. */
export const usualThen = (of: Usual | null) => (of && of.month.slice(0, 7) < (of.usual_months[0] ?? "") ? null : of);

type Money = { amount: number; amount_text: string };
/**
 * The same for the assistant, by how much each category is over what is usual, the most first, and those with no usual last. In a
 * month to come what is under it says nothing, as the month only has what is already launched, and neither does it on "Resumo".
 */
export function usualGiven(of: Usual, state: ReturnType<typeof periodState>) {
  const known = usualThen(of);
  const money = (amount: number): Money => ({ amount, amount_text: formatMoney(amount) });
  const rows = of.rows.map((r) => ({ ...r, usual: known ? r.usual : null, over_usual: known ? r.over_usual : null })).filter((r) => r.spent !== 0 || r.to_come !== 0 || r.usual !== null);
  const over = (r: { over_usual: number | null }) => r.over_usual ?? -Infinity;
  rows.sort((a, b) => (over(a) === over(b) ? 0 : over(b) - over(a)));
  return {
    // With too few months the database gives none of any category, and says which they were.
    usual_is_made_of_months: rows.some((r) => r.usual !== null) ? of.usual_months.length : 0,
    over: rows.filter((r) => over(r) > 0).length,
    rows: rows.map(({ category, spent, to_come, usual, over_usual }) => ({
      category,
      ...(state === "ahead" ? {} : { spent: money(spent) }),
      ...(to_come !== 0 ? { still_to_come: money(to_come) } : {}),
      ...(usual !== null ? { usual: money(usual) } : known ? { usual: "none: there is nothing usual to compare it with" } : {}),
      ...(over_usual === null || over_usual === 0 || (over_usual < 0 && state === "ahead") ? {} : over_usual > 0 ? { over_usual: money(over_usual) } : { under_usual: money(-over_usual) }),
    })),
  };
}

/**
 * A line of "Para onde foi": what a category had in the month, how much that is of all that was spent, its limit, and what is usual for it with how much the month is over that.
 * `coming`: what is launched for the days to come of the current month, which that counts; zero for one with a limit, which has its own.
 */
export type Where = { name: string; total: number; coming: number; share: string | null; limit: Limit | null; usual: number | null; over: number | null };

/**
 * The categories of a month as `finance_totals` gave them, the largest first, each with its limit; then, in the current month, those with
 * no limit that only have something still to come, in the order of `category_usual`; then the limits of those that had nothing.
 * `whole`: all that was spent; `usual`: null when it could not be read. One that has only a usual is no line.
 */
export function whereItWent(spent: TotalRow[], limits: Limit[], whole: number, state: ReturnType<typeof periodState>, usual: Usual | null = null): Where[] {
  const [of, had] = [new Map(limits.map((l) => [l.category, l])), new Set(spent.map((r) => r.label))];
  const known = new Map(usual?.rows.map((r) => [r.category, r]));
  const line = (name: string, total: number, share: string | null): Where => {
    const [limit, its] = [of.get(name) ?? null, known.get(name)];
    return { name, total, coming: state === "current" && !limit ? (its?.to_come ?? 0) : 0, share, limit, usual: its?.usual ?? null, over: its?.over_usual ?? null };
  };
  const onlyComing = state === "current" ? (usual?.rows ?? []).filter((r) => r.to_come !== 0 && !had.has(r.category) && !of.has(r.category)) : [];
  return [
    ...spent.map((r) => line(r.label, r.total, shareText(r.total, whole))),
    ...onlyComing.map((r) => line(r.category, 0, null)),
    ...limits.filter((l) => !had.has(l.category)).map((l) => line(l.category, state === "ahead" ? l.to_come : l.spent, null)),
  ];
}

/** The one scale of the bars and of their ticks: the largest of what the categories have and of what is usual for them. */
export const whereScale = (all: Where[]) => Math.max(0, ...all.flatMap((w) => [w.total, w.total + w.coming, w.usual ?? 0]));

/** Where the tick of a line is, as an amount: at what is usual for a category. One with a limit is measured by it and has none, and neither has a usual of zero. */
export const tickOf = (w: Where) => (!w.limit && w.usual !== null && w.usual > 0 ? w.usual : null);

/** What stands under a category with no limit that has more than is usual for it; null for any other, and in a month to come: what is normal is not told. */
export function overUsualWords(w: Where, state: ReturnType<typeof periodState>) {
  if (w.limit || w.over === null || w.over <= 0 || state === "ahead") return null;
  return state === "past" ? `${uncut(w.over)} acima do costume` : `Já passou ${uncut(w.over)} do costume`;
}

/** What "costume" is, beside its key. */
export const usualMonthsWords = (months: string[]) => `O costume de cada categoria é a mediana de ${spanWords(months)}.`;

/** The lines of a phone: the `first` ones and every other that passed its limit, and the `rest`, which one line stands for. One alone is not worth that line. */
export function inView(all: Where[], first: number): { seen: Where[]; rest: Where[] } {
  const stays = (w: Where, i: number) => i < first || (w.limit?.over ?? false);
  const rest = all.filter((w, i) => !stays(w, i));
  return rest.length > 1 ? { seen: all.filter(stays), rest } : { seen: all, rest: [] };
}

/** What is launched for the days to come of the current month, in words; null when nothing is. `spent`: the amount that it stands under: when that is zero, nothing is counted in it. */
export const countingWords = (coming: number, spent?: number) => (coming === 0 ? null : spent === 0 ? `${uncut(coming)} ainda vencem este mês` : `contando ${uncut(coming)} que ainda vencem este mês`);

/** What a row says, in a month that is over, under way or still to come: the amount, the limit it is of, and `under` it what is left or was passed, `left`, with what that counts; a table has the two apart, `counting` under the amount. */
export function limitWords(l: Limit, state: ReturnType<typeof periodState>) {
  const amount = { past: `Ficou em ${uncut(l.spent)}`, current: uncut(l.spent), ahead: `Já lançado: ${uncut(l.to_come)}` }[state];
  // The function gives it with a sign, which the word says.
  const left = `${l.over ? "Passou" : state === "past" ? "Sobraram" : "Faltam"} ${uncut(Math.abs(l.left_amount))}`;
  const coming = state === "current" ? l.to_come : 0;
  return { amount, of: `de ${uncut(l.monthly_limit)}`, left, counting: countingWords(coming, l.spent), under: [left, countingWords(coming)].filter(Boolean).join(", ") };
}

/** Why a text is no limit, or null: an empty field is a category with none. */
export function limitProblem(text: string) {
  if (!text.trim()) return null;
  const amount = parseAmount(text);
  return amount === null || amount <= 0 ? ABOVE_ZERO : null;
}

/** A field of the dialog: what it said when the dialog was opened, and what it says now. */
export type LimitField = { category: string; before: string; now: string };

/**
 * What "Salvar" writes: only the fields that say another amount than when the dialog was opened, so that a limit that
 * the other member changed meanwhile stays, unless it was changed here too. Null when one of them is no amount.
 */
export function changedLimits(fields: LimitField[]) {
  if (fields.some((f) => limitProblem(f.now))) return null;
  const said = (text: string) => cents(parseAmount(text) ?? 0);
  const changed = fields.filter((f) => said(f.before) !== said(f.now));
  return {
    set: changed.filter((f) => f.now.trim()).map((f) => ({ category_id: f.category, monthly_limit: said(f.now) / 100 })),
    clear: changed.filter((f) => !f.now.trim()).map((f) => f.category),
  };
}
