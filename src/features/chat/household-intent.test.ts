/** Household answers (ADR-195) — the two free gates in front of the planner. */

import { describe, expect, it } from "vitest";

import { concernsHousehold, mayConcernHousehold } from "./household-intent";

const chores = ["Limpar Cooktop", "Trocar Lençol de Cama", "Lavar banheiro social"];

describe("mayConcernHousehold", () => {
  it.each([
    "quanto foi o Apple Watch no ano passado?",
    "Quanto gastei com alimentação em março?",
    "quantas parcelas do iPhone faltam pagar?",
    "qual foi meu salário em julho",
    "how much did I spend on travel this year?",
    "quem limpou o cooktop pela última vez?",
    "quando foi a última vez que trocamos o lençol?",
    // ADR-201: the rest of the household.
    "o que falta comprar?",
    "o que tem na lista de compras?",
    "quando é a próxima viagem?",
    "quais aniversários estão chegando?",
    "quais são nossos custos fixos?",
    "quais assinaturas a gente tem?",
    "o que tem pra jantar essa semana?",
    "o que tem pra resolver em casa?",
  ])("passes %s", (question) => {
    expect(mayConcernHousehold(question)).toBe(true);
  });

  it.each([
    "o que eu fiz semana passada?",
    "quais exames estão pendentes?",
    "me lembra do que combinei com a Marina",
    "what did I decide about the trip?",
  ])("stops %s before anything is fetched", (question) => {
    expect(mayConcernHousehold(question)).toBe(false);
  });
});

describe("concernsHousehold", () => {
  it("passes a money question whatever the chores are", () => {
    expect(concernsHousehold("quanto paguei de fatura em outubro?", [])).toBe(true);
  });

  it("passes a question that names a word of one of the owner's chores", () => {
    expect(concernsHousehold("quem cuidou do cooktop?", chores)).toBe(true);
    expect(concernsHousehold("quando foi o lencol?", chores)).toBe(true);
  });

  it("stops a `quem` question that names no chore", () => {
    expect(concernsHousehold("quem é a Marina?", chores)).toBe(false);
    expect(concernsHousehold("quando foi a última vez que falei com o Paulo?", chores)).toBe(false);
  });

  it("does not treat the verb every chore shares as naming one", () => {
    expect(concernsHousehold("quem trocou a toalha?", [])).toBe(true); // a chore verb passes by itself
    expect(concernsHousehold("quem quer atualizar o currículo?", ["Atualizar os cartões"])).toBe(false);
  });
});
