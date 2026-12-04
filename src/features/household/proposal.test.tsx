import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { HouseholdProposalCard } from "./proposal-card";
import {
  householdProposalSchema,
  proposalAnswer,
  proposalFromPlan,
  proposalOutcomes,
  writeRequestFor,
  type HouseholdProposal,
} from "./proposal";

afterEach(cleanup);

const id = "11111111-1111-4111-8111-111111111111";
const expense: HouseholdProposal = { id, kind: "expense", description: "Mercado", amount: 50, date: "2026-12-03", category: "Alimentação" };
const chore: HouseholdProposal = { id, kind: "chore_done", title: "Limpar Cooktop", date: "2026-12-02", by: null };
const text = (value: string | null | undefined) => (value ?? "").replace(/ /g, " ");

describe("a household proposal (ADR-199)", () => {
  it("is built from a bounded plan and nothing else", () => {
    expect(proposalFromPlan({ domain: "record_expense", description: "Mercado", amount: 50, date: "2026-12-03", category: "Alimentação" }, id)).toEqual(expense);
    expect(proposalFromPlan({ domain: "record_chore", title: "Limpar Cooktop", date: "2026-12-02", by: null }, id)).toEqual(chore);
  });

  it("is a closed shape: an extra field, a bad id, a non-ISO day or a non-positive amount is not a proposal", () => {
    expect(householdProposalSchema.safeParse(expense).success).toBe(true);
    expect(householdProposalSchema.safeParse(chore).success).toBe(true);
    for (const bad of [
      { ...expense, table: "expenses" },
      { ...expense, id: "1" },
      { ...expense, date: "03/12/2026" },
      { ...expense, amount: 0 },
      { ...expense, amount: 1_000_001 },
      { ...expense, description: "" },
      { ...chore, kind: "delete" },
      { ...chore, by: "" },
    ]) {
      expect(householdProposalSchema.safeParse(bad).success, JSON.stringify(bad)).toBe(false);
    }
  });

  it("answers with exactly what would be written, and says nothing was saved", () => {
    expect(text(proposalAnswer(expense, "pt-BR"))).toBe(
      "Entendi uma despesa para lançar na Casa: **Mercado**, **R$ 50,00**, em 03/12/2026, na categoria Alimentação. Nada foi gravado: confirme abaixo.",
    );
    expect(proposalAnswer(chore, "pt-BR")).toBe(
      "Entendi que **Limpar Cooktop** foi feita por você em 02/12/2026. Nada foi gravado: confirme abaixo.",
    );
    expect(proposalAnswer({ ...chore, by: "Camila" }, "en")).toBe(
      "I understood that **Limpar Cooktop** was done by **Camila** on 12/02/2026. Nothing was saved: confirm below.",
    );
  });

  it("sends the database the record and the owner's local today, and an empty `by` for the owner", () => {
    expect(writeRequestFor(expense, "2026-12-03")).toEqual({
      kind: "expense", description: "Mercado", amount: 50, date: "2026-12-03", category: "Alimentação", today: "2026-12-03",
    });
    expect(writeRequestFor(chore, "2026-12-03")).toEqual({ kind: "chore_done", title: "Limpar Cooktop", date: "2026-12-02", by: "", today: "2026-12-03" });
    expect(writeRequestFor({ ...chore, by: "Camila" }, "2026-12-03")).toMatchObject({ by: "Camila" });
  });

  it("reads what became of each id, and treats anything unreadable as still pending", () => {
    const other = "22222222-2222-4222-8222-222222222222";
    const third = "33333333-3333-4333-8333-333333333333";
    const outcomes = proposalOutcomes(
      { [id]: { kind: "chore_done", chore: { next_due_date: "2026-12-09", by: "Fábio" }, at: "x" }, [other]: { kind: "cancelled" } },
      [id, other, third],
    );
    expect(outcomes.get(id)).toEqual({ state: "applied", nextDue: "2026-12-09", by: "Fábio" });
    expect(outcomes.get(other)).toEqual({ state: "cancelled" });
    expect(outcomes.get(third)).toEqual({ state: "pending" });
    expect(proposalOutcomes({ [id]: { kind: "expense", removed: true } }, [id]).get(id)).toEqual({ state: "removed" });
    expect(proposalOutcomes({ [id]: { kind: "expense", removed: false } }, [id]).get(id)).toEqual({ state: "applied", nextDue: null, by: null });
    expect(proposalOutcomes({ [id]: { kind: "expense", undoable: true } }, [id]).get(id)).toEqual({ state: "applied", nextDue: null, by: null, undoable: true });
    expect(proposalOutcomes({ [id]: { kind: "expense", undone: true, removed: true, undoable: true } }, [id]).get(id)).toEqual({ state: "undone" });
    expect(proposalOutcomes({ [id]: { kind: "shopping_item", removed: true } }, [id]).get(id)).toEqual({ state: "removed" });
    expect(proposalOutcomes(null, [id]).get(id)).toEqual({ state: "pending" });
    expect(proposalOutcomes("garbage", [id]).get(id)).toEqual({ state: "pending" });
  });
});

