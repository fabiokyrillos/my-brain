import assert from "node:assert/strict";
import { test } from "node:test";
import { choices, dayProblem, dayWords, lastDay, putOffSaid } from "./put-off.ts";

const days = (today: string) => choices(today).map((c) => [c.label, c.day]);

test("on a Monday, the next one is a week later", () => {
  assert.deepEqual(days("2026-12-28"), [["Amanhã", "2026-12-29"], ["Daqui a 3 dias", "2026-12-31"], ["Semana que vem", "2027-01-04"]]);
});

test("two that fall on the same day are one", () => {
  // A Sunday: tomorrow is the Monday. A Friday: three days later is.
  assert.deepEqual(days("2026-12-27"), [["Amanhã", "2026-12-28"], ["Daqui a 3 dias", "2026-12-30"]]);
  assert.deepEqual(days("2027-01-01"), [["Amanhã", "2027-01-02"], ["Daqui a 3 dias", "2027-01-04"]]);
});

test("from a 31st the days go on into the next month", () => {
  assert.deepEqual(days("2026-12-31"), [["Amanhã", "2027-01-01"], ["Daqui a 3 dias", "2027-01-03"], ["Semana que vem", "2027-01-04"]]);
});

test("a day from tomorrow on, one year at most", () => {
  const today = "2026-12-28";
  assert.equal(dayProblem("2026-12-29", today), null);
  assert.equal(dayProblem("2027-12-28", today), null);
  assert.equal(dayProblem("2026-12-28", today), "Escolha um dia a partir de amanhã.");
  assert.equal(dayProblem("2026-12-01", today), "Escolha um dia a partir de amanhã.");
  assert.equal(dayProblem("2027-12-29", today), "Escolha um dia dentro de um ano.");
  for (const wrong of ["", "amanhã", "2027-02-31", "2027-13-01", null, undefined, 5]) assert.equal(dayProblem(wrong, today), "Escolha a data.");
  assert.equal(lastDay("2028-02-29"), "2029-02-28");
});

test("the words of a day", () => {
  assert.equal(dayWords("2026-12-29", "2026-12-28", "11:00"), "ter., 29 dez · 11:00");
  assert.equal(dayWords("2027-01-04", "2026-12-28"), "seg., 4 jan");
  assert.equal(dayWords("2027-12-28", "2026-12-28"), "ter., 28 dez 2027");
  assert.equal(putOffSaid("2026-12-29", "2026-12-28"), "Adiado para amanhã.");
  assert.equal(putOffSaid("2026-12-31", "2026-12-28"), "Adiado para qui., 31 dez.");
});
