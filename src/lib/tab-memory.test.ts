// What a tab of Finanças remembers, and what wins over it, on invented addresses. Run: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { type MoneyTab, tabHref } from "./money-views.ts";
import { type Left, readLeft, seenAt, tabOf } from "./tab-memory.ts";

/** The addresses seen one after the other, from a session with nothing remembered; then where each tab leads from the last one. */
function after(...seen: string[]) {
  let left: Left = {};
  let last = new URL("http://x/financas");
  for (const address of seen) {
    last = new URL(address, "http://x");
    const tab = tabOf(last.pathname);
    if (tab) left = seenAt(left, tab, last.search);
  }
  return (tab: MoneyTab) => tabHref(tab, (name) => last.searchParams.get(name) ?? "", left);
}

test("a tab is a path of its own; Compromissos and the forms are none", () => {
  assert.deepEqual(["/financas", "/financas/lancamentos", "/financas/analise", "/financas/compromissos", "/financas/novo", "/lar"].map(tabOf), ["resumo", "lancamentos", "analise", null, null, null]);
});

test("each tab opens as it was left: filters, search, view, group, period, order and year", () => {
  const list = "/financas/lancamentos?mes=2031-03&tipo=expense&categoria=c&subcategoria=s1&q=a+b&visao=grupos&por=descricao";
  const to = after("/financas?mes=2031-04", list, "/financas/compromissos?mes=2031-04&ordem=parcela", "/financas/analise?ano=2030&com=2028");
  assert.deepEqual((["resumo", "lancamentos", "analise"] as const).map(to), ["/financas?mes=2031-04", list, "/financas/analise?ano=2030&com=2028"]);
});

test("a way in that says what to show takes the place of what was remembered", () => {
  const to = after("/financas/lancamentos?mes=2031-03&q=abc", "/financas", "/financas/lancamentos?mes=2031-05&categoria=b", "/financas/analise");
  assert.equal(to("lancamentos"), "/financas/lancamentos?mes=2031-05&categoria=b");
  // What is left with nothing in its address is remembered so too.
  assert.equal(after("/financas/analise?ano=2030", "/financas/analise", "/financas")("analise"), "/financas/analise");
  assert.equal(after("/financas?mes=2031-03", "/financas", "/financas/lancamentos?mes=2031-05")("resumo"), "/financas");
});

test("what is chosen, and the page of the list, are not remembered", () => {
  assert.equal(after("/financas/lancamentos?mes=2031-03&q=abc&selecao=1&ate=2031-03-09", "/financas/analise")("lancamentos"), "/financas/lancamentos?mes=2031-03&q=abc");
  assert.equal(after("/financas/lancamentos?mes=2031-03&selecao=1")("lancamentos"), "/financas/lancamentos?mes=2031-03");
});

test("the order of the list is remembered, its page is not", () => {
  assert.equal(after("/financas/lancamentos?mes=2031-03&q=abc&ordem=largest&pagina=3", "/financas/analise?ano=2030")("lancamentos"), "/financas/lancamentos?mes=2031-03&q=abc&ordem=largest");
  assert.equal(after("/financas/lancamentos?mes=2031-03&ordem=largest", "/financas/lancamentos?mes=2031-03")("lancamentos"), "/financas/lancamentos?mes=2031-03");
  // Of a tab not opened yet, only the period goes along.
  assert.equal(after("/financas/lancamentos?mes=2031-03&ordem=largest")("analise"), "/financas/analise?mes=2031-03");
});

test("with nothing remembered, Lançamentos takes the month of Resumo, from any tab", () => {
  assert.equal(after("/financas?mes=2031-03")("lancamentos"), "/financas/lancamentos?mes=2031-03");
  assert.equal(after("/financas/analise?mes=2031-01", "/financas?mes=2031-03", "/financas/analise?mes=2031-01")("lancamentos"), "/financas/lancamentos?mes=2031-03");
  assert.equal(after("/financas/analise?mes=2031-01")("lancamentos"), "/financas/lancamentos?mes=2031-01");
  assert.equal(after("/financas")("lancamentos"), "/financas/lancamentos");
  // The other way too: a first look at Resumo takes the month of the list.
  assert.equal(after("/financas/lancamentos?mes=2031-03&q=abc")("resumo"), "/financas?mes=2031-03");
});

test("what is kept is read whatever is there", () => {
  assert.deepEqual([null, "", "{", "null", "[]", "3"].map(readLeft), [{}, {}, {}, {}, {}, {}]);
  assert.deepEqual(readLeft('{"analise":"ano=2030","resumo":4,"mes":"mes=2031-03","futuro":"ordem=parcela","outra":"a=b","__proto__":"x"}'), { analise: "ano=2030" });
});
