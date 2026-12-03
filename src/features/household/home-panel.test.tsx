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
