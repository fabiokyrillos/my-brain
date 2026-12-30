// Of which city a purchase of a trip is, in words, on invented trips. Run: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { formatMoney } from "./finance.ts";
import { BY_DAY, OPEN, type PartSpend, type PurchasePart, WHOLE, byDay, citiesOf, inParts, isByCity, ofPart, offeredFor, openWords, partAsked, partOf, partRows, restWords, saidWords, wholeWords } from "./trip-parts.ts";

const stop = (city_id: string, name: string, starts_on: string, ends_on: string) => ({ city_id, starts_on, ends_on, cities: { name } });
const cities = citiesOf([stop("a", "Vila Aurora", "2031-10-31", "2031-11-02"), stop("b", "Serra Clara", "2031-11-02", "2031-11-04"), stop("a", "Vila Aurora", "2031-11-04", "2031-11-05")]);
const spend = (part: PartSpend["part"], city_id: string | null, total: number, purchases: number, by_hand = 0): PartSpend => ({ part, city_id, total, purchases, by_hand });
const part = (transaction_id: string, kind: PurchasePart["part"], city_id: string | null, chosen = false, of: string[] = []): PurchasePart => ({ transaction_id, part: kind, city_id, chosen, cities: of });

test("a trip is told by city when it has two different ones", () => {
  assert.deepEqual([[], ["Vila Aurora"], ["Vila Aurora", "Serra Clara"]].map((names) => isByCity({ cities: names })), [false, false, true]);
});

test("each city once, in the order of its first stop, with the days of all of them", () => {
  assert.deepEqual(cities, [
    { id: "a", name: "Vila Aurora", days: "31 out a 2 nov e 4 a 5 nov" },
    { id: "b", name: "Serra Clara", days: "2 a 4 nov" },
  ]);
});

test("the rows: the cities with a purchase in the order of the itinerary, then the whole trip, and apart what is open", () => {
  const { rows, open } = partRows([spend("city", "b", 900, 5), spend("city", "a", 100, 1), spend("open", null, 60, 3), spend("whole", null, 844.4, 1)], cities);
  assert.deepEqual(rows.map((r) => [r.id, r.name, r.under]), [
    ["a", "Vila Aurora", "31 out a 2 nov e 4 a 5 nov · 1 compra"],
    ["b", "Serra Clara", "2 a 4 nov · 5 compras"],
    [WHOLE, "Viagem toda", "1 compra fora dos dias da viagem"],
  ]);
  assert.equal(open?.total, 60);
  const none = partRows([spend("city", "b", 900, 5)], cities);
  assert.deepEqual([none.rows.map((r) => r.id), none.open], [["b"], null]);
});

test("why the whole trip has them is said only when nobody chose it", () => {
  assert.equal(wholeWords({ purchases: 3, by_hand: 0 }), "3 compras fora dos dias da viagem");
  assert.equal(wholeWords({ purchases: 3, by_hand: 1 }), "3 compras");
});

test("an address asks for a city of the trip that has a purchase, or for the whole trip; anything else shows all", () => {
  const { rows } = partRows([spend("city", "a", 100, 1), spend("whole", null, 50, 2), spend("open", null, 60, 3)], cities);
  assert.deepEqual(["a", WHOLE].map((asked) => partAsked(asked, rows)?.id), ["a", WHOLE]);
  for (const asked of ["", "b", "gone", OPEN, "Vila Aurora"]) assert.equal(partAsked(asked, rows), null);
});

test("a row keeps its purchases, in their order", () => {
  const all = ["1", "2", "3", "4"].map((transaction_id) => ({ transaction_id }));
  const parts = new Map([part("1", "city", "a"), part("2", "whole", null, true), part("3", "open", null, false, ["a", "b"]), part("4", "city", "a", true)].map((p) => [p.transaction_id, p]));
  assert.deepEqual(ofPart(all, "a", parts).map((p) => p.transaction_id), ["1", "4"]);
  assert.deepEqual(ofPart(all, WHOLE, parts).map((p) => p.transaction_id), ["2"]);
  assert.deepEqual([...parts.values()].map((p) => partOf(p, cities).label), ["Vila Aurora", "Viagem toda", "Para definir", "Vila Aurora"]);
});

