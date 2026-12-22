// Which place "Faz tempo que não vamos" shows, on invented places. Run: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { longAway } from "./places.ts";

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
