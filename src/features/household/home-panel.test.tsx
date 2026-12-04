import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { formatHouseholdDay, formatHouseholdMoney, HouseholdHomePanel } from "./home-panel";
import type { HouseholdHomeSummary } from "./home-summary";

afterEach(cleanup);

const full: HouseholdHomeSummary = {
  expenseTotal: 4221.59,
  expenseCount: 37,
  incomeTotal: 0,
  choresOverdueCount: 6,
  choresOverdue: [
    { title: "Limpar Cooktop", daysOverdue: 139 },
    { title: "Lavar carro", daysOverdue: 13 },
    { title: "Regar plantas", daysOverdue: 1 },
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
};

const quiet: HouseholdHomeSummary = {
  expenseTotal: 0,
  expenseCount: 0,
  incomeTotal: 0,
  choresOverdueCount: 0,
  choresOverdue: [],
  choresDueToday: 0,
  shoppingOpenCount: 0,
  nextTrip: null,
  datesUpcoming: [],
  datesUpcomingCount: 0,
  budgetsTight: [],
  budgetsTightCount: 0,
  plansEnding: [],
  plansEndingCount: 0,
};

const text = (value: string | null | undefined) => (value ?? "").replace(/ /g, " ");

describe("the household panel on Hoje (ADR-198)", () => {
  it("says the month's spending, the late chores, the shopping and the next trip", () => {
    render(<HouseholdHomePanel locale="pt-BR" summary={full} />);
    const panel = screen.getByRole("region", { name: "Casa" });
    expect(text(panel.textContent)).toContain("Gasto no mês");
    expect(text(panel.textContent)).toContain("R$ 4.221,59");
    expect(text(panel.textContent)).toContain("37 lançamentos");
    expect(text(panel.textContent)).toContain("Limpar Cooktop (139 dias), Lavar carro (13 dias), Regar plantas (1 dia) +3");
    expect(text(panel.textContent)).toContain("4 itens");
    expect(text(panel.textContent)).toContain("Fortaleza");
    expect(text(panel.textContent)).toContain("em 23 dias · 26/12");
  });

  it("gives notice of a coming date, a tight budget and a plan that ends, and never asks for a payment (ADR-200)", () => {
    render(
      <HouseholdHomePanel
        locale="pt-BR"
        summary={{
          ...quiet,
          datesUpcoming: [{ title: "Aniversário de namoro", date: "2026-12-03", daysUntil: 0 }],
          datesUpcomingCount: 1,
          budgetsTight: [{ category: "Alimentação", budget: 1000, spent: 920, percent: 92 }],
          budgetsTightCount: 1,
          plansEnding: [{ description: "Sofá", installments: 10, installmentAmount: 537.27, total: 5372.7, lastDate: "2026-12-28" }],
          plansEndingCount: 5,
        }}
      />,
    );
    const panel = text(screen.getByRole("region", { name: "Casa" }).textContent);
    expect(panel).toContain("Aniversário de namoro (hoje · 03/12)");
    expect(panel).toContain("Alimentação: 92% (R$ 920,00 de R$ 1.000,00)");
    expect(panel).toContain("5 este mês");
    expect(panel).toContain("Sofá (10x de R$ 537,27, última em 28/12) +4");
    expect(panel.toLowerCase()).not.toMatch(/pagar|vence|lembr/);
  });

  it("draws no row that has nothing to report", () => {
    render(<HouseholdHomePanel locale="pt-BR" summary={quiet} />);
    const panel = screen.getByRole("region", { name: "Casa" });
    expect(within(panel).getAllByRole("term").map((term) => term.textContent)).toEqual(["Gasto no mês"]);
    expect(text(panel.textContent)).toContain("R$ 0,00");
  });

  it("leads to Casa with a full navigation, never a locale-prefixed route", () => {
    render(<HouseholdHomePanel locale="pt-BR" summary={quiet} />);
    expect(screen.getByRole("link", { name: "Abrir a Casa" }).getAttribute("href")).toBe("/casa/");
  });

  it("is in English when the locale is English, and still in reais", () => {
    render(<HouseholdHomePanel locale="en" summary={full} />);
    const panel = screen.getByRole("region", { name: "Household" });
    expect(text(panel.textContent)).toContain("Spent this month");
    expect(text(panel.textContent)).toContain("R$4,221.59");
    expect(text(panel.textContent)).toContain("in 23 days · 12/26");
  });

  it("names today and tomorrow instead of counting them", () => {
    render(<HouseholdHomePanel locale="pt-BR" summary={{ ...quiet, nextTrip: { name: "Orlando", startDate: "2026-12-04", daysUntil: 1 } }} />);
    expect(text(screen.getByRole("region", { name: "Casa" }).textContent)).toContain("amanhã · 04/12");
  });

  it("formats a calendar date without letting a zone move it", () => {
    expect(formatHouseholdDay("2026-01-01", "pt-BR")).toBe("01/01");
    expect(text(formatHouseholdMoney(488.2, "pt-BR"))).toBe("R$ 488,20");
  });
});
