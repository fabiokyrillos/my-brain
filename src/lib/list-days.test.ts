// The list of "Lançamentos" by day: its groups, its names and what each says. Run: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import type { Filters } from "./finance.ts";
import { byDay, daySays, dayWords, spanOf } from "./list-days.ts";

const on = (occurred_on: string, id: string) => ({ occurred_on, id });
const NONE: Filters = { from: null, to: null, kind: null, category: null, method: null, query: null };

test("one group for each day, in the order of the list", () => {
  const rows = [on("2031-05-17", "a"), on("2031-05-17", "b"), on("2031-05-15", "c")];
  assert.deepEqual(byDay(rows).map((d) => [d.day, d.rows.map((r) => r.id)]), [["2031-05-17", ["a", "b"]], ["2031-05-15", ["c"]]]);
  assert.deepEqual(byDay([...rows].reverse()).map((d) => d.day), ["2031-05-15", "2031-05-17"]);
  assert.deepEqual(byDay([]), []);
});

test("what is asked of finance_days: the same filters, from the oldest to the newest day of the rows", () => {
  const f = { ...NONE, from: "2031-05-01", to: "2031-05-31", kind: "expense" as const, query: "feira", includeFuture: true };
  const rows = [on("2031-05-09", "a"), on("2031-05-20", "b"), on("2031-05-02", "c")];
  assert.deepEqual(spanOf(f, rows), { ...f, from: "2031-05-02", to: "2031-05-20" });
  assert.deepEqual(spanOf(f, rows.slice(0, 1)), { ...f, from: "2031-05-09", to: "2031-05-09" });
  assert.equal(spanOf(f, []), null);
});

test("the name of a day: today, yesterday, the day of the week, and the year when it is another one", () => {
  const today = "2031-05-17";
  assert.equal(dayWords(today, today), "Hoje, 17 de maio");
  assert.equal(dayWords("2031-05-16", today), "Ontem, 16 de maio");
  assert.deepEqual(["11", "12", "13", "14", "15"].map((d) => dayWords(`2031-05-${d}`, today)), ["Domingo, 11 de maio", "Segunda, 12 de maio", "Terça, 13 de maio", "Quarta, 14 de maio", "Quinta, 15 de maio"]);
  assert.equal(dayWords("2031-05-09", today), "Sexta, 9 de maio");
  assert.equal(dayWords("2031-05-10", today), "Sábado, 10 de maio");
  assert.equal(dayWords("2030-12-31", today), "Terça, 31 de dezembro de 2030");
  assert.equal(dayWords("2031-12-31", "2032-01-01"), "Ontem, 31 de dezembro de 2031");
  // What is to come has no name of its own.
  assert.equal(dayWords("2031-05-18", today), "Domingo, 18 de maio");
});

test("what a day says: each kind that has something", () => {
  const says = (spent: number, received: number) => Object.values(daySays({ spent, received })).map((v) => v?.replaceAll("\u00a0", " ") ?? null);
  assert.deepEqual(says(340.02, 4200), ["R$ 340,02", "+R$ 4.200,00"]);
  assert.deepEqual(says(12.5, 0), ["R$ 12,50", null]);
  assert.deepEqual(says(0, 80), [null, "+R$ 80,00"]);
  assert.deepEqual(says(0, 0), ["R$ 0,00", null]);
  // More was given back than spent.
  assert.deepEqual(says(-15, 0), ["-R$ 15,00", null]);
});
