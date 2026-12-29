// "Cidades" and the order of the round of the photos, on invented cities. Run: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { beginsHere, cityHas, cityLine, cityState, partsOfCities, readyWords, regionOf, roundOrder } from "./cities.ts";

const city = (name: string, over: object = {}) => ({ city_id: name, name, country: "Brasil", flag: "🇧🇷", state_code: null as string | null, tips: 0, tips_want: 0, tips_done: 0, last_visit_on: null as string | null, next_visit_on: null as string | null, ...over });
const today = "2031-05-10";

test("the city of the next trip stands apart, then those with something, then the others by name", () => {
  const all = [city("Zeta"), city("Beta", { tips: 3, tips_done: 3 }), city("Alfa", { tips: 9, tips_want: 9 }), city("Delta", { next_visit_on: "2031-08-01" }), city("Água"), city("Lá", { tips: 1, tips_want: 1 })];
  const { first, some, others } = partsOfCities(all, "Lá");
  assert.equal(first?.name, "Lá");
  assert.deepEqual(some.map((c) => c.name), ["Alfa", "Beta", "Delta"]);
  assert.deepEqual(others.map((c) => c.name), ["Água", "Zeta"]);
  assert.equal(partsOfCities(all, null).first, null);
  assert.equal(partsOfCities(all, null).some.length + partsOfCities(all, null).others.length, all.length);
});

test("what is said of a city", () => {
  assert.equal(cityState(city("a", { tips: 9, tips_want: 9 }), today), "9 dicas a fazer");
  assert.equal(cityState(city("a", { tips: 5, tips_want: 1, tips_done: 4, next_visit_on: "2031-08-01" }), today), "em agosto · 1 dica a fazer");
  assert.equal(cityState(city("a", { tips: 3, tips_done: 3 }), today), "3 dicas feitas");
  assert.equal(cityState(city("a", { last_visit_on: "2029-01-01" }), today), null);
  assert.equal(cityLine(city("a", { last_visit_on: "2029-01-01", state_code: "PE" }), today), "Pernambuco · visitada em 2029");
  assert.equal(cityLine(city("a", { country: "Chile", flag: "🇨🇱" }), today), "🇨🇱 Chile");
  assert.equal(regionOf(city("a", { country: "Chile", flag: null })), "Chile");
  assert.ok(cityHas(city("São Bento", { state_code: "PE" }), "pernam sao"));
  assert.ok(!cityHas(city("São Bento", { state_code: "PE" }), "bahia"));
});

test("the round goes by the next trip, where trips begin, tips, and the name", () => {
  const all = [city("Zeta"), city("Alfa"), city("Tips", { tips: 2 }), city("One"), city("Three"), city("Second"), city("First")];
  const begins = new Map([["One", 1], ["Three", 3], ["First", 9]]);
  assert.deepEqual(roundOrder(all, ["First", "Second", "Gone"], begins).map((c) => c.name), ["First", "Second", "Three", "One", "Tips", "Alfa", "Zeta"]);
  assert.deepEqual([0, 1, 3].map(beginsHere), [null, "1 viagem começa aqui", "3 viagens começam aqui"]);
  assert.deepEqual([0, 1, 12].map(readyWords), ["Nenhuma foto escolhida desta vez.", "Pronta: 1 cidade com foto.", "Prontas: 12 cidades com foto."]);
});
