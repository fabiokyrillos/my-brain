import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * The household panel on Hoje (ADR-198).
 *
 * One read of `casa.brain_home_summary`, the function Casa Amor Fluxo's schema
 * exposes for this page. Every figure is computed there, by the database, under
 * the owner's own session and Casa's row-level security: this module validates
 * the answer and shapes it, and adds no number of its own.
 *
 * It fails closed to `null`, and `null` means no panel. An account with no
 * household, a project without the function, a malformed answer and a failed
 * request all look the same from Hoje: the page it would have rendered on is
 * the owner's cockpit, and an optional summary of another application is the
 * last thing that may take it down or draw an error across it.
 */

const summarySchema = z.discriminatedUnion("has_household", [
  z.object({ has_household: z.literal(false) }),
  z.object({
    has_household: z.literal(true),
    expense_total: z.number().finite().nonnegative(),
    expense_count: z.number().int().nonnegative(),
    income_total: z.number().finite().nonnegative(),
    chores_overdue_count: z.number().int().nonnegative(),
    chores_overdue: z
      .array(z.object({ title: z.string().min(1).max(200), days_overdue: z.number().int().positive() }))
      .max(3),
    chores_due_today: z.number().int().nonnegative(),
    shopping_open_count: z.number().int().nonnegative(),
    next_trip: z
      .object({
        name: z.string().min(1).max(200),
        start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        days_until: z.number().int().nonnegative(),
      })
      .nullable(),
  }),
]);

export type HouseholdHomeSummary = {
  readonly expenseTotal: number;
  readonly expenseCount: number;
  readonly incomeTotal: number;
  readonly choresOverdueCount: number;
  readonly choresOverdue: readonly { readonly title: string; readonly daysOverdue: number }[];
  readonly choresDueToday: number;
  readonly shoppingOpenCount: number;
  readonly nextTrip: { readonly name: string; readonly startDate: string; readonly daysUntil: number } | null;
};

/** Pure: the database's answer, validated and renamed. `null` when it is not one. */
export function parseHouseholdHomeSummary(data: unknown): HouseholdHomeSummary | null {
  const parsed = summarySchema.safeParse(data);
  if (!parsed.success || !parsed.data.has_household) return null;
  const row = parsed.data;
  return {
    expenseTotal: row.expense_total,
    expenseCount: row.expense_count,
    incomeTotal: row.income_total,
    choresOverdueCount: row.chores_overdue_count,
    choresOverdue: row.chores_overdue.map((chore) => ({ title: chore.title, daysOverdue: chore.days_overdue })),
    choresDueToday: row.chores_due_today,
    shoppingOpenCount: row.shopping_open_count,
    nextTrip: row.next_trip
      ? { name: row.next_trip.name, startDate: row.next_trip.start_date, daysUntil: row.next_trip.days_until }
      : null,
  };
}

/**
 * @param today the owner's local date, `YYYY-MM-DD`: the month and "overdue"
 * are the owner's, not the server's.
 */
export async function loadHouseholdHomeSummary(
  client: SupabaseClient,
  today: string,
): Promise<HouseholdHomeSummary | null> {
  try {
    const { data, error } = await client.schema("casa").rpc("brain_home_summary", { p_today: today });
    if (error) return null;
    return parseHouseholdHomeSummary(data);
  } catch {
    return null;
  }
}
