import assert from "node:assert/strict";
import { test } from "node:test";
import { type Limit, filled, limitChanges, limitWords, readLimit } from "./limits.ts";

const one = (more: Partial<Limit> = {}): Limit => ({ category_id: "c1", category: "Feira", monthly_limit: 700, spent: 210.5, items: 3, to_come: 0, left_amount: 489.5, over: false, ...more });
const plain = (s: string) => s.replaceAll("\u00a0", " ");
const under = (l: Limit, state: "past" | "current" | "ahead") => plain(limitWords(l, state).under);

test("the current month: what is left, what is still to come of it, and by how much it is passed", () => {
  assert.deepEqual(limitWords(one(), "current"), { before: "", amount: "R$ 210,50", whole: "de R$ 700,00", under: "Faltam R$\u00a0489,50" });
  assert.equal(under(one({ to_come: 80, left_amount: 409.5 }), "current"), "Faltam R$ 409,50, contando R$ 80,00 que ainda vencem este mês");
  assert.equal(under(one({ spent: 700, left_amount: 0 }), "current"), "Faltam R$ 0,00");
  assert.equal(under(one({ spent: 731.25, left_amount: -31.25, over: true }), "current"), "Passou R$ 31,25");
  assert.equal(under(one({ to_come: 600, left_amount: -110.5, over: true }), "current"), "Passou R$ 110,50, contando R$ 600,00 que ainda vencem este mês");
  assert.equal(under(one({ spent: 0, items: 0, left_amount: 700 }), "current"), "Faltam R$ 700,00");
});

test("a month that has ended", () => {
  const words = limitWords(one(), "past");
  assert.deepEqual([words.before, words.amount, words.whole], ["Ficou em", "R$ 210,50", "de R$ 700,00"]);
  assert.equal(under(one(), "past"), "Sobraram R$ 489,50");
  assert.equal(under(one({ spent: 731.25, left_amount: -31.25, over: true }), "past"), "Passou R$ 31,25");
});

test("a month that has not begun: what is launched for it is the amount, and is not said twice", () => {
  const ahead = one({ spent: 0, items: 0, to_come: 95, left_amount: 605 });
  const words = limitWords(ahead, "ahead");
  assert.deepEqual([words.before, words.amount, words.whole], ["Já lançado:", "R$ 95,00", "de R$ 700,00"]);
  assert.equal(under(ahead, "ahead"), "Faltam R$ 605,00");
  assert.equal(under(one({ spent: 0, to_come: 705, left_amount: -5, over: true }), "ahead"), "Passou R$ 5,00");
});

test("the bar: never shorter than nothing nor longer than all of it", () => {
  assert.equal(filled(one({ left_amount: 525 })), 0.25);
  assert.equal(filled(one({ left_amount: 0 })), 1);
  assert.equal(filled(one({ left_amount: -4000 })), 1);
  assert.equal(filled(one({ left_amount: 700 })), 0);
  assert.equal(filled(one({ left_amount: 760 })), 0); // a refund of a purchase of another month
});

test("a limit as it is typed", () => {
  for (const [text, amount] of [["80", 80], [" R$ 1.234,5 ", 1234.5], ["1234.56", 1234.56], ["987.654.321,09", 987654321.09]] as const) assert.equal(readLimit(text), amount);
  for (const text of ["", "0", "0,00", "-5", "abc", "12x", "1,234", "1.500", "99999999999"]) assert.equal(readLimit(text), null, text);
});

test("what Salvar writes: only what says another amount than before", () => {
  const field = (id: string, was: string, now: string) => ({ id, was, now });
  assert.deepEqual(limitChanges([field("a", "", ""), field("b", "50,00", "50"), field("c", "1500,00", "1.500,00"), field("d", "", "  ")]), { set: [], remove: [] });
  assert.deepEqual(limitChanges([field("a", "", "70"), field("b", "50,00", "50,01"), field("c", "1500,00", ""), field("d", "9,00", "9,00")]), {
    set: [{ category_id: "a", monthly_limit: 70 }, { category_id: "b", monthly_limit: 50.01 }],
    remove: ["c"],
  });
  for (const wrong of ["0", "-1", "dez"]) assert.equal(limitChanges([field("a", "", "70"), field("b", "50,00", wrong)]), null, "one refused, and nothing is written");
  assert.deepEqual(limitChanges([]), { set: [], remove: [] });
});
