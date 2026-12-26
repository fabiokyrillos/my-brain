import type { SupabaseClient } from "@supabase/supabase-js";
import { ABOVE_ZERO, type TotalRow, cents, parseAmount, type periodState, shareText, uncut } from "./finance.ts";

// The limits of "Para onde foi": what each category may cost in a month, beside what it did. Every figure is one that `limits_overview`
// gives; here they are only put in words, and what the dialog says is told apart from what was saved.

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

/** A line of "Para onde foi": what a category had in the month, how much that is of all that was spent, and its limit. */
export type Where = { name: string; total: number; share: string | null; limit: Limit | null };

/** The categories of a month as `finance_totals` gave them, the largest first, each with its limit; then the limits of those that had nothing. `whole`: all that was spent. */
export function whereItWent(spent: TotalRow[], limits: Limit[], whole: number, state: ReturnType<typeof periodState>): Where[] {
  const [of, had] = [new Map(limits.map((l) => [l.category, l])), new Set(spent.map((r) => r.label))];
  return [
    ...spent.map((r) => ({ name: r.label, total: r.total, share: shareText(r.total, whole), limit: of.get(r.label) ?? null })),
    ...limits.filter((l) => !had.has(l.category)).map((l) => ({ name: l.category, total: state === "ahead" ? l.to_come : l.spent, share: null, limit: l })),
  ];
}

/** The lines of a phone: the `first` ones and every other that passed its limit, and the `rest`, which one line stands for. One alone is not worth that line. */
export function inView(all: Where[], first: number): { seen: Where[]; rest: Where[] } {
  const stays = (w: Where, i: number) => i < first || (w.limit?.over ?? false);
  const rest = all.filter((w, i) => !stays(w, i));
  return rest.length > 1 ? { seen: all.filter(stays), rest } : { seen: all, rest: [] };
}

/** What a row says, in a month that is over, under way or still to come: the amount, the limit it is of, and what is left or was passed. */
export function limitWords(l: Limit, state: ReturnType<typeof periodState>) {
  const amount = { past: `Ficou em ${uncut(l.spent)}`, current: uncut(l.spent), ahead: `Já lançado: ${uncut(l.to_come)}` }[state];
  // The function gives it with a sign, which the word says.
  const left = `${l.over ? "Passou" : state === "past" ? "Sobraram" : "Faltam"} ${uncut(Math.abs(l.left_amount))}`;
  const counting = state === "current" && l.to_come !== 0 ? `, contando ${uncut(l.to_come)} que ainda vencem este mês` : "";
  return { amount, of: `de ${uncut(l.monthly_limit)}`, under: left + counting };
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
