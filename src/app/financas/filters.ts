import type { SupabaseClient } from "@supabase/supabase-js";
import { MANY } from "@/lib/bulk";
import { type Category, type Filters, listRows, periodState, readPayer, readPeriod, total } from "@/lib/finance";
import { addDays } from "@/lib/time";
import { MONEY_KIND_KEYS, PAYMENT_METHOD_KEYS, oneOf } from "@/lib/vocab";

/** What the address of Finanças says: a period, a kind, who paid, a category, a method and a search. */
export function readFilters(param: (name: string) => string, today: string, categories: Category[]) {
  const period = readPeriod(param, today);
  const state = periodState(period, today);
  const tipo = oneOf(MONEY_KIND_KEYS, param("tipo"));
  // An expense has nobody who paid it; and "nobody" alone would be every expense, so it is asked of the incomes.
  const payer = tipo === "expense" ? null : readPayer(param("de"));
  const asked = tipo ?? (payer === "" ? "income" : null);
  const method = oneOf(PAYMENT_METHOD_KEYS, param("forma"));
  const query = param("q") || null;
  const category = categories.find((c) => c.id === param("categoria") && (!asked || c.kind === asked)) ?? null;
  // Two kinds may have a category of the same name: the one chosen is of its own kind.
  const kind = asked ?? category?.kind ?? null;
  // A period still to come is read with what is already launched for it; any other stops at today.
  const whole: Filters = { ...period, kind: null, category: null, method: null, query: null, includeFuture: state === "ahead" };
  return {
    period,
    state,
    asked,
    payer,
    method,
    query,
    category,
    kind,
    whole,
    filters: { ...whole, kind, category: category?.name ?? null, method, query, payer } as Filters,
    /** What a period that holds today still has after it; null for any other. */
    later: state === "current" && period.to > today ? { from: addDays(today, 1), includeFuture: true } : null,
  };
}

/** The totals of the filters, one for each kind that they let through. */
export const eachKind = (db: SupabaseClient, f: Filters) => Promise.all((f.kind ? [f.kind] : MONEY_KIND_KEYS).map(async (kind) => ({ kind, ...(await total(db, { ...f, kind })) })));

/** The most that `finance_list` gives at once. */
const MOST = 100;

/**
 * The transactions of the filters, newest first, as many as can be chosen at once. `finance_list` gives a hundred at a
 * time, so it goes on from the day where it stopped; `short`: a single day has more than that, and some are missing.
 * `enough`: stops before, once it has what it looks for.
 */
export async function gather(db: SupabaseClient, f: Filters & { to: string }, enough: (rows: Awaited<ReturnType<typeof listRows>>) => boolean = (rows) => rows.length >= MANY) {
  const rows: Awaited<ReturnType<typeof listRows>> = [];
  let short = false;
  for (let to = f.to; !f.from || to >= f.from; ) {
    const page = await listRows(db, { ...f, to }, MOST);
    if (page.length < MOST) {
      rows.push(...page);
      break;
    }
    const oldest = page[page.length - 1].occurred_on;
    const newer = page.filter((r) => r.occurred_on > oldest);
    if (newer.length > 0) {
      rows.push(...newer);
      to = oldest;
    } else {
      rows.push(...page);
      const day = await eachKind(db, { ...f, from: oldest, to: oldest });
      short ||= day.reduce((n, t) => n + t.items, 0) > MOST;
      to = addDays(oldest, -1);
    }
    if (enough(rows)) break;
  }
  return { rows, short };
}