test("what is open, in words", () => {
  const on = (day: string, ...of: string[]) => ({ on: day, cities: of });
  assert.equal(openWords([on("2031-11-02", "a", "b"), on("2031-11-02", "a", "b")], 2), "2 compras de 2 nov, dia nas duas cidades");
  assert.equal(openWords([on("2031-11-02", "a", "b")], 4), "1 compra de 2 nov, dia em duas cidades");
  assert.equal(openWords([on("2031-11-02", "a", "b", "c")], 4), "1 compra de 2 nov, dia em mais de uma cidade");
  assert.equal(openWords([on("2031-11-04", "a", "b"), on("2031-11-02", "a", "b"), on("2031-11-02", "a", "b")], 2), "3 compras de dias em duas cidades");
  assert.equal(openWords([on("2031-11-04", "a", "b", "c"), on("2031-11-02", "a", "b")], 3), "2 compras de dias em mais de uma cidade");
});

test("under the stops: what is in no city", () => {
  const plain = (all: PartSpend[]) => restWords(all, formatMoney);
  assert.equal(plain([spend("open", null, 364.1, 3), spend("whole", null, 844.4, 1), spend("city", "a", 10, 1)]), "Mais R$ 364,10 para definir e R$ 844,40 da viagem toda.");
  assert.equal(plain([spend("whole", null, 844.4, 1)]), "Mais R$ 844,40 da viagem toda.");
  assert.equal(plain([spend("open", null, 364.1, 3)]), "Mais R$ 364,10 para definir.");
  assert.equal(plain([spend("city", "a", 10, 1)]), null);
});

test("by day, and the cities offered: those of the day only when all the chosen share them", () => {
  const open = [
    { id: "1", on: "2031-11-04", cities: ["b", "a"] },
    { id: "2", on: "2031-11-02", cities: ["a", "b"] },
    { id: "3", on: "2031-11-02", cities: ["a", "b"] },
    { id: "4", on: "2031-11-01", cities: ["b", "c"] },
  ];
  assert.deepEqual(byDay(open).map((d) => [d.on, d.purchases.length]), [["2031-11-04", 1], ["2031-11-02", 2], ["2031-11-01", 1]]);
  const all = [...cities, { id: "c", name: "Porto Manso", days: "1 nov" }];
  const names = (some: typeof open) => offeredFor(some, all).map((c) => c.id);
  assert.deepEqual(names(open.slice(0, 3)), ["a", "b"]);
  assert.deepEqual(names([open[3]]), ["b", "c"]);
  assert.deepEqual(names(open), ["a", "b", "c"]);
  assert.deepEqual(names([]), ["a", "b", "c"]);
});

test("what the page says after it", () => {
  assert.equal(saidWords(2, "b", cities), "2 compras em Serra Clara");
  assert.equal(saidWords(1, WHOLE, cities), "1 compra da viagem toda");
  assert.equal(saidWords(1, BY_DAY, cities), "De volta ao dia da compra");
  assert.equal(saidWords(2, "a", cities, 1), "2 compras em Vila Aurora. 1 não está mais na viagem");
});

test("at most 200 in one call, and one call for each thing said", () => {
  const list = Array.from({ length: 401 }, (_, i) => ({ id: String(i), to: "a" }));
  assert.deepEqual(inParts([...list, { id: "x", to: BY_DAY }]).map((p) => [p.to, p.ids.length]), [["a", 200], ["a", 200], ["a", 1], [BY_DAY, 1]]);
  assert.equal(new Set(inParts(list).flatMap((p) => p.ids)).size, 401);
  assert.deepEqual(inParts([]), []);
});
