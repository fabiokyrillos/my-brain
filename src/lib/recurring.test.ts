import assert from "node:assert/strict";
import { test } from "node:test";
import { type PriceChange, type Recurring, amountOf, changedFirst, describedBy, howManyChanged, launchHref, monthOfRow, monthsHref, paidNow, paidWords, priceWords, sameName, whatOf } from "./recurring.ts";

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
  assert.deepEqual(paidNow({ active: 7, monthly_average: 900, paid_this_month: 2, this_month: 1250.4 }, TODAY), { said: "2 de 7 já pagas em maio", amount: "R$ 1.250,40" });
  assert.deepEqual(paidNow({ active: 7, monthly_average: 900, paid_this_month: 0, this_month: 0 }, TODAY), { said: "0 de 7 já pagas em maio", amount: null });
  assert.deepEqual(paidNow({ active: 1, monthly_average: 900, paid_this_month: 1, this_month: 10 }, TODAY), { said: "1 de 1 já paga em maio", amount: "R$ 10,00" });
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

test("a change of price: from what to what, in which month, and what it is by month", () => {
  const plain = (c: Omit<PriceChange, "id" | "name">) => Object.values(priceWords({ id: "r1", name: "Clube", ...c })).map((s) => s.replaceAll("\u00a0", " "));
  assert.deepEqual(plain({ changed_on: "2031-03-08", before_amount: 80, amount: 1093.45, difference: 1013.45, went: "up" }), ["subiu de R$ 80,00 para R$ 1.093,45 em março", "R$ 1.013,45 a mais por mês"]);
  assert.deepEqual(plain({ changed_on: "2031-05-01", before_amount: 80, amount: 66.2, difference: -13.8, went: "down" }), ["baixou de R$ 80,00 para R$ 66,20 em maio", "R$ 13,80 a menos por mês"]);
  // An amount is never cut after "R$".
  assert.ok(!/R\$ /.test(Object.values(priceWords({ id: "r1", name: "Clube", changed_on: "2031-05-01", before_amount: 80, amount: 66.2, difference: -13.8, went: "down" })).join()));
});

test("the head says how many changed, and nothing when none did", () => {
  assert.equal(howManyChanged([]), null);
  assert.equal(howManyChanged([1]), "1 mudou de preço nos últimos meses");
  assert.equal(howManyChanged([1, 2, 3]), "3 mudaram de preço nos últimos meses");
});

test("those that changed come first, in the order of the changes, and the others stay in theirs", () => {
  const rows = ["a", "b", "c", "d", "e"].map((id) => one({ id }));
  const order = (...changed: string[]) => changedFirst(rows, changed.map((id) => ({ id }))).map((r) => r.id).join("");
  assert.equal(order("d", "b"), "dbace");
  assert.equal(order(), "abcde");
  // One that is not among the rows changes nothing.
  assert.equal(order("x", "e"), "eabcd");
});
