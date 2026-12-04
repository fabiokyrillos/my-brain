import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { loadHouseholdHomeSummary, parseHouseholdHomeSummary } from "./home-summary";

const answer = {
  has_household: true,
  today: "2026-12-03",
  month_start: "2026-12-01",
  expense_total: 4221.59,
  expense_count: 37,
  income_total: 0,
  chores_overdue_count: 6,
  chores_overdue: [
    { title: "Limpar Cooktop", days_overdue: 139 },
    { title: "Lavar carro", days_overdue: 13 },
  ],
  chores_due_today: 1,
  shopping_open_count: 4,
  next_trip: { name: "Fortaleza", start_date: "2026-12-26", end_date: "2026-12-30", days_until: 23 },
};

function clientAnswering(result: { data: unknown; error: unknown } | Error) {
  const rpc = vi.fn(async () => {
    if (result instanceof Error) throw result;
    return result;
  });
  const schema = vi.fn(() => ({ rpc }));
  return { client: { schema } as unknown as SupabaseClient, rpc, schema };
}

describe("the household summary on Hoje (ADR-198)", () => {
  it("shapes the database's answer and adds no figure of its own", () => {
    expect(parseHouseholdHomeSummary(answer)).toEqual({
      expenseTotal: 4221.59,
      expenseCount: 37,
      incomeTotal: 0,
      choresOverdueCount: 6,
      choresOverdue: [
        { title: "Limpar Cooktop", daysOverdue: 139 },
        { title: "Lavar carro", daysOverdue: 13 },
      ],
      choresDueToday: 1,
      shoppingOpenCount: 4,
      nextTrip: { name: "Fortaleza", startDate: "2026-12-26", daysUntil: 23 },
      datesUpcoming: [],
      datesUpcomingCount: 0,
      budgetsTight: [],
      budgetsTightCount: 0,
      plansEnding: [],
      plansEndingCount: 0,
    });
  });

  it("reads the notices when the function gives them, trimming a title (ADR-200)", () => {
    const parsed = parseHouseholdHomeSummary({
      ...answer,
      dates_upcoming: [{ title: "Aniversário de namoro ", category: "aniversario", date: "2026-12-03", days_until: 0 }],
      dates_upcoming_count: 1,
      budgets_tight: [{ category: "Alimentação", budget: 1000, spent: 920, percent: 92 }],
      budgets_tight_count: 1,
      plans_ending: [{ description: "Sofá", installments: 10, installment_amount: 537.27, total: 5372.7, last_date: "2026-12-28" }],
      plans_ending_count: 5,
    });
    expect(parsed?.datesUpcoming).toEqual([{ title: "Aniversário de namoro", date: "2026-12-03", daysUntil: 0 }]);
    expect(parsed?.budgetsTight).toEqual([{ category: "Alimentação", budget: 1000, spent: 920, percent: 92 }]);
    expect(parsed?.plansEnding).toEqual([{ description: "Sofá", installments: 10, installmentAmount: 537.27, total: 5372.7, lastDate: "2026-12-28" }]);
    expect(parsed?.plansEndingCount).toBe(5);
  });

  it("is no panel for an account without a household", () => {
    expect(parseHouseholdHomeSummary({ has_household: false })).toBeNull();
  });

  it("is no panel for anything that is not the contract", () => {
    for (const malformed of [
      null,
      undefined,
      "x",
      {},
      { ...answer, expense_total: "4221.59" },
      { ...answer, expense_total: -1 },
      { ...answer, chores_overdue: [{ title: "", days_overdue: 3 }] },
      { ...answer, chores_overdue: new Array(4).fill({ title: "x", days_overdue: 1 }) },
      { ...answer, next_trip: { name: "Fortaleza", start_date: "26/12/2026", days_until: 23 } },
      { ...answer, next_trip: { name: "Fortaleza", start_date: "2026-12-26", days_until: -1 } },
    ]) {
      expect(parseHouseholdHomeSummary(malformed), JSON.stringify(malformed)).toBeNull();
    }
  });

  it("asks Casa's schema, with the owner's local date", async () => {
    const { client, rpc, schema } = clientAnswering({ data: answer, error: null });
    const summary = await loadHouseholdHomeSummary(client, "2026-12-03");
    expect(schema).toHaveBeenCalledWith("casa");
    expect(rpc).toHaveBeenCalledWith("brain_home_summary", { p_today: "2026-12-03" });
    expect(summary?.expenseTotal).toBe(4221.59);
  });

  it("fails closed: an error or a throw is no panel, never an exception", async () => {
    expect(await loadHouseholdHomeSummary(clientAnswering({ data: null, error: { code: "PGRST202" } }).client, "2026-12-03")).toBeNull();
    expect(await loadHouseholdHomeSummary(clientAnswering(new Error("network")).client, "2026-12-03")).toBeNull();
  });
});
