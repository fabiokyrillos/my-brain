import assert from "node:assert/strict";
import { test } from "node:test";
import { type ReviewRow, beforeWords, blocksOf, nothingWords, readYear, readYearPart, untilWords, wayOf, wordsOf, yearHref, yearsOf } from "./year-review.ts";

const row = (part: ReviewRow["part"], rest: Partial<ReviewRow> = {}): ReviewRow => ({ part, place: 1, label: null, amount: 1234.5, items: 3, day: null, ...rest });
const plain = (s: string) => s.replaceAll("\u00a0", " ");
const TODAY = "2031-05-09";

test("the part and the year of an address", () => {
  assert.equal(readYearPart("numeros"), "numeros");
  for (const asked of ["", "momentos", "outra", "constructor"]) assert.equal(readYearPart(asked), "momentos");
  assert.equal(readYear("2029", TODAY), 2029);
  assert.equal(readYear("2031", TODAY), 2031);
  for (const asked of ["", "abcd", "2032", "9999", "0001", "1899", "20290", "-203", "2029.5"]) assert.equal(readYear(asked, TODAY), 2031);
  assert.equal(yearHref(2029), "/nos?ver=retrospectiva&ano=2029");
  assert.equal(yearHref(2029, "numeros"), "/nos?ver=retrospectiva&ano=2029&parte=numeros");
});

test("the years offered: those with something and the current one, each once, the newest first, none to come", () => {
  assert.deepEqual(yearsOf([], TODAY), [2031]);
  assert.deepEqual(yearsOf([2027, 2030, 2027, 2032, 2030], TODAY), [2031, 2030, 2027]);
});

test("the two figures of a year", () => {
  assert.deepEqual(wordsOf(row("spent")), { name: "Gasto no ano", made: "em 3 lançamentos", amount: "R$ 1.234,50" });
  assert.deepEqual(wordsOf(row("received", { items: 1 })), { name: "Recebido no ano", made: "em 1 lançamento", amount: "+R$ 1.234,50" });
  assert.equal(wordsOf(row("spent", { items: 1234 })).made, "em 1.234 lançamentos");
  assert.equal(wayOf(row("spent")), undefined);
  assert.equal(plain(beforeWords(row("spent_before"), 2030)), "Em 2029, o gasto do ano inteiro foi R$ 1.234,50.");
});

test("the months and the day that stand out, and the transactions each opens", () => {
  const high = row("month_high", { label: "2030-02", day: "2030-02-01" });
  assert.deepEqual(wordsOf(high), { name: "Mês mais caro", made: "fevereiro · 3 lançamentos", amount: "R$ 1.234,50" });
  assert.equal(wayOf(high), "/financas/lancamentos?mes=2030-02&tipo=expense");
  assert.equal(wordsOf(row("month_low", { label: "2030-03", items: 1 })).name, "Mês mais leve");
  assert.equal(wordsOf(row("month_low", { label: "2030-03", items: 1 })).made, "março · 1 lançamento");
  const day = row("day_high", { day: "2030-04-01" });
  assert.deepEqual(wordsOf(day), { name: "Dia mais caro", made: "1 de abril · 3 lançamentos", amount: "R$ 1.234,50" });
  assert.equal(wayOf(day), "/financas/lancamentos?inicio=2030-04-01&fim=2030-04-01&tipo=expense");
});

test("what is left out", () => {
  assert.equal(blocksOf([]), null);
  assert.equal(blocksOf([row("spent", { amount: 0, items: 0 }), row("received", { amount: 0, items: 0 }), row("spent_before")]), null);
  const only = blocksOf([row("spent", { amount: 0, items: 0 }), row("received")]);
  assert.deepEqual(only?.figures.map((r) => r.part), ["received"]);
  assert.equal(only?.before, null);
  assert.deepEqual(only?.months, []);
  const all = blocksOf([row("day_high"), row("month_low"), row("month_high"), row("spent_before"), row("received"), row("spent")]);
  assert.deepEqual(all?.figures.map((r) => r.part), ["spent", "received"]);
  assert.deepEqual(all?.months.map((r) => r.part), ["month_high", "month_low", "day_high"]);
  assert.ok(all?.before);
});

test("the foot and the year with nothing", () => {
  assert.equal(untilWords(2031, TODAY), "Contado até hoje, 9 de maio.");
  assert.equal(untilWords(2030, TODAY), null);
  assert.equal(nothingWords(2029), "Nenhum lançamento em 2029.");
});
