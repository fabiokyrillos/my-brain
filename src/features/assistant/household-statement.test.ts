import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));

import { isHouseholdStatement, looksLikeExpenseStatement, looksLikeShoppingOrder, saysSomethingWasDone } from "./household-statement";

const chores = async () => ["Limpar Cooktop", "Trocar toalha de banho", "Atualizar os cartões"];

/**
 * ADR-199, after its first real use: "Limpei o cooktop" was read as a task
 * command and the owner was asked which task. A household statement is now
 * recognised before the command parse.
 */
describe("a household statement is recognised before the command parse (ADR-199)", () => {
  it("reads an expense from a spending verb and a figure, with no lookup", async () => {
    const load = vi.fn(chores);
    for (const text of ["gastei 50 no mercado", "Paguei 32,90 de uber ontem", "compramos 2 pizzas por 90", "lança 20 de padaria", "Anota 15,50 de estacionamento"]) {
      expect(looksLikeExpenseStatement(text), text).toBe(true);
      expect(await isHouseholdStatement(text, load), text).toBe(true);
    }
    expect(load).not.toHaveBeenCalled();
  });

  it("reads an order for the shopping list only when that list is named (ADR-202)", async () => {
    const titles = vi.fn(async () => [] as string[]);
    for (const text of ["adiciona leite na lista de compras", "Coloca detergente na lista do mercado", "põe 2 kg de arroz na lista de compras"]) {
      expect(looksLikeShoppingOrder(text), text).toBe(true);
      expect(await isHouseholdStatement(text, titles), text).toBe(true);
    }
    for (const text of ["adiciona ligar para o banco na lista", "o que tem na lista de compras?", "lista de compras"]) {
      expect(looksLikeShoppingOrder(text), text).toBe(false);
    }
    expect(titles).not.toHaveBeenCalled();
  });

  it("is not an expense without a figure or without the verb", () => {
    for (const text of ["gastei muito no mercado", "tenho 3 reuniões amanhã", "crie uma tarefa para pagar 120 da luz"]) {
      expect(looksLikeExpenseStatement(text), text).toBe(false);
    }
  });

  it("reads a chore done from a past tense and a word of its title", async () => {
    for (const text of ["Limpei o cooktop hoje.", "limpei o cooktop", "Camila trocou a toalha ontem", "atualizamos os cartões", "o cooktop foi limpo e ficou feito"]) {
      expect(await isHouseholdStatement(text, chores), text).toBe(true);
    }
  });

  it("leaves a plan, an order to create and an unrelated statement to the command path", async () => {
    for (const text of [
      "Preciso limpar o cooktop amanhã",
      "vou limpar o cooktop",
      "crie uma tarefa para trocar a toalha",
      "terminei o relatório da Ana",
      "estou sem toalha",
    ]) {
      expect(await isHouseholdStatement(text, chores), text).toBe(false);
    }
  });

  it("asks for the chore titles only when the sentence says something was done", async () => {
    const load = vi.fn(chores);
    await isHouseholdStatement("Mude a prioridade da tarefa do relatório", load);
    expect(load).not.toHaveBeenCalled();
    await isHouseholdStatement("terminei o relatório", load);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it("is no household statement when there are no chores to name", async () => {
    expect(await isHouseholdStatement("limpei o cooktop", async () => [])).toBe(false);
  });

  it("tells a past tense from words that only end like one", () => {
    expect(saysSomethingWasDone("limpei")).toBe(true);
    expect(saysSomethingWasDone("trocou")).toBe(true);
    for (const text of ["vou trocar", "estou aqui", "meu chapéu", "preciso comprar"]) expect(saysSomethingWasDone(text), text).toBe(false);
  });
});
