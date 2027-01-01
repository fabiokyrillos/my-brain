import assert from "node:assert/strict";
import { test } from "node:test";
import { type PriceChange, type Recurring, amountOf, changedCount, changedFirst, describedBy, differenceWords, launchHref, monthOfRow, monthsHref, paidNow, paidWords, priceWords, sameName, whatOf } from "./recurring.ts";

const TODAY = "2031-05-14";
const one = (more: Partial<Recurring> = {}): Recurring => ({
  id: "r1",
  name: "Clube",
  category: "Lazer",
  category_id: "c1",
  due_day: 8,
  amount_kind: "variable",
  payment_method: "pix",
  is_active: true,
  months_counted: 9,
  months_paid: 9,
  average: 71.5,
  last_amount: 80,
  last_on: "2031-04-08",
  this_month: null,
  this_month_items: 0,
  ...more,
});

test("the head: how many are paid, and the amount only when there is one", () => {
  assert.deepEqual(paidNow({ active: 7, monthly_average: 900, paid_this_month: 2, this_month: 1250.4 }, TODAY), { short: "2 de 7 pagas em maio", said: "2 de 7 já pagas em maio", amount: "R$ 1.250,40" });
  assert.deepEqual(paidNow({ active: 7, monthly_average: 900, paid_this_month: 0, this_month: 0 }, TODAY), { short: "0 de 7 pagas em maio", said: "0 de 7 já pagas em maio", amount: null });
  assert.deepEqual(paidNow({ active: 1, monthly_average: 900, paid_this_month: 1, this_month: 10 }, TODAY), { short: "1 de 1 paga em maio", said: "1 de 1 já paga em maio", amount: "R$ 10,00" });
});

test("the second line of a row: the day or the card, and the way to pay when it is not the card", () => {
  assert.equal(whatOf(one()), "Lazer · dia 8 · PIX");
  assert.equal(whatOf(one({ due_day: null, payment_method: "credit_card" })), "Lazer · no cartão");
  assert.equal(whatOf(one({ payment_method: "credit_card" })), "Lazer · dia 8");
  assert.equal(whatOf(one({ due_day: null })), "Lazer · PIX");
});

test("the third line of a row: the current month, and the months missing", () => {
  const line = (more: Partial<Recurring>) => monthOfRow(one(more), TODAY);
  assert.deepEqual(line({ this_month: 80, this_month_items: 1 }), { state: "paid", text: "pago em maio", missed: null });
  assert.deepEqual(line({}), { state: "waiting", text: "ainda não em maio", missed: null });
  assert.deepEqual(line({ months_paid: 7 }), { state: "waiting", text: "ainda não em maio", missed: "faltou em 2 de 9 meses" });
  assert.deepEqual(line({ months_paid: 8, this_month: 80, this_month_items: 2 }), { state: "paid", text: "pago em maio", missed: "faltou em 1 de 9 meses" });
  assert.deepEqual(line({ months_counted: 1, months_paid: 0 }), { state: "waiting", text: "ainda não em maio", missed: "faltou em 1 de 1 mês" });
  assert.deepEqual(line({ months_counted: 0, months_paid: 0, average: null, last_amount: null, last_on: null }), { state: "never", text: "sem lançamentos ainda", missed: null });
});

test("the amount of a row: the last one of a fixed cost, the average of a variable one, or nothing", () => {
  assert.deepEqual(amountOf(one({ amount_kind: "fixed" })), { value: "R$ 80,00", note: "valor fixo" });
  assert.deepEqual(amountOf(one()), { value: "R$ 71,50", note: "em média" });
  assert.equal(amountOf(one({ average: null })), null);
  assert.equal(amountOf(one({ amount_kind: "fixed", average: null, last_amount: null })), null);
});

test("the sentence of the dialog", () => {
  const said = (months_counted: number, months_paid: number) => paidWords({ months_counted, months_paid });
  assert.deepEqual(said(9, 7), { said: "Paga em 7 dos últimos 9 meses.", missed: "Faltou em 2." });
  assert.deepEqual(said(9, 0), { said: "Paga em 0 dos últimos 9 meses.", missed: "Faltou em 9." });
  assert.deepEqual(said(9, 9), { said: "Paga nos 9 meses contados.", missed: null });
  assert.deepEqual(said(1, 1), { said: "Paga no único mês contado.", missed: null });
  assert.deepEqual(said(0, 0), { said: "Ainda sem um mês inteiro para contar.", missed: null });
});

test("the two ways out of the dialog", () => {
  assert.equal(monthsHref(one({ name: " Clube do Livro " }), TODAY), "/financas/lancamentos?inicio=2030-06-01&fim=2031-05-31&tipo=expense&q=Clube+do+Livro&visao=meses");
  assert.equal(launchHref(one()), "/financas/novo?descricao=Clube&categoria=c1&forma=pix");
  assert.equal(launchHref(one({ amount_kind: "fixed", last_amount: 1234.5 })), "/financas/novo?descricao=Clube&categoria=c1&forma=pix&valor=1234%2C50");
  assert.equal(launchHref(one({ amount_kind: "fixed", last_amount: -5 })), "/financas/novo?descricao=Clube&categoria=c1&forma=pix");
});

test("a name is the same whatever its capitals and the spaces around it, and nothing in it is a pattern", () => {
  assert.ok(sameName(" Água ", "ÁGUA"));
  assert.ok(!sameName("Agua", "Água"));
  const matches = (name: string, description: string) => new RegExp(describedBy(name), "i").test(description);
  assert.ok(matches("Plano (2x) + 1.5", " plano (2X) + 1.5 "));
  assert.ok(!matches("Plano (2x) + 1.5", "Plano (2x) + 175"));
  assert.ok(!matches("Clube", "Clube novo"));
});

const price = (more: Partial<PriceChange> = {}): PriceChange => ({ id: "r1", name: "Clube", changed_on: "2031-04-08", before_amount: 71.5, amount: 80, difference: 8.5, went: "up", ...more });
const plain = (text: string) => text.replaceAll("\u00a0", " ");

test("a price that changed: up and down, from what to what, since when, and by how much", () => {
  assert.equal(plain(priceWords(price())), "subiu de R$ 71,50 para R$ 80,00 em abril");
  assert.equal(plain(differenceWords(price())), "R$ 8,50 a mais por mês");
  const down = price({ changed_on: "2031-05-02", before_amount: 1080, amount: 71.5, difference: -1008.5, went: "down" });
  assert.equal(plain(priceWords(down)), "baixou de R$ 1.080,00 para R$ 71,50 em maio");
  assert.equal(plain(differenceWords(down)), "R$ 1.008,50 a menos por mês");
  assert.ok(!(priceWords(down) + differenceWords(down)).includes("R$ "), "an amount is never cut after R$");
});

test("the head: one and many", () => {
  assert.equal(changedCount(1), "1 mudou de preço nos últimos meses");
  assert.equal(changedCount(3), "3 mudaram de preço nos últimos meses");
});

test("the rows: those that changed first, in the order of the changes, and the others as they were", () => {
  const rows = ["a", "b", "c", "d"].map((id) => ({ id }));
  const ids = (...changed: string[]) => changedFirst(rows, changed.map((id) => ({ id }))).map((r) => r.id).join("");
  assert.equal(ids("d", "b"), "dbac");
  assert.equal(ids("a"), "abcd");
  assert.equal(ids(), "abcd");
  assert.equal(ids("x", "c"), "cabd", "one that is not in the list is left out");
});
