// Which place "Faz tempo que não vamos" shows, the lists of "Lugares", and what "Onde vocês foram?" finds, on invented places. Run: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { findPlaces, longAway, offeredPlaces, orderPlaces, partsOfPlaces } from "./places.ts";

const today = "2031-06-30";
const place = (name: string, last_visited_on: string | null, average_rating: number | null) => ({ name, last_visited_on, average_rating });

test("the highest average among those away for more than ninety days", () => {
  const places = [place("A", "2031-01-10", 4.2), place("B", "2031-02-10", 4.7), place("C", "2031-06-20", 5)];
  assert.equal(longAway(places, today)?.name, "B");
});

test("on a tie, the oldest visit", () => {
  assert.equal(longAway([place("A", "2031-02-10", 4.5), place("B", "2030-12-01", 4.5)], today)?.name, "B");
});

test("ninety days is not yet long, ninety-one is", () => {
  assert.equal(longAway([place("A", "2031-04-01", 4)], today), null);
  assert.equal(longAway([place("A", "2031-03-31", 4)], today)?.name, "A");
});

test("none without a visit or without a rating, and the list stays as it was", () => {
  const places = [place("A", null, null), place("B", "2030-01-01", null)];
  assert.equal(longAway(places, today), null);
  assert.equal(longAway([], today), null);
  assert.deepEqual(places.map((p) => p.name), ["A", "B"]);
});

const known = (name: string, wants_to_go: boolean, visits: number, last_visited_on: string | null, average_rating: number | null, neighborhood: string | null = null) => ({ place_id: name, name, neighborhood, wants_to_go, visits, last_visited_on, average_rating });
const lista = [
  known("Bistrô Alecrim", false, 3, "2031-05-02", 4, "Batel"),
  known("Café Varanda", true, 6, "2031-06-01", 4.6, "São Francisco"),
  known("Âmbar", false, 1, "2031-06-01", null, "Centro"),
  known("Izakaya Lanterna", true, 0, null, null, "Batel"),
  known("Sem Nada", false, 0, null, null),
];
const names = (places: { name: string }[]) => places.map((p) => p.name);

test("a place that is both is in both lists, and one that is neither is in the second", () => {
  const { wanted, been } = partsOfPlaces(lista);
  assert.deepEqual(names(wanted), ["Café Varanda", "Izakaya Lanterna"]);
  assert.deepEqual(names(been), ["Bistrô Alecrim", "Café Varanda", "Âmbar", "Sem Nada"]);
});

test("each order, with what is not known at the end", () => {
  const { been } = partsOfPlaces(lista);
  assert.deepEqual(names(orderPlaces(been, "recentes")), ["Âmbar", "Café Varanda", "Bistrô Alecrim", "Sem Nada"]);
  assert.deepEqual(names(orderPlaces(been, "avaliados")), ["Café Varanda", "Bistrô Alecrim", "Âmbar", "Sem Nada"]);
  assert.deepEqual(names(orderPlaces(been, "nome")), ["Âmbar", "Bistrô Alecrim", "Café Varanda", "Sem Nada"]);
  assert.equal(been[0].name, "Bistrô Alecrim");
});

test("the search by name or neighbourhood, those wanted first, and the name to create", () => {
  const { all, last } = offeredPlaces(lista);
  assert.deepEqual(names(last), ["Âmbar", "Café Varanda", "Bistrô Alecrim"]);
  assert.deepEqual(names(findPlaces(all, "batel").found), ["Izakaya Lanterna", "Bistrô Alecrim"]);
  assert.deepEqual(names(findPlaces(all, "CAFE").found), ["Café Varanda"]);
  assert.equal(findPlaces(all, "cafe varanda").fresh, null);
  assert.equal(findPlaces(all, "  Bar   Novo ").fresh, "Bar Novo");
  assert.deepEqual(findPlaces(all, "  "), { found: [], fresh: null });
});
