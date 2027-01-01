import assert from "node:assert/strict";
import { test } from "node:test";
import { type Attention, type AttentionItem, attentionCount, attentionRows, attentionSaid } from "./attention.ts";
import { type Category, monthRange } from "./finance.ts";
import { listHref } from "./money-views.ts";

const plain = (text: string) => text.replace(/\u00a0/g, " ").replace(/\u2060/g, "");
const of = (items: AttentionItem[], more: Partial<Attention> = {}): Attention => ({ month: "2031-05-01", state: "current", count: items.length, items, ...more });

const LIMITS: AttentionItem = {
  kind: "limit_over",
  count: 2,
  rows: [
    { category_id: "c1", category: "Mercado", monthly_limit: 1500, over_by: 1234.5 },
    { category_id: "c2", category: "Lazer", monthly_limit: 100, over_by: 0.01 },
  ],
};
const WAITS: AttentionItem = { kind: "recurring_not_launched", count: 1, total: 850.4, rows: [{ id: "r1", name: "Condomínio", average: 850.4, expected_day: 5 }] };
const UP: AttentionItem = { kind: "recurring_up", count: 1, rows: [{ id: "r2", name: "Clube", before_amount: 39.9, amount: 55.9, difference: 16 }] };
const STALE: AttentionItem = { kind: "card_stale", count: 1, rows: [{ bank: "Banco Azul", last_due_on: "2031-01-10", items: 4 }] };
const TIDY: AttentionItem = { kind: "tidy", count: 175 };

test("nothing asks for attention: no row, also when there are only things to put in order", () => {
  assert.deepEqual(attentionRows(of([])), []);
  assert.deepEqual(attentionRows(of([TIDY])), []);
  assert.deepEqual(attentionSaid(attentionRows(of([TIDY]))), []);
});

test("each thing in its sentence, in the order they come", () => {
  const rows = attentionRows(of([LIMITS, WAITS, UP, STALE, TIDY]));
  assert.deepEqual(rows.map((r) => [plain(r.said), r.under && plain(r.under)]), [
    ["Mercado passou R$ 1.234,50 do teto", undefined],
    ["Lazer passou R$ 0,01 do teto", undefined],
    ["Falta lançar Condomínio em maio", "costuma ser dia 5, cerca de R$ 850,40"],
    ["Clube subiu de R$ 39,90 para R$ 55,90 em maio", undefined],
    ["O cartão Banco Azul está sem fatura desde janeiro. As compras dele saíram da previsão.", undefined],
    ["175 coisas para arrumar nos lançamentos", undefined],
  ]);
  assert.equal(attentionCount(rows), 5, "what is to be put in order is not counted");
  assert.equal(new Set(rows.map((r) => r.key)).size, rows.length);
});

test("each row leads to where it is solved", () => {
  const rows = attentionRows(of([LIMITS, WAITS, UP, STALE, TIDY]));
  const category = { id: "c1", kind: "expense", name: "Mercado", is_active: true, subcategories: [] } as unknown as Category;
  assert.equal(rows[0].href, listHref(monthRange("2031-05"), { kind: "expense", category }));
  assert.deepEqual(rows.slice(2).map((r) => r.href), ["/financas/compromissos?parte=todo-mes#todo-mes", "/financas/compromissos?parte=todo-mes#todo-mes", "/financas/importar", "/mais/arrumar"]);
  assert.deepEqual(rows.map((r) => r.launch).filter(Boolean), ["/financas/novo?custo=r1"]);
});

test("a statement that is missing: one row for all the banks, with how many each has when that is known", () => {
  const past = of([{ kind: "statement_missing", count: 2, banks: ["Banco Azul", "Banco Verde"] }], { month: "2031-03-01", state: "past" });
  const end = ". O total está menor do que o que saiu de verdade.";
  const missing = [{ bank: "Banco Azul", have: 0, usual: 1 }, { bank: "Banco Verde", have: 1, usual: 2 }];
  const [row, ...others] = attentionRows(past, missing);
  assert.equal(row.said, `Falta fatura neste mês: Banco Azul, Banco Verde (1 de 2)${end}`);
  assert.equal(row.href, "/financas/importar");
  assert.equal(others.length, 0);
  assert.equal(attentionRows(past)[0].said, `Falta fatura neste mês: Banco Azul, Banco Verde${end}`);
  assert.equal(attentionCount([row]), 1);
});

test("the month and the year of a card with no statement", () => {
  const stale = (last_due_on: string) => attentionRows(of([{ kind: "card_stale", count: 1, rows: [{ bank: "Banco Azul", last_due_on, items: 1 }] }]))[0].said;
  assert.ok(stale("2030-11-10").startsWith("O cartão Banco Azul está sem fatura desde novembro de 2030."));
});

test("one thing to put in order, and a kind that is not known yet", () => {
  assert.equal(attentionRows(of([UP, { kind: "tidy", count: 1 }]))[1].said, "1 coisa para arrumar nos lançamentos");
  assert.deepEqual(attentionRows(of([{ kind: "other", count: 1 } as unknown as AttentionItem])), []);
});

test("the assistant is given the same sentences, what stands under one after it", () => {
  assert.deepEqual(attentionSaid(attentionRows(of([WAITS, UP, TIDY]))).map(plain), [
    "Falta lançar Condomínio em maio: costuma ser dia 5, cerca de R$ 850,40",
    "Clube subiu de R$ 39,90 para R$ 55,90 em maio",
    "175 coisas para arrumar nos lançamentos",
  ]);
});

test("what Resumo shows in one line: the same, with no amount in it", () => {
  const rows = attentionRows(of([LIMITS, WAITS, UP, STALE, { kind: "statement_missing", count: 1, banks: ["Banco Azul"] }, TIDY]));
  assert.ok(rows.length >= 4);
  for (const r of rows) assert.ok(!/R\$|\d,\d/.test(r.short) && r.short.length > 0, r.short);
  // What is only to be put in order is never the first.
  assert.equal(rows.at(-1)!.kind, "tidy");
});
