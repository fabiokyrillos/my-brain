// The addresses of "Viagens", and the order and the words of "Custos", on invented trips. Run: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { type CostOrder, costMade, costMark, costRows, costWhen, costsHref, linkedWords, looseWords, partOfTrips, tripPage, withoutCostWords } from "./trip-views.ts";

const as = (...all: ("ongoing" | "upcoming" | "past" | "undated")[]) => all.map((status) => ({ status }));

test("the addresses are those of before, and that of Custos has its order only when it is not the first", () => {
  assert.equal(partOfTrips("mapa"), "/nos?ver=viagens&visao=mapa");
  assert.equal(partOfTrips("feitas"), "/nos?ver=viagens&visao=feitas");
  assert.equal(costsHref("cara"), "/nos?ver=viagens&visao=custos");
  assert.equal(costsHref("recente"), "/nos?ver=viagens&visao=custos&ordem=recente");
  assert.equal(tripPage("a"), "/nos?ver=viagens&viagem=a");
  assert.equal(tripPage("a", "geral"), "/nos?ver=viagens&viagem=a");
  assert.equal(tripPage("a", "custos", { subcategory: "(nenhuma)" }), "/nos?ver=viagens&viagem=a&aba=custos&subcategoria=(nenhuma)");
  assert.equal(tripPage("a", "custos", { city: "toda" }), "/nos?ver=viagens&viagem=a&aba=custos&cidade=toda");
});

test("how many trips have purchases", () => {
  assert.deepEqual([0, 1, 3].map(linkedWords), ["nenhuma tem compras ligadas ainda", "1 tem compras ligadas", "3 têm compras ligadas"]);
});

const trip = (trip_id: string, starts_on: string | null, title = trip_id) => ({ trip_id, title, starts_on });
const cost = (trip_id: string, total: number, paid = total, purchases = 1) => ({ trip_id, total, paid, purchases, by_hand: 0 });

test("the two orders, with only the trips that have purchases", () => {
  const trips = [trip("a", "2031-05-01"), trip("b", null), trip("c", "2033-01-10"), trip("d", "2032-02-02"), trip("none", "2034-01-01"), trip("e", null)];
  const spent = new Map([cost("a", 70.1), cost("b", 900), cost("c", 70.09), cost("d", 1200.5), cost("e", 950)].map((s) => [s.trip_id, s]));
  const ids = (order: CostOrder) => costRows(trips, spent, order).map((r) => r.trip.trip_id).join("");
  assert.equal(ids("cara"), "debac");
  assert.equal(ids("recente"), "cdaeb");
  assert.equal(costRows(trips, spent, "cara")[0].cost.total, 1200.5);
});

test("with the same cost the later one comes first, and with the same day the dearer, then by name", () => {
  const trips = [trip("a", "2031-05-01"), trip("b", "2032-05-01"), trip("d", "2032-05-01", "Água"), trip("c", "2032-05-01", "Zebra")];
  const spent = new Map([cost("a", 10), cost("b", 10), cost("c", 20), cost("d", 20)].map((s) => [s.trip_id, s]));
  assert.equal(costRows(trips, spent, "cara").map((r) => r.trip.trip_id).join(""), "dcba");
  assert.equal(costRows(trips, spent, "recente").map((r) => r.trip.trip_id).join(""), "dcba");
});

test("the mark beside a trip that is not over", () => {
  assert.deepEqual(as("ongoing", "upcoming", "past", "undated").map(costMark), ["agora", "por vir", null, null]);
});

test("the month it starts and how many days, or no date", () => {
  assert.equal(costWhen({ starts_on: "2031-03-28", days: 9 }), "março de 2031 · 9 dias");
  assert.equal(costWhen({ starts_on: "2031-12-31", days: 1 }), "dezembro de 2031 · 1 dia");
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
