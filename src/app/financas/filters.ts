import type { SupabaseClient } from "@supabase/supabase-js";
import { type Category, type Filters, periodState, readPeriod, total } from "@/lib/finance";
import { GROUPS, type Group, VIEWS, type View, groupsOf, inView, kindOf, readAsked, readOrder } from "@/lib/money-views";
import { addDays } from "@/lib/time";
import { MONEY_KIND_KEYS, oneOf } from "@/lib/vocab";

/** What the address of "Lançamentos" says: a view, a period, what is asked for and an order. `param`: a value as it is written there. */
export function readFilters(param: (name: string) => string, today: string, categories: Category[]) {
  const asked = readAsked(param, categories);
  const groups = groupsOf(asked);
  const named = oneOf(Object.keys(VIEWS) as View[], param("visao")) ?? "lista";
  // With nothing left to group by, what is chosen is a list.
  const view = named === "grupos" && groups.length === 0 ? "lista" : named;
  const by = oneOf(Object.keys(GROUPS) as Group[], param("por"));
  const chosen = readPeriod((name) => param(name).trim(), today);
  const period = inView(view, chosen);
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
    /** The period as it was chosen, which the address keeps: "Mês a mês" shows twelve months in the place of one. */
    chosen,
    state,
    asked,
    /** Of the list; the other views only keep it. */
    order: readOrder(param),
    kind,
    filters: { ...whole, ...asked, kind, category: asked.category?.name ?? null, subcategory: asked.subcategory?.name ?? null } as Filters & { to: string },
    /** What a period that holds today still has after it; null for any other. */
    later: state === "current" && period.to > today ? { from: addDays(today, 1), includeFuture: true } : null,
  };
}

/** The totals of the filters, one for each kind that they let through. */
export const eachKind = (db: SupabaseClient, f: Filters) => Promise.all((f.kind ? [f.kind] : MONEY_KIND_KEYS).map(async (kind) => ({ kind, ...(await total(db, { ...f, kind })) })));