describe("the proposal card (ADR-199)", () => {
  const action = vi.fn(async () => ({ status: "idle" as const }));

  it("shows every field that would be written and asks for a decision while pending", () => {
    render(<HouseholdProposalCard action={action} locale="pt-BR" messageId={id} outcome={{ state: "pending" }} proposal={expense} />);
    const card = screen.getByRole("region", { name: "Lançar despesa na Casa" });
    expect(within(card).getAllByRole("term").map((term) => term.textContent)).toEqual(["Descrição", "Valor", "Data", "Categoria"]);
    expect(within(card).getAllByRole("definition").map((cell) => text(cell.textContent))).toEqual(["Mercado", "R$ 50,00", "03/12/2026", "Alimentação"]);
    expect(within(card).getByRole("button", { name: "Confirmar" })).toBeTruthy();
    expect(within(card).getByRole("button", { name: "Cancelar" })).toBeTruthy();
  });

  it("names the message and never carries the record in the form", () => {
    const { container } = render(<HouseholdProposalCard action={action} locale="pt-BR" messageId={id} outcome={{ state: "pending" }} proposal={expense} />);
    const fields = Array.from(container.querySelectorAll("input")).map((input) => input.getAttribute("name"));
    expect(fields.sort()).toEqual(["locale", "messageId"]);
    expect(container.querySelector('input[name="messageId"]')?.getAttribute("value")).toBe(id);
  });

  it("has no button once it was applied, and says when the chore is due next", () => {
    render(<HouseholdProposalCard action={action} locale="pt-BR" messageId={id} outcome={{ state: "applied", nextDue: "2026-12-09", by: "Fábio" }} proposal={chore} />);
    const card = screen.getByRole("region", { name: "Marcar tarefa como feita" });
    expect(within(card).queryByRole("button")).toBeNull();
    expect(text(card.textContent)).toContain("Gravado na Casa");
    expect(text(card.textContent)).toContain("Feita por" + "Você");
    expect(text(card.textContent)).toContain("Próxima vez" + "09/12/2026");
  });

  it("says a written expense was deleted in Casa afterwards, and offers no button", () => {
    render(<HouseholdProposalCard action={action} locale="pt-BR" messageId={id} outcome={{ state: "removed" }} proposal={expense} />);
    const card = screen.getByRole("region", { name: "Lançar despesa na Casa" });
    expect(within(card).queryByRole("button")).toBeNull();
    expect(text(card.textContent)).toContain("Gravado e depois apagado na Casa.");
    expect(text(card.textContent)).not.toContain("Gravado na Casa");
  });

  it("offers undo on an applied card only when the database says it can (ADR-202)", () => {
    const { container, unmount } = render(
      <HouseholdProposalCard action={action} locale="pt-BR" messageId={id} outcome={{ state: "applied", nextDue: null, by: null, undoable: true }} proposal={expense} />,
    );
    const undo = screen.getByRole("button", { name: "Desfazer" });
    expect(undo.getAttribute("value")).toBe("undo");
    expect(Array.from(container.querySelectorAll("input")).map((input) => input.getAttribute("name")).sort()).toEqual(["locale", "messageId"]);
    unmount();
    render(<HouseholdProposalCard action={action} locale="pt-BR" messageId={id} outcome={{ state: "applied", nextDue: null, by: null }} proposal={expense} />);
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("says a record was undone, and offers nothing more", () => {
    render(<HouseholdProposalCard action={action} locale="pt-BR" messageId={id} outcome={{ state: "undone" }} proposal={expense} />);
    const card = screen.getByRole("region", { name: "Lançar despesa na Casa" });
    expect(within(card).queryByRole("button")).toBeNull();
    expect(text(card.textContent)).toContain("Desfeito. O registro foi removido da Casa.");
  });

  it("draws a shopping item with its quantity", () => {
    render(
      <HouseholdProposalCard action={action} locale="pt-BR" messageId={id} outcome={{ state: "pending" }}
        proposal={{ id, kind: "shopping_item", name: "Leite integral", quantity: "2" }} />,
    );
    const card = screen.getByRole("region", { name: "Adicionar à lista de compras" });
    expect(within(card).getAllByRole("definition").map((cell) => text(cell.textContent))).toEqual(["Leite integral", "2"]);
  });

  it("draws several shopping items, one row each, and an income with the account it would go to (ADR-203)", () => {
    const { unmount } = render(
      <HouseholdProposalCard action={action} locale="pt-BR" messageId={id} outcome={{ state: "pending" }}
        proposal={{ id, kind: "shopping_items", items: [{ name: "Pão", quantity: "6" }, { name: "Café", quantity: null }] }} />,
    );
    expect(within(screen.getByRole("region", { name: "Adicionar à lista de compras" })).getAllByRole("definition").map((cell) => text(cell.textContent))).toEqual(["Pão (6)", "Café"]);
    unmount();
    render(
      <HouseholdProposalCard action={action} locale="pt-BR" messageId={id} outcome={{ state: "pending" }}
        proposal={{ id, kind: "income", description: "Salário", amount: 3000, date: "2026-12-03", category: "Salário", account: "Conta da Casa" }} />,
    );
    const card = screen.getByRole("region", { name: "Lançar recebimento na Casa" });
    expect(within(card).getAllByRole("definition").map((cell) => text(cell.textContent))).toEqual(["Salário", "R$ 3.000,00", "03/12/2026", "Salário", "Conta da Casa"]);
  });

  it("has no button once it was cancelled", () => {
    render(<HouseholdProposalCard action={action} locale="pt-BR" messageId={id} outcome={{ state: "cancelled" }} proposal={expense} />);
    const card = screen.getByRole("region", { name: "Lançar despesa na Casa" });
    expect(within(card).queryByRole("button")).toBeNull();
    expect(text(card.textContent)).toContain("Cancelado. Nada foi gravado.");
  });
});
