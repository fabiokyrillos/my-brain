import assert from "node:assert/strict";
import { test } from "node:test";
import { type CostSort, type PlanSort, asksFirst, costHead, lacksLaunch, monthShortly, paidShort, planHead, readCostSort, readPlanOrder, readPlanSort, ringWords, sortCosts, sortPlans, stillOwed, untilWords, wasWords } from "./commitments.ts";
import type { Plan } from "./finance.ts";
import type { Recurring } from "./recurring.ts";

const plan = (plan_id: string, description: string, paid: number, last_on: string, installment_amount: number, remaining: number, remaining_amount: number) =>
  ({ plan_id, description, paid, installments: paid + remaining, total_is_known: true, last_on, installment_amount, remaining, remaining_amount }) as Plan;
const PLANS = [
  plan("a", "Órgão", 2, "2031-09-01", 20, 3, 60),
  plan("b", "bicicleta", 4, "2031-07-01", 35.5, 1, 35.5),
  plan("c", "Cama", 6, "2031-02-01", 90, 0, 0),
  plan("d", "Armário", 2, "2031-09-01", 20, 3, 60),
  plan("e", "Zíper", 1, "2031-04-01", 5, 0, 0),
];

test("the purchases by each head, both ways: one that is over is last, but by the instalment and by the name", () => {
  const ids = (order: PlanSort, of = PLANS) => sortPlans(of, order).map((p) => p.plan_id).join("");
  const orders: Record<PlanSort, string> = {
    termina: "bdaec",
    "termina-depois": "dabce",
    parcela: "cbdae",
    "parcela-menor": "edabc",
    pagar: "dabec",
    "pagar-menos": "bdaec",
    pagas: "bdace",
    "pagas-menos": "dabec",
    compra: "dbcae",
    "compra-za": "eacbd",
  };
  for (const [order, want] of Object.entries(orders) as [PlanSort, string][]) {
    assert.equal(ids(order), want, order);
    assert.equal(ids(order, [...PLANS].reverse()), want, order);
  }
  assert.equal(PLANS.map((p) => p.plan_id).join(""), "abcde");
});

const cost = (id: string, name: string, more: Partial<Recurring> = {}) =>
  ({ id, name, category: "Lazer", due_day: 8, amount_kind: "fixed", payment_method: "pix", is_active: true, months_counted: 9, months_paid: 9, average: 10, last_amount: 10, last_on: "2031-04-08", this_month: 10, this_month_items: 1, ...more }) as Recurring;
const COSTS = [
  cost("a", "Escola", { category: "Educação", due_day: 5, last_amount: 900 }),
  cost("b", "Água", { category: "Moradia", amount_kind: "variable", average: 70.25, last_amount: 5000, this_month: null, this_month_items: 0 }),
  cost("c", "Revista", { due_day: null, average: null, last_amount: null, last_on: null, this_month: null, this_month_items: 0 }),
  cost("d", "Clube", { last_amount: 900 }),
  cost("e", "Jornal", { due_day: null }),
];

test("what comes every month by each head, both ways: what a row does not have is last", () => {
  const ids = (order: CostSort, of = COSTS) => sortCosts(of, order, [{ id: "e" }, { id: "b" }]).map((r) => r.id).join("");
  const orders: Record<Exclude<CostSort, "mudou">, string> = {
    dia: "abdec",
    "dia-fim": "bdaec",
    nome: "bdaec",
    "nome-za": "ceadb",
    categoria: "adecb",
    "categoria-za": "bdeca",
    mes: "bcade",
    "mes-pagas": "adecb",
    valor: "adbec",
    "valor-menor": "ebadc",
  };
  for (const [order, want] of Object.entries(orders) as [CostSort, string][]) {
    assert.equal(ids(order), want, order);
    assert.equal(ids(order, [...COSTS].reverse()), want, order);
  }
  // Those that changed, the latest first, and the others as they were.
  assert.equal(ids("mudou"), "ebacd");
  assert.equal(COSTS.map((r) => r.id).join(""), "abcde");
});

test("an address that asks for no order, or for one that does not exist, has the first", () => {
  assert.equal(readPlanSort(null), "termina");
  assert.equal(readPlanSort("dia"), "termina");
  assert.equal(readPlanSort("toString"), "termina");
  assert.equal(readPlanSort("pagar-menos"), "pagar-menos");
  assert.equal(readCostSort(""), "dia");
  assert.equal(readCostSort("termina"), "dia");
  assert.equal(readCostSort("mudou"), "mudou");
});

