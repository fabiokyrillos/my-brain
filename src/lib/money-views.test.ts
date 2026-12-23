// What the addresses of Finanças say, and where each one of before leads, on invented names. Run: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { NOBODY } from "./finance.ts";
import { type Asked, NOTHING, TABS, address, askedParams, chipsOf, inView, kindOf, listHref, movedTo, readAsked, tabHref } from "./money-views.ts";

const categories = [
  { id: "a", kind: "income" as const, name: "Aulas", is_active: true },
  { id: "b", kind: "expense" as const, name: "Feira", is_active: true },
];
const every: Asked = { kind: "income", payer: "Fulana", description: "Curso", category: categories[0], method: "pix", query: "abc" };
const month = { from: "2031-03-01", to: "2031-03-31" };
const year = { from: "2031-01-01", to: "2031-12-31" };

const params = (query: string) => {
  const p = new URLSearchParams(query);
  return (name: string) => p.get(name) ?? "";
};
const read = (query: string) => readAsked(params(query), categories);

test("an address leaves out what is empty", () => {
  assert.equal(address("/financas", {}), "/financas");
  assert.equal(address("/financas", { mes: "", q: "" }), "/financas");
  assert.equal(address("/financas", { mes: "2031-03", q: "a b" }), "/financas?mes=2031-03&q=a+b");
});

test("what is asked for: a category of its own kind, a payer only of incomes", () => {
  assert.deepEqual(read(""), NOTHING);
  assert.deepEqual(read(new URLSearchParams(askedParams(every)).toString()), every);
  assert.equal(read("tipo=expense&de=Fulana").payer, null);
  assert.equal(read("tipo=expense&categoria=a").category, null);
  assert.equal(read("categoria=b").category?.name, "Feira");
  assert.equal(read("de=Fulana").kind, null);
  // Nobody paid an expense, so "Sem pagador" is asked of the incomes.
  assert.deepEqual([read(`de=${NOBODY}`).kind, read(`de=${NOBODY}`).payer], ["income", ""]);
  // A description is looked for as it is written, its spaces too; a search is not.
  assert.equal(read("descricao=+Curso++de").description, " Curso  de");
  assert.equal(read("q=+abc+").query, "abc");
  assert.equal(read("tipo=outro&forma=outra").kind, null);
  assert.equal(read("forma=outra").method, null);
});

test("the one kind of what is asked for", () => {
  assert.equal(kindOf(NOTHING), null);
  assert.equal(kindOf({ ...NOTHING, query: "abc", method: "pix", description: "Curso" }), null);
  assert.equal(kindOf({ ...NOTHING, kind: "expense" }), "expense");
  assert.equal(kindOf({ ...NOTHING, category: categories[1] }), "expense");
  assert.equal(kindOf({ ...NOTHING, payer: "Fulana" }), "income");
});

test("the chips: one for each filter but the search, and what is left without it", () => {
  const chips = chipsOf(every);
  assert.deepEqual(chips.map((c) => c.label), ["Receitas", "Categoria: Aulas", "De: Fulana", "Curso", "PIX"]);
  for (const c of chips) assert.deepEqual(c.without, { ...every, [c.of]: null });
  assert.deepEqual(chipsOf(NOTHING), []);
  assert.deepEqual(chipsOf({ ...NOTHING, query: "abc" }), []);
  assert.deepEqual(chipsOf({ ...NOTHING, kind: "expense" }).map((c) => c.label), ["Despesas"]);
});

test("without the incomes there is no \"Sem pagador\"; a payer stays, and is of the incomes by itself", () => {
  const [kind, nobody] = chipsOf({ ...NOTHING, kind: "income", payer: "" });
  assert.deepEqual([kind.label, nobody.label], ["Receitas", "Sem pagador"]);
  assert.deepEqual(kind.without, NOTHING);
  assert.deepEqual(nobody.without, { ...NOTHING, kind: "income" });
  assert.equal(chipsOf(every)[0].without.payer, "Fulana");
});

