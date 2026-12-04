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

const isoDay = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const label = z.string().trim().min(1).max(200);

/*
  The notices (ADR-200). Each is optional with an empty default: a project
  whose function predates them answers without these keys, and that is a panel
  with no notices, not a missing panel.
*/
const noticesShape = {
  dates_upcoming: z
    .array(z.object({ title: label, date: isoDay, days_until: z.number().int().nonnegative() }))
    .max(3)
    .default([]),
  dates_upcoming_count: z.number().int().nonnegative().default(0),
  budgets_tight: z
    .array(
      z.object({
        category: label,
        budget: z.number().finite().positive(),
        spent: z.number().finite().nonnegative(),
        percent: z.number().int().nonnegative(),
      }),
    )
    .max(3)
    .default([]),
  budgets_tight_count: z.number().int().nonnegative().default(0),
  plans_ending: z
    .array(
      z.object({
        description: label,
        installments: z.number().int().positive(),
        installment_amount: z.number().finite().positive(),
        total: z.number().finite().positive(),
        last_date: isoDay,
      }),
    )
    .max(3)
    .default([]),
  plans_ending_count: z.number().int().nonnegative().default(0),
};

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
    ...noticesShape,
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
  /** Important dates in the next 14 days, nearest first; at most three listed. */
  readonly datesUpcoming: readonly { readonly title: string; readonly date: string; readonly daysUntil: number }[];
  readonly datesUpcomingCount: number;
  /** This month's budgets at 80% or more; at most three listed. */
  readonly budgetsTight: readonly {
    readonly category: string;
    readonly budget: number;
    readonly spent: number;
    readonly percent: number;
  }[];
  readonly budgetsTightCount: number;
  /** Instalment plans whose last instalment falls in this month; largest first. */
  readonly plansEnding: readonly {
    readonly description: string;
    readonly installments: number;
    readonly installmentAmount: number;
    readonly total: number;
    readonly lastDate: string;
  }[];
  readonly plansEndingCount: number;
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
    datesUpcoming: row.dates_upcoming.map((d) => ({ title: d.title, date: d.date, daysUntil: d.days_until })),
    datesUpcomingCount: Math.max(row.dates_upcoming_count, row.dates_upcoming.length),
    budgetsTight: row.budgets_tight,
    budgetsTightCount: Math.max(row.budgets_tight_count, row.budgets_tight.length),
    plansEnding: row.plans_ending.map((p) => ({
      description: p.description,
      installments: p.installments,
      installmentAmount: p.installment_amount,
      total: p.total,
      lastDate: p.last_date,
    })),
    plansEndingCount: Math.max(row.plans_ending_count, row.plans_ending.length),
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
