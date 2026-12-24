import type { SupabaseClient } from "@supabase/supabase-js";
import { type periodState, formatMoney, parseAmount, uncutMoney } from "./finance.ts";

/**
 * "Tetos do mês": what each category of expense may cost in a month, shared by the page and the agent's tool. Every figure
 * is one of `limits_overview` (migration 20261224154205); here each is only put in words, and the dialog's fields are
 * read. Nothing is added up or subtracted. No secrets; tested in limits.test.ts.
 */

export type Limit = {
  category_id: string;
  category: string;
  monthly_limit: number;
  /** Until today, and in how many transactions. */
  spent: number;
  items: number;
  /** Already launched for the rest of the month. */
  to_come: number;
  /** The limit less both: negative when it is passed. */
  left_amount: number;
  over: boolean;
};

/** Every limit against a month (`YYYY-MM`), the most used first. There is one figure for a limit, whatever the month. */
export async function readLimits(db: SupabaseClient, month: string): Promise<Limit[]> {
  const { data, error } = await db.rpc("limits_overview", { p_month: `${month}-01` });
  if (error) throw new Error(`limits_overview failed: ${error.message}`);
  return ((data ?? []) as Limit[]).map((l) => ({ ...l, monthly_limit: Number(l.monthly_limit), spent: Number(l.spent), to_come: Number(l.to_come), left_amount: Number(l.left_amount) }));
}

/** What a row says of a limit, by whether its month is over, holds today or has not begun: `before` the amount, the amount, the `whole` it is of, and the line under them. */
export function limitWords(l: Limit, state: ReturnType<typeof periodState>) {
  const left = l.over ? "Passou" : state === "past" ? "Sobraram" : "Faltam";
  const counting = state === "current" && l.to_come > 0 ? `, contando ${uncutMoney(l.to_come)} que ainda vencem este mês` : "";
  return {
    before: { past: "Ficou em", current: "", ahead: "Já lançado:" }[state],
    amount: formatMoney(state === "ahead" ? l.to_come : l.spent),
    whole: `de ${formatMoney(l.monthly_limit)}`,
    under: `${left} ${uncutMoney(Math.abs(l.left_amount))}${counting}`,
  };
}

/** How long the bar of a limit is, from 0 to 1: what was spent and what is to come, against it. */
export const filled = (l: Pick<Limit, "monthly_limit" | "left_amount">) => Math.min(Math.max(1 - l.left_amount / l.monthly_limit, 0), 1);

/** A limit as a field says it: null when it is not an amount above zero. */
export function readLimit(text: string) {
  const amount = parseAmount(text);
  return amount !== null && amount > 0 ? amount : null;
}

/**
 * What "Salvar" writes: only the fields that say another amount than when the dialog was opened (`was`), so that what the
 * other member changed meanwhile stays; one that was emptied takes its limit away. Null when any says no amount.
 */
export function limitChanges(fields: { id: string; was: string; now: string }[]) {
  const set: { category_id: string; monthly_limit: number }[] = [];
  const remove: string[] = [];
  for (const { id, was, now } of fields) {
    if (!now.trim()) {
      if (was) remove.push(id);
      continue;
    }
    const amount = readLimit(now);
    if (amount === null) return null;
    if (amount !== readLimit(was)) set.push({ category_id: id, monthly_limit: amount });
  }
  return { set, remove };
}
