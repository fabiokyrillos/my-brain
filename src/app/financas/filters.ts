import type { SupabaseClient } from "@supabase/supabase-js";
import { MANY } from "@/lib/bulk";
import { type Category, type Filters, listRows, periodState, readPeriod, total } from "@/lib/finance";
import { GROUPS, type Group, VIEWS, type View, groupsOf, inView, kindOf, readAsked } from "@/lib/money-views";
import { addDays } from "@/lib/time";
import { MONEY_KIND_KEYS, oneOf } from "@/lib/vocab";

/** What the address of "Lançamentos" says: a view, a period and what is asked for. `param`: a value as it is written there. */
export function readFilters(param: (name: string) => string, today: string, categories: Category[]) {
  const asked = readAsked(param, categories);
  const groups = groupsOf(asked);
  const named = oneOf(Object.keys(VIEWS) as View[], param("visao")) ?? "lista";
  // With nothing left to group by, what is chosen is a list.
  const view = named === "grupos" && groups.length === 0 ? "lista" : named;
  const by = oneOf(Object.keys(GROUPS) as Group[], param("por"));
  const period = inView(view, readPeriod((name) => param(name).trim(), today));
  const state = periodState(period, today);
  // Two kinds may have a category of the same name: the one chosen is of its own kind.
  const kind = kindOf(asked);
  // A period still to come is read with what is already launched for it; any other stops at today.
  const whole: Filters = { ...period, kind: null, category: null, method: null, query: null, includeFuture: state === "ahead" };
  return {
    view,
    /** What "Agrupado" groups by: the one chosen, while it is offered. */
    by: by && groups.includes(by) ? by : groups[0],
    period,
    state,
    asked,
    kind,
    filters: { ...whole, ...asked, kind, category: asked.category?.name ?? null, subcategory: asked.subcategory?.name ?? null } as Filters & { to: string },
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
