import { type TotalRow, monthsOf } from "./finance.ts";

// "Explorar": one payer, description, category or search, month by month. No amount is worked out here: every one comes
// from `finance_totals`; the code only says which months have nothing.

/**
 * Of the months that `finance_totals` gave, the oldest first: the ones that are counted, from the first that has something
 * to that of the day `until`, and those of them that have nothing.
 */
export function countedMonths(rows: Pick<TotalRow, "label">[], until: string) {
  const months = rows.length > 0 ? monthsOf({ from: `${rows[0].label}-01`, to: until }) : [];
  const has = new Set(rows.map((r) => r.label));
  return { months, empty: months.filter((m) => !has.has(m)) };
}
