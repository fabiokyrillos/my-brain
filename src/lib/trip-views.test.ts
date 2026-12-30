// The addresses of "Viagens", and the rows and the words of "Quanto custou cada uma", on invented trips. Run: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { COSTS, costMade, costMark, costRows, costUnder, costWhen, linkedWords, looseWords, partOfTrips, tripPage, withoutCostWords } from "./trip-views.ts";

const as = (...all: ("ongoing" | "upcoming" | "past" | "undated")[]) => all.map((status) => ({ status }));

test("the addresses are those of before", () => {
  assert.equal(partOfTrips("mapa"), "/nos?ver=viagens&visao=mapa");
  assert.equal(partOfTrips("feitas"), "/nos?ver=viagens&visao=feitas");
  assert.equal(COSTS, "/nos?ver=viagens&visao=custos");
  assert.equal(tripPage("a"), "/nos?ver=viagens&viagem=a");
  assert.equal(tripPage("a", "geral"), "/nos?ver=viagens&viagem=a");
  assert.equal(tripPage("a", "custos", { subcategory: "(nenhuma)" }), "/nos?ver=viagens&viagem=a&aba=custos&subcategoria=(nenhuma)");
  assert.equal(tripPage("a", "custos", { city: "toda" }), "/nos?ver=viagens&viagem=a&aba=custos&cidade=toda");
});

test("how many trips have purchases", () => {
  assert.deepEqual([0, 1, 3].map(linkedWords), ["nenhuma tem compras ligadas ainda", "1 tem compras ligadas", "3 têm compras ligadas"]);
});

const trip = (trip_id: string, starts_on: string | null, days: number | null, title = trip_id) => ({ trip_id, title, starts_on, days, status: "past" as const });
const cost = (trip_id: string, total: number, paid = total, purchases = 1) => ({ trip_id, total, paid, purchases, by_hand: 0 });

test("only the trips that have purchases, each with its cost, whole and by day", () => {
  const trips = [trip("a", "2031-05-01", 5), trip("b", null, null), trip("none", "2034-01-01", 3), trip("c", "2033-01-10", 1), trip("d", "2032-02-02", 7)];
  const spent = new Map([cost("a", 3607.24), cost("b", 900), cost("c", 70.09), cost("d", 100)].map((s) => [s.trip_id, s]));
  assert.deepEqual(costRows(trips, spent).map((r) => [r.trip.trip_id, r.cost.total, r.each]), [["a", 3607.24, 721.45], ["b", 900, null], ["c", 70.09, 70.09], ["d", 100, 14.29]]);
});

test("under the bar: when it was, and the total too where the amount is that of a day", () => {
  const [dated, undated] = costRows([trip("a", "2026-10-31", 5), trip("b", null, null)], new Map([cost("a", 3607.24), cost("b", 900)].map((s) => [s.trip_id, s])));
  assert.equal(costUnder(dated, false), "out 2026 · 5 dias");
  assert.equal(costUnder(dated, true), "out 2026 · 5 dias · R$\u00a03.607,24 no total");
  assert.equal(costUnder(undated, true), "sem data · R$\u00a0900,00 no total");
});

test("the mark beside a trip that is not over", () => {
  assert.deepEqual(as("ongoing", "upcoming", "past", "undated").map(costMark), ["agora", "por vir", null, null]);
});

test("the month it starts and how many days, or no date", () => {
  assert.equal(costWhen({ starts_on: "2031-03-28", days: 9 }), "mar 2031 · 9 dias");
  assert.equal(costWhen({ starts_on: "2031-12-31", days: 1 }), "dez 2031 · 1 dia");
  assert.equal(costWhen({ starts_on: null, days: null }), "sem data");
});

test("how many purchases, and what is to come due only when there is any", () => {
  assert.equal(costMade(cost("a", 50)), "1 compra");
  assert.equal(costMade(cost("a", 1500.3, 250.1, 14)), "14 compras · R$\u00a01.250,20 a vencer");
});

test("the two sentences under the block, for one and for several", () => {
  assert.equal(withoutCostWords(1), "1 viagem ainda sem compras ligadas.");
  assert.equal(withoutCostWords(3), "3 viagens ainda sem compras ligadas.");
  assert.equal(looseWords(1), "1 compra da categoria Viagens não é de nenhuma viagem. Entre em uma viagem e use “Adicionar compras”.");
  assert.equal(looseWords(8), "8 compras da categoria Viagens não são de nenhuma viagem. Entre em uma viagem e use “Adicionar compras”.");
});