test("a head: what a press gives, and what it says", () => {
  assert.deepEqual(planHead("Última", "termina"), { next: "termina-depois", sort: "ascending", name: "Última, da que termina antes para a que termina depois; ordenar da que termina depois para a que termina antes" });
  assert.deepEqual(planHead("Parcela", "termina"), { next: "parcela", sort: undefined, name: "Parcela; ordenar da maior para a menor" });
  assert.equal(planHead("Parcela", "parcela").sort, "descending");
  assert.equal(planHead("Parcela", "parcela-menor").next, "parcela");
  assert.equal(costHead("Mês", "dia", "Maio").name, "Maio; ordenar das que ainda não para as já pagas");
  assert.equal(costHead("Dia", "mudou").sort, undefined);
  assert.equal(costHead("Dia", "mudou").next, "dia");
});

test("the short words of a row", () => {
  const today = "2031-05-14";
  assert.equal(paidShort(PLANS[0]), "2 de 5");
  assert.equal(paidShort({ ...PLANS[0], total_is_known: false }), "2 pagas de pelo menos 5");
  assert.deepEqual(monthShortly(COSTS[0], today), { state: "paid", text: "pago", rest: " em maio", missed: null });
  assert.deepEqual(monthShortly({ ...COSTS[1], months_paid: 7 }, today), { state: "waiting", text: "ainda não", rest: " em maio", missed: "faltou em 2 de 9 meses" });
  assert.deepEqual(monthShortly(COSTS[2], today), { state: "never", text: "sem lançamentos ainda", rest: "", missed: null });
  assert.equal(wasWords({ before_amount: 1039.9 }), "era 1.039,90");
});

test("the head of the purchases of a phone: what is left of those that are open, in cents, and until when", () => {
  const owed = stillOwed(PLANS)!;
  assert.deepEqual([owed.left, owed.words], [155.5, "3 compras, até setembro de 2031"]);
  assert.equal(stillOwed([plan("a", "a", 1, "2031-09-01", 0.1, 1, 0.1), plan("b", "b", 1, "2031-08-01", 0.2, 1, 0.2)])!.left, 0.3);
  assert.equal(stillOwed([plan("b", "bicicleta", 4, "2031-07-01", 35.5, 1, 35.5)])!.words, "1 compra, até julho de 2031");
  assert.deepEqual([stillOwed([]), stillOwed(PLANS.filter((p) => p.remaining === 0))], [null, null]);
});

test("the ring and the last month of a purchase, with the year when it is not the next one of that name", () => {
  const p = PLANS[0];
  assert.deepEqual([ringWords(p), ringWords({ ...p, total_is_known: false })], ["2/5", "2/5+"]);
  const until = (last: string) => untilWords(last, "2031-12-31");
  assert.deepEqual(["2031-12-05", "2032-01-05", "2032-11-30", "2032-12-01", "2034-01-05", "2031-11-05"].map(until), ["até dez", "até jan", "até nov", "até dez 32", "até jan 34", "até nov 31"]);
});

test("a phone has the three orders of before, and the first for one that only a head gives", () => {
  assert.deepEqual(["termina", "parcela", "pagar", "pagas", "compra-za", "toString", "", null].map(readPlanOrder), ["termina", "parcela", "pagar", "termina", "termina", "termina", "termina", "termina"]);
});

test("what should have been launched: its usual day has passed in this month, and it is not on the card", () => {
  const lacks = (more: Partial<Recurring>, today = "2031-05-20") => lacksLaunch(cost("x", "x", { this_month_items: 0, this_month: null, ...more }), today);
  assert.equal(lacks({}), true);
  // Its day is today, or still to come.
  assert.deepEqual([lacks({ due_day: 20 }), lacks({ due_day: 28 })], [false, false]);
  // With no day, that of the last time.
  assert.deepEqual([lacks({ due_day: null }), lacks({ due_day: null, last_on: "2031-04-25" })], [true, false]);
  assert.deepEqual([lacks({ payment_method: "credit_card", due_day: null }), lacks({ is_active: false }), lacks({ average: null, last_on: null }), lacks({ this_month_items: 1 })], [false, false, false, false]);
});

test("on a phone what asks for something is first, and each part is by day, with no day at its end", () => {
  const rows = [cost("a", "a", { due_day: null, payment_method: "credit_card" }), cost("b", "b", { due_day: 25 }), cost("c", "c", { due_day: 3 }), cost("d", "d", { due_day: 9, this_month_items: 0 }), cost("e", "e", { due_day: 30 })];
  assert.equal(asksFirst(rows, [{ id: "e" }, { id: "a" }], "2031-05-20").map((r) => r.id).join(""), "deacb");
  assert.equal(asksFirst(rows, [], "2031-05-08").map((r) => r.id).join(""), "cdbea");
});