test("the way to Lançamentos: the period, what is asked for, and the view", () => {
  assert.equal(listHref(month), "/financas/lancamentos?mes=2031-03");
  assert.equal(listHref(month, { kind: "expense", category: categories[1] }), "/financas/lancamentos?mes=2031-03&tipo=expense&categoria=b");
  assert.equal(new URL(listHref(month, { kind: "income", payer: "" }), "http://x").searchParams.get("de"), NOBODY);
  assert.equal(listHref(year, { query: "a b" }, "meses"), "/financas/lancamentos?inicio=2031-01-01&fim=2031-12-31&q=a+b&visao=meses");
  assert.equal(listHref(month, {}, "meses"), "/financas/lancamentos?inicio=2030-04-01&fim=2031-03-31&visao=meses");
  assert.equal(listHref(month, {}, "grupos", "descricao"), "/financas/lancamentos?mes=2031-03&visao=grupos&por=descricao");
});

test("month by month, what is inside one month becomes the twelve that end with it", () => {
  assert.deepEqual(inView("meses", month), { from: "2030-04-01", to: "2031-03-31" });
  assert.deepEqual(inView("meses", { from: "2031-12-05", to: "2031-12-09" }), { from: "2031-01-01", to: "2031-12-31" });
  for (const p of [year, { from: "2031-01-20", to: "2031-02-10" }]) assert.deepEqual(inView("meses", p), p);
  for (const view of ["lista", "grupos"] as const) assert.deepEqual(inView(view, month), month);
});

test("the tabs: the period goes along, and Mês takes only one month", () => {
  const at = (query: string) => (tab: keyof typeof TABS) => tabHref(tab, params(query));
  assert.deepEqual((["mes", "lancamentos", "futuro", "analise"] as const).map(at("")), ["/financas", "/financas/lancamentos", "/financas/futuro", "/financas/analise"]);
  assert.equal(at("mes=2031-03")("lancamentos"), "/financas/lancamentos?mes=2031-03");
  // Back with the month, whatever was asked of it there; with any other period, the current month.
  assert.equal(at("mes=2031-03&q=abc&tipo=expense&visao=grupos&por=descricao")("mes"), "/financas?mes=2031-03");
  assert.equal(at("inicio=2031-03-01&fim=2031-03-31")("mes"), "/financas?mes=2031-03");
  assert.equal(at("inicio=2031-01-01&fim=2031-12-31")("mes"), "/financas");
  assert.equal(at("inicio=2031-03-05&fim=2031-03-09")("mes"), "/financas");
  assert.equal(at("mes=2031-03&visao=meses")("mes"), "/financas");
  assert.equal(at("inicio=2031-01-01&fim=2031-12-31&ano=2031")("futuro"), "/financas/futuro?inicio=2031-01-01&fim=2031-12-31");
});

test("where each address of before leads", () => {
  const moved = (from: string) => {
    const url = new URL(from, "http://x");
    return movedTo(url.pathname, url.searchParams);
  };
  // The month alone is still the first page.
  for (const still of ["/financas", "/financas?mes=2031-03", "/financas?ver=periodo&mes=2031-03", "/financas?inicio=2031-03-01&fim=2031-03-31", "/financas?mes=abc", "/financas?q=", "/financas/analise?ano=2031&com=2030", "/financas/novo?tipo=expense", "/financas/importar", "/lar?ver=compras&q=abc"]) {
    assert.equal(moved(still), null, still);
  }
  assert.equal(moved("/financas?ver=parcelas"), "/financas/futuro");
  assert.equal(moved("/financas?ver=parcelas&ordem=parcela&encerradas=1"), "/financas/futuro?ordem=parcela&encerradas=1");
  assert.equal(moved("/financas?ver=recorrencias"), "/financas/futuro");
  // What only a list has.
  for (const filter of ["q=abc", "tipo=expense", "categoria=b", "forma=pix", "de=Fulana", "descricao=Curso", "selecao=1", "ate=2031-03-09"]) {
    assert.equal(moved(`/financas?mes=2031-03&${filter}`), `/financas/lancamentos?mes=2031-03&${filter}`);
    assert.equal(moved(`/financas?${filter}`), `/financas/lancamentos?${filter}`);
  }
  assert.equal(moved("/financas?mes=2031-03&q=a+b&tipo=income&de=%28nenhum%29"), "/financas/lancamentos?mes=2031-03&q=a+b&tipo=income&de=%28nenhum%29");
  // A period that is not one month.
  assert.equal(moved("/financas?inicio=2031-01-01&fim=2031-12-31"), "/financas/lancamentos?inicio=2031-01-01&fim=2031-12-31");
  assert.equal(moved("/financas?inicio=2031-03-05&fim=2031-03-09"), "/financas/lancamentos?inicio=2031-03-05&fim=2031-03-09");
});
