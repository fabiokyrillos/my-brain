// What the two steps of "Editar N lançamentos" say, on invented rows. Run: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { type Chosen, amountsOf, launched, review, summary } from "./bulk.ts";

const plain = (s: string | null) => s?.replace(/\u00a0/g, " ") ?? null;
let n = 0;
const row = (over: Partial<Chosen> = {}): Chosen => ({
  id: `r${++n}`,
  occurred_on: "2031-05-10",
  kind: "expense",
  description: "Padaria",
  amount: 10,
  category: "Pães",
  subcategory: null,
  payment_method: "pix",
  counterparty: null,
  installment_plan_id: null,
  installment_number: null,
  ...over,
});
const many = (count: number, over: Partial<Chosen> = {}) => Array.from({ length: count }, () => row(over));

test("the line of what is chosen: one kind", () => {
  const s = summary([row({ occurred_on: "2031-05-10", amount: 0.1 }), row({ occurred_on: "2031-02-03", amount: 0.2 }), row({ occurred_on: "2031-04-01", amount: 1000 })]);
  assert.equal(s.kinds, "3 despesas");
  assert.equal(s.days, "de 3 de fevereiro a 10 de maio de 2031");
  assert.deepEqual([plain(s.spent), s.received, s.only, s.count], ["R$ 1.000,30", null, "expense", 3]);
});

test("the line of what is chosen: both kinds, one of each, across two years, a refund", () => {
  const s = summary([row({ amount: -5.5 }), row({ kind: "income", amount: 20.25, occurred_on: "2030-12-31" })]);
  assert.equal(s.kinds, "1 despesa e 1 receita");
  assert.equal(s.days, "de 31 de dezembro de 2030 a 10 de maio de 2031");
  assert.deepEqual([plain(s.spent), plain(s.received), s.only], ["-R$ 5,50", "+R$ 20,25", null]);
});

test("a single day is said once", () => {
  assert.equal(summary(many(2)).days, "10 de maio de 2031");
  assert.equal(summary([row({ kind: "income" })]).only, "income");
});

test("amounts are added up in cents", () => {
  assert.equal(plain(amountsOf([...many(3, { amount: 0.1 }), ...many(7, { amount: 1.15 })]).spent), "R$ 8,35");
  assert.deepEqual(amountsOf([]), { spent: null, received: null });
});

test("the values of today, from the most common, add up to all of them", () => {
  const rows = [...many(2, { category: "Feira" }), ...many(5, { category: "Pães" }), row({ category: "Água" }), row({ category: "Lanches" })];
  const { cards, nothing } = review(rows, { category: { id: "x", name: "Feira" } });
  assert.deepEqual(cards, [{ name: "Categoria", now: "Pães (5) · Feira (2) · Água (1) · Lanches (1)", more: null, to: "Feira", already: "2 já estão assim.", note: null }]);
  assert.equal(nothing, false);
});

test("six values, then how many more", () => {
  const values = (k: number) => Array.from({ length: k }, (_, i) => row({ description: `Loja ${i}` }));
  assert.equal(review(values(6), { description: "Loja" }).cards[0].more, null);
  const nine = review(values(9), { description: "Loja 8" }).cards[0];
  assert.equal(nine.now.split(" · ").length, 6);
  assert.equal(nine.more, "e mais 3");
  assert.equal(nine.already, "1 já está assim.");
});

test("a text is the same only when it is written the same", () => {
  assert.equal(review(many(2, { description: "PADARIA" }), { description: "Padaria" }).cards[0].already, null);
});

test("nothing would change, for one thing and for two", () => {
  const rows = many(3);
  assert.equal(review(rows, { description: "Padaria" }).nothing, true);
  assert.equal(review(rows, { description: "Padaria", category: { id: "x", name: "Pães" } }).nothing, true);
  assert.equal(review(rows, { description: "Padaria", category: { id: "x", name: "Feira" } }).nothing, false);
});

test("who paid, given and taken away", () => {
  const rows = [row({ kind: "income", counterparty: "Escola" }), row({ kind: "income", counterparty: " " }), row({ kind: "income" })];
  const away = review(rows, { payer: "" }).cards[0];
  assert.deepEqual([away.name, away.now, away.to, away.already], ["De quem", "Sem pagador (2) · Escola (1)", "Sem pagador", "2 já estão assim."]);
  assert.equal(review(rows, { payer: "Escola" }).cards[0].already, "1 já está assim.");
});

test("the payment method, and the bank that leaves with the card", () => {
  const rows = [...many(2, { payment_method: "credit_card" }), row(), row({ kind: "income", payment_method: null })];
  const c = review(rows, { method: "pix" }).cards[0];
  assert.deepEqual([c.now, c.to, c.note], ["Cartão (2) · PIX (1) · Sem forma de pagamento (1)", "PIX", "2 hoje são no cartão: deixam de ter o banco do cartão."]);
  assert.equal(review(rows, { method: "credit_card" }).cards[0].note, null);
  assert.equal(review(many(1, { kind: "income" }), { method: "" }).cards[0].to, "Sem forma de pagamento");
});

test("instalments change by themselves, with or without a known plan", () => {
  const rows = [row({ installment_plan_id: "p", installment_number: 2 }), row({ installment_number: 3 }), row()];
  assert.equal(review(rows, { description: "X" }).instalments, "2 são parcelas de compras parceladas: mudam só essas parcelas, não a compra inteira.");
  assert.equal(review(rows.slice(1), { description: "X" }).instalments, "1 é parcela de uma compra parcelada: muda só essa parcela, não a compra inteira.");
  assert.equal(review(rows.slice(2), { description: "X" }).instalments, null);
  assert.equal(summary(rows).instalments, 2);
});

test("a number of thousands has its point", () => {
  assert.deepEqual([launched(1), launched(2), launched(1234)], ["1 lançamento", "2 lançamentos", "1.234 lançamentos"]);
});
