// What the addresses of Finanças say, and where each one of before leads, on invented names. Run: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { NOBODY, monthsOf, readPeriod } from "./finance.ts";
import {
  type Asked,
  PAGE,
  TABS,
  address,
  askedParams,
  chipOf,
  chipsOf,
  choosingOrder,
  countedMonths,
  emptyWords,
  everyOne,
  footWords,
  groupsOf,
  HEADS,
  headOf,
  inView,
  isolates,
  kindOf,
  listHref,
  monthHref,
  analysisHref,
  movedTo,
  onlyKind,
  orderParams,
  passedWords,
  pageParams,
  pagesOf,
  partOf,
  pressed,
  readAsked,
  readOrder,
  readPage,
  shownWords,
  tabHref,
} from "./money-views.ts";
import { NONE } from "./subcategories.ts";
import { LIST_ORDERS, LIST_ORDER_KEYS, ORDER_KEYS } from "./vocab.ts";

const categories = [
  { id: "a", kind: "income" as const, name: "Aulas", is_active: true, subcategories: [] },
  { id: "b", kind: "expense" as const, name: "Feira", is_active: true, subcategories: [] },
  { id: "c", kind: "expense" as const, name: "Jardim", is_active: true, subcategories: [{ id: "s1", name: "Mudas" }, { id: "s2", name: "Vasos" }] },
];
const every: Asked = { kind: "income", payer: "Fulana", description: "Curso", category: categories[0], subcategory: null, method: "pix", query: "abc" };
const NOTHING: Asked = { kind: null, payer: null, description: null, category: null, subcategory: null, method: null, query: null };
const garden: Asked = { ...NOTHING, category: categories[2] };
const seedlings: Asked = { ...garden, subcategory: categories[2].subcategories[0] };
const unsorted: Asked = { ...garden, subcategory: NONE };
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

test("a subcategory is asked for only of its own category, and what has none can be too", () => {
  for (const asked of [seedlings, unsorted]) assert.deepEqual(read(new URLSearchParams(askedParams(asked)).toString()), asked);
  assert.deepEqual(askedParams(seedlings), { categoria: "c", subcategoria: "s1" });
  assert.equal(read("categoria=c&subcategoria=s9").subcategory, null);
  assert.equal(read("categoria=b&subcategoria=s1").subcategory, null);
  assert.equal(read("subcategoria=s1").subcategory, null);
  assert.deepEqual(read("tipo=income&categoria=c&subcategoria=s1"), { ...NOTHING, kind: "income" });
});

test("the chip of a subcategory, which leaves with its category", () => {
  const [category, one] = chipsOf(seedlings);
  assert.deepEqual([category.label, one.label, chipsOf(unsorted)[1].label], ["Categoria: Jardim", "Subcategoria: Mudas", "Sem subcategoria"]);
  assert.deepEqual([category.without, one.without], [NOTHING, garden]);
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
  assert.equal(listHref(month, {}, "meses"), "/financas/lancamentos?mes=2031-03&visao=meses");
  assert.equal(listHref(month, {}, "grupos", { by: "descricao" }), "/financas/lancamentos?mes=2031-03&visao=grupos&por=descricao");
});

test("the order in the address: none for the one a list starts on, which is also what a wrong one means", () => {
  for (const order of LIST_ORDER_KEYS) assert.equal(readOrder(params(new URLSearchParams(orderParams(order)).toString())), order);
  assert.deepEqual([orderParams("newest"), orderParams("largest")], [{}, { ordem: "largest" }]);
  for (const wrong of ["", "ordem=", "ordem=abc", "ordem=LARGEST", "ordem=toString", "ordem=-1"]) assert.equal(readOrder(params(wrong)), "newest", wrong);
  assert.equal(readOrder(params("ordem=+smallest+")), "smallest");
});

test("the order goes along with every view, and with what a press on Agrupado leaves", () => {
  assert.equal(listHref(month, { kind: "expense" }, "lista", { order: "largest" }), "/financas/lancamentos?mes=2031-03&tipo=expense&ordem=largest");
  assert.equal(listHref(month, {}, "lista", { order: "newest" }), listHref(month));
  assert.equal(listHref(year, {}, "meses", { order: "oldest" }), "/financas/lancamentos?inicio=2031-01-01&fim=2031-12-31&visao=meses&ordem=oldest");
  assert.equal(listHref(month, {}, "grupos", { by: "descricao", order: "smallest" }), "/financas/lancamentos?mes=2031-03&visao=grupos&por=descricao&ordem=smallest");
  assert.equal(new URL(pressed(month, NOTHING, { kind: "expense", description: "Curso" }, "largest"), "http://x").searchParams.get("ordem"), "largest");
});

test("Limpar filtros takes every filter, and leaves the order: it is none of the chips of what is asked for", () => {
  assert.deepEqual(chipsOf(read("ordem=largest")), []);
  assert.deepEqual(read("ordem=largest&pagina=3"), NOTHING);
  assert.ok(!("ordem" in askedParams(every)) && !("pagina" in askedParams(every)));
});

test("what the top bar of a phone says: the month, and any other period as it is written", () => {
  const says = (from: string, to: string) => passedWords({ from, to }, "2031-08-20");
  assert.equal(says("2031-08-01", "2031-08-31"), "Lançamentos · agosto");
  assert.equal(says("2030-12-01", "2030-12-31"), "Lançamentos · dezembro de 2030");
  assert.equal(says("2031-01-01", "2031-12-31"), "Lançamentos · 2031");
  assert.equal(says("2031-02-01", "2031-05-31"), "Lançamentos · fev a mai de 2031");
});

test("a press on a head: the first way, then the other; and what it says", () => {
  assert.deepEqual(ORDER_KEYS.map((o) => [headOf("Data", o).next, headOf("Valor", o).next]), [["oldest", "largest"], ["newest", "largest"], ["newest", "smallest"], ["newest", "largest"]]);
  assert.deepEqual(ORDER_KEYS.map((o) => [headOf("Data", o).sort, headOf("Valor", o).sort]), [["descending", undefined], ["ascending", undefined], [undefined, "descending"], [undefined, "ascending"]]);
  assert.equal(headOf("Valor", "largest").name, "Valor, do maior para o menor; ordenar do menor para o maior");
  assert.equal(headOf("Valor", "smallest").name, "Valor, do menor para o maior; ordenar do maior para o menor");
  assert.equal(headOf("Valor", "oldest").name, "Valor; ordenar do maior para o menor");
  assert.equal(headOf("Data", "newest").name, "Data, do mais recente para o mais antigo; ordenar do mais antigo para o mais recente");
  assert.equal(headOf("Data", "oldest").name, "Data, do mais antigo para o mais recente; ordenar do mais recente para o mais antigo");
  assert.equal(headOf("Data", "smallest").name, "Data; ordenar do mais recente para o mais antigo");
});

test("the heads of words: from A to Z at the first press, from Z to A at the second", () => {
  assert.deepEqual(HEADS, ["Data", "Descrição", "Categoria", "Forma", "Valor"]);
  for (const [head, up, down] of [["Descrição", "name_up", "name_down"], ["Categoria", "category_up", "category_down"], ["Forma", "method_up", "method_down"]] as const) {
    assert.deepEqual(headOf(head, "newest"), { next: up, sort: undefined, name: `${head}; ordenar de A a Z` });
    assert.deepEqual(headOf(head, up), { next: down, sort: "ascending", name: `${head}, de A a Z; ordenar de Z a A` });
    assert.deepEqual(headOf(head, down), { next: up, sort: "descending", name: `${head}, de Z a A; ordenar de A a Z` });
  }
  // One head at a time says that it is the one, and each order is of one of them.
  for (const order of LIST_ORDER_KEYS) assert.equal(HEADS.filter((h) => headOf(h, order).sort).length, 1, order);
});

test("the four orders of a phone and of the assistant are the same; the others have pages by number and a name", () => {
  assert.deepEqual(ORDER_KEYS, ["newest", "oldest", "largest", "smallest"]);
  const others = LIST_ORDER_KEYS.slice(4);
  assert.equal(others.length, 6);
  for (const order of others) assert.deepEqual(footWords(order), ["Anteriores", "Próximos"]);
  assert.equal(new Set(Object.values(LIST_ORDERS)).size, 10);
  assert.equal(shownWords("category_down", 2, 4), "Categoria de Z a A, página 2 de 4");
});

test("the page asked for: the last one when it is beyond, the first when it is none", () => {
  assert.deepEqual([0, 1, PAGE, PAGE + 1, 3 * PAGE].map(pagesOf), [1, 1, 1, 2, 3]);
  const of = (asked: string) => readPage(asked, 2 * PAGE + 5);
  assert.deepEqual(["", "1", "2", "3", " 2 "].map(of), [1, 1, 2, 3, 2]);
  assert.deepEqual(["4", "999", "9".repeat(30)].map(of), [3, 3, 3]);
  assert.deepEqual(["0", "-1", "-2", "abc", "2.5", "2e0", "1/2"].map(of), [1, 1, 1, 1, 1, 1, 1]);
  assert.deepEqual([readPage("3", 0), readPage("3", 1)], [1, 1]);
  assert.deepEqual([pageParams(1), pageParams(3)], [{}, { pagina: "3" }]);
});

test("the words of the foot, and what is said of the list, in each order", () => {
  assert.deepEqual(ORDER_KEYS.map(footWords), [["Mais recentes", "Mais antigos"], ["Anteriores", "Próximos"], ["Anteriores", "Próximos"], ["Anteriores", "Próximos"]]);
  assert.deepEqual([shownWords("newest", 1, 1), shownWords("largest", 2, 5), shownWords("smallest", 1, 1)], ["Mais recentes", "Maior valor, página 2 de 5", "Menor valor"]);
});

test("the order of the selection: the one chosen, or the newest when not all of them fit", () => {
  for (const order of LIST_ORDER_KEYS) assert.deepEqual([choosingOrder(order, 9, 10), choosingOrder(order, 10, 10), choosingOrder(order, 11, 10)], [order, order, "newest"]);
});

test("month by month, what is inside one month becomes the twelve that end with it", () => {
  assert.deepEqual(inView("meses", month), { from: "2030-04-01", to: "2031-03-31" });
  assert.deepEqual(inView("meses", { from: "2031-12-05", to: "2031-12-09" }), { from: "2031-01-01", to: "2031-12-31" });
  for (const p of [year, { from: "2031-01-20", to: "2031-02-10" }]) assert.deepEqual(inView("meses", p), p);
  for (const view of ["lista", "grupos"] as const) assert.deepEqual(inView(view, month), month);
});

test("from a list to Mês a mês and back, the period is the one that the list had", () => {
  const days = { from: "2031-12-05", to: "2031-12-09" };
  for (const had of [month, year, days, { from: "2031-01-20", to: "2031-02-10" }]) {
    const at = params(listHref(had, { kind: "expense" }, "meses", { order: "largest" }).split("?")[1]);
    const chosen = readPeriod(at, "2031-06-10");
    assert.deepEqual(chosen, had);
    assert.equal(listHref(chosen, { kind: "expense" }, "lista", { order: "largest" }), listHref(had, { kind: "expense" }, "lista", { order: "largest" }));
  }
  // An address of before, with the twelve months written in it, still shows them.
  assert.deepEqual(inView("meses", readPeriod(params("inicio=2030-04-01&fim=2031-03-31&visao=meses"), "2031-06-10")), { from: "2030-04-01", to: "2031-03-31" });
});

test("the tabs: the period goes along, and Resumo takes only one month", () => {
  const at = (query: string) => (tab: keyof typeof TABS) => tabHref(tab, params(query));
  assert.deepEqual((["resumo", "lancamentos", "analise"] as const).map(at("")), ["/financas", "/financas/lancamentos", "/financas/analise"]);
  assert.equal(at("mes=2031-03")("lancamentos"), "/financas/lancamentos?mes=2031-03");
  // Back with the month, whatever was asked of it there; with any other period, the current month.
  assert.equal(at("mes=2031-03&q=abc&tipo=expense&visao=grupos&por=descricao")("resumo"), "/financas?mes=2031-03");
  assert.equal(at("inicio=2031-03-01&fim=2031-03-31")("resumo"), "/financas?mes=2031-03");
  assert.equal(at("inicio=2031-01-01&fim=2031-12-31")("resumo"), "/financas");
  assert.equal(at("inicio=2031-03-05&fim=2031-03-09")("resumo"), "/financas");
  assert.equal(at("mes=2031-03&visao=meses")("resumo"), "/financas");
  assert.equal(at("inicio=2031-01-01&fim=2031-12-31&ordem=largest")("analise"), "/financas/analise?inicio=2031-01-01&fim=2031-12-31");
});

test("what speaks of a month leads to Resumo; of a search, a category, a payer or a method in it, to Lançamentos", () => {
  assert.equal(monthHref("2031-03"), "/financas?mes=2031-03");
  assert.equal(monthHref("2031-03", { tipo: "expense" }), "/financas?mes=2031-03");
  assert.equal(monthHref("2031-03", { q: "a b" }), "/financas/lancamentos?mes=2031-03&q=a+b");
  assert.equal(monthHref("2031-03", askedParams({ kind: "expense", category: categories[1] })), "/financas/lancamentos?mes=2031-03&tipo=expense&categoria=b");
  assert.equal(monthHref("2031-03", askedParams({ kind: "income", payer: "" })), "/financas/lancamentos?mes=2031-03&tipo=income&de=%28nenhum%29");
  assert.equal(monthHref("2031-03", askedParams({ method: "pix" })), "/financas/lancamentos?mes=2031-03&forma=pix");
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
  assert.equal(moved("/financas?ver=parcelas"), "/financas/compromissos");
  assert.equal(moved("/financas?ver=parcelas&ordem=parcela&encerradas=1"), "/financas/compromissos?ordem=parcela&encerradas=1");
  assert.equal(moved("/financas?ver=recorrencias"), "/financas/compromissos?parte=todo-mes");
  // The tab that became a page, with each thing that its address could ask for.
  for (const asked of ["", "?mes=2031-03", "?inicio=2031-01-01&fim=2031-12-31", "?todas=1", "?ordem=parcela", "?mes=2031-03&todas=1&ordem=falta", "?ver=abc"]) {
    assert.equal(moved(`/financas/futuro${asked}`), `/financas/compromissos${asked}`);
    assert.equal(moved(`/financas/compromissos${asked}`), null);
  }
  // "Em números" is all of "Análise", of the same year; with no year, or none that is one, of the current one.
  assert.equal(analysisHref(2030), "/financas/analise?ano=2030&com=2029");
  assert.equal(moved("/nos?ver=retrospectiva&parte=numeros&ano=2030"), "/financas/analise?ano=2030&com=2029");
  assert.equal(moved("/nos?ver=retrospectiva&ano=1900&parte=numeros"), "/financas/analise?ano=1900&com=1901");
  for (const none of ["", "&ano=", "&ano=abc", "&ano=20300", "&ano=0001"]) assert.equal(moved(`/nos?ver=retrospectiva&parte=numeros${none}`), "/financas/analise", none);
  for (const still of ["/nos", "/nos?ver=retrospectiva", "/nos?ver=retrospectiva&ano=2030", "/nos?ver=retrospectiva&parte=momentos&ano=2030", "/nos?ver=lugares&parte=numeros"]) assert.equal(moved(still), null, still);
  // "Explorar" is "Mês a mês", of the incomes when it named no kind; an expense has no payer.
  assert.equal(moved("/financas/explorar"), "/financas/lancamentos?tipo=income&visao=meses");
  assert.equal(moved("/financas/explorar?tipo=expense&categoria=b&inicio=2031-01-01&fim=2031-12-31"), "/financas/lancamentos?tipo=expense&categoria=b&inicio=2031-01-01&fim=2031-12-31&visao=meses");
  assert.equal(moved("/financas/explorar?de=Fulana&descricao=Curso&forma=pix&q=abc&mes=2031-03"), "/financas/lancamentos?de=Fulana&descricao=Curso&forma=pix&q=abc&mes=2031-03&tipo=income&visao=meses");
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

const rows = (...months: string[]) => months.map((label) => ({ label }));

test("the months counted: from the first that has something to the last day looked at", () => {
  assert.deepEqual(countedMonths(rows("2031-02", "2031-05"), "2031-06-30"), {
    months: ["2031-02", "2031-03", "2031-04", "2031-05", "2031-06"],
    empty: ["2031-03", "2031-04", "2031-06"],
  });
  assert.deepEqual(countedMonths(rows("2030-12", "2031-01"), "2031-01-05"), { months: ["2030-12", "2031-01"], empty: [] });
  assert.deepEqual(countedMonths([], "2031-06-30"), { months: [], empty: [] });
});

const LATER = "2033-01";
/** A year, or two, of months, all with something but `empty`. */
const inYear = (...empty: string[]) => ({ months: monthsOf({ from: "2031-01-01", to: "2031-12-31" }), empty });
const inTwo = (...empty: string[]) => ({ months: monthsOf({ from: "2030-01-01", to: "2031-12-31" }), empty });

test("the quiet line: the months with nothing, six named at most", () => {
  assert.equal(emptyWords(inYear(), LATER), null);
  assert.equal(emptyWords(inYear("2031-04"), LATER), "Mês sem nada: abril.");
  assert.equal(emptyWords(inYear("2031-04", "2031-09"), LATER), "Meses sem nada: abril e setembro.");
  assert.equal(emptyWords(inTwo("2031-04"), LATER), "Mês sem nada: abril de 2031.");
  assert.equal(emptyWords(inTwo("2030-11", "2030-12", "2031-02"), LATER), "Meses sem nada: novembro e dezembro de 2030 e fevereiro de 2031.");
  const six = ["2031-01", "2031-02", "2031-04", "2031-05", "2031-07", "2031-08"];
  assert.equal(emptyWords(inTwo(...six), LATER), "Meses sem nada: janeiro, fevereiro, abril, maio, julho e agosto de 2031.");
  assert.equal(emptyWords(inTwo(...six, "2031-10"), LATER), "Meses sem nada: janeiro, fevereiro, abril, maio, julho e agosto de 2031 e mais 1.");
  assert.equal(emptyWords(inTwo(...six, "2031-10", "2031-11", "2031-12"), LATER), "Meses sem nada: janeiro, fevereiro, abril, maio, julho e agosto de 2031 e mais 3.");
});

test("the current month is not over: it is told by itself, after the others", () => {
  assert.equal(emptyWords(inYear("2031-12"), "2031-12"), "Dezembro ainda sem nada.");
  assert.equal(emptyWords(inYear("2031-04", "2031-12"), "2031-12"), "Mês sem nada: abril. Dezembro ainda sem nada.");
});

test("nothing is told when the months with nothing are not fewer than the others", () => {
  const of = (n: number, empty: string[]) => ({ months: inYear().months.slice(0, n), empty });
  assert.equal(emptyWords(of(4, ["2031-02", "2031-03"]), LATER), null);
  assert.equal(emptyWords(of(5, ["2031-02", "2031-03"]), LATER), "Meses sem nada: fevereiro e março.");
  // The current one counts among them.
  assert.equal(emptyWords(of(4, ["2031-02", "2031-04"]), "2031-04"), null);
  assert.equal(emptyWords(of(2, ["2031-02"]), "2031-02"), null);
});

test("a month with nothing says something only of one thing of one kind", () => {
  const expense: Asked = { ...NOTHING, kind: "expense" };
  assert.deepEqual([NOTHING, expense, { ...expense, method: "pix" as const }, { ...NOTHING, query: "abc" }, { ...NOTHING, description: "Curso" }].map(isolates), [false, false, false, false, false]);
  assert.deepEqual([{ ...expense, query: "abc" }, { ...expense, description: "Curso" }, { ...NOTHING, category: categories[1] }, { ...NOTHING, payer: "Fulana" }, { ...NOTHING, kind: "income" as const, payer: "" }].map(isolates), [true, true, true, true, true]);
});

test("every month of the period is there, with nothing in the ones that have no row", () => {
  assert.deepEqual(everyOne([{ label: "2031-02", total: 10.5, items: 2 }], { from: "2031-01-10", to: "2031-03-04" }), [
    { month: "2031-01", name: "janeiro de 2031", total: 0, items: 0 },
    { month: "2031-02", name: "fevereiro de 2031", total: 10.5, items: 2 },
    { month: "2031-03", name: "março de 2031", total: 0, items: 0 },
  ]);
});

test("a month of the chart in the list: whole, or the part that is in the period", () => {
  const p = { from: "2031-01-20", to: "2031-03-04" };
  assert.deepEqual(["2031-01", "2031-02", "2031-03"].map((m) => partOf(m, p)), [{ from: "2031-01-20", to: "2031-01-31" }, { from: "2031-02-01", to: "2031-02-28" }, { from: "2031-03-01", to: "2031-03-04" }]);
});

test("Agrupado: what is offered for each set of chips, the first one shown", () => {
  const income: Asked = { ...NOTHING, kind: "income" };
  const expense: Asked = { ...NOTHING, kind: "expense" };
  assert.deepEqual(groupsOf(NOTHING), ["categoria", "descricao"]);
  assert.deepEqual(groupsOf({ ...NOTHING, query: "abc", method: "pix" }), ["categoria", "descricao"]);
  assert.deepEqual(groupsOf(expense), ["categoria", "descricao"]);
  assert.deepEqual(groupsOf({ ...expense, category: categories[1] }), ["descricao"]);
  assert.deepEqual(groupsOf({ ...expense, description: "Curso" }), ["categoria"]);
  assert.deepEqual(groupsOf({ ...expense, description: "Curso", category: categories[1] }), []);
  assert.deepEqual(groupsOf(income), ["quem", "descricao", "categoria"]);
  assert.deepEqual(groupsOf({ ...income, payer: "" }), ["descricao", "categoria"]);
  assert.deepEqual(groupsOf({ ...income, payer: "Fulana", description: "Curso" }), ["categoria"]);
  assert.deepEqual(groupsOf(every), []);
});

test("Agrupado: a category that has subcategories is seen by them first, until one is chosen", () => {
  assert.deepEqual(groupsOf(garden), ["subcategoria", "descricao"]);
  assert.deepEqual(groupsOf({ ...garden, description: "Terra" }), ["subcategoria"]);
  assert.deepEqual([groupsOf(seedlings), groupsOf(unsorted)], [["descricao"], ["descricao"]]);
  assert.deepEqual(groupsOf({ ...NOTHING, category: { ...categories[0], subcategories: [{ id: "s3", name: "Particulares" }] } }), ["subcategoria", "quem", "descricao"]);
  const at = "/financas/lancamentos?mes=2031-03&tipo=expense&categoria=c";
  assert.equal(pressed(month, NOTHING, { kind: "expense", category: categories[2] }), `${at}&visao=grupos`);
  assert.equal(pressed(month, garden, { kind: "expense", subcategory: seedlings.subcategory }), `${at}&subcategoria=s1&visao=grupos`);
  assert.equal(pressed(month, garden, { kind: "expense", subcategory: NONE }), `${at}&subcategoria=%28nenhuma%29&visao=grupos`);
  assert.equal(pressed(month, unsorted, { kind: "expense", description: "Terra" }), `${at}&subcategoria=%28nenhuma%29&descricao=Terra`);
});

test("Agrupado: a press keeps only that row and its kind, and goes on to the next thing, or to the list after the last", () => {
  const at = "/financas/lancamentos?mes=2031-03";
  assert.equal(pressed(month, NOTHING, { kind: "expense", category: categories[1] }), `${at}&tipo=expense&categoria=b&visao=grupos`);
  assert.equal(pressed(month, { ...NOTHING, kind: "expense", category: categories[1], query: "abc" }, { kind: "expense", description: "Curso" }), `${at}&tipo=expense&categoria=b&descricao=Curso&q=abc`);
  assert.equal(pressed(month, { ...NOTHING, kind: "income" }, { kind: "income", payer: "Fulana" }), `${at}&tipo=income&de=Fulana&visao=grupos`);
  assert.equal(pressed(month, { ...NOTHING, kind: "income" }, { kind: "income", payer: "" }), `${at}&tipo=income&de=%28nenhum%29&visao=grupos`);
  assert.equal(pressed(month, { ...NOTHING, kind: "income", payer: "Fulana", description: "Curso" }, { kind: "income", category: categories[0] }), `${at}&tipo=income&categoria=a&de=Fulana&descricao=Curso`);
});

test("with no kind chosen, the months are of the one kind that has something, or of both", () => {
  const month = (expense: number, income: number) => ({ expense, income });
  assert.equal(onlyKind([month(0, 0), month(4, 0)]), "expense");
  assert.equal(onlyKind([month(0, 2), month(0, 0)]), "income");
  assert.equal(onlyKind([month(3, 0), month(0, 1)]), null);
  assert.equal(onlyKind([month(0, 0)]), null);
  assert.equal(onlyKind([]), null);
});

test("where an answer leads: one month, what was asked for when it is one thing, and the order of its list", () => {
  const read = (month: string | null, asked = {}) => ({ month, asked });
  assert.equal(chipOf([]), null);
  assert.equal(chipOf([read(null, { q: "x" })]), null);
  assert.equal(chipOf([read("2031-03"), read("2031-04")]), null);
  assert.deepEqual(chipOf([read("2031-03", { tipo: "expense" })]), { month: "2031-03", asked: { tipo: "expense" } });
  assert.deepEqual(chipOf([read("2031-03", { tipo: "expense" }), read("2031-03", { q: "x" })]), { month: "2031-03" });
  const largest = read("2031-03", { tipo: "expense", ordem: "largest" });
  assert.deepEqual(chipOf([largest]), { month: "2031-03", asked: { tipo: "expense", ordem: "largest" } });
  // The figure and the list of the same thing: the order is that of the list.
  assert.deepEqual(chipOf([read("2031-03", { tipo: "expense" }), largest]), { month: "2031-03", asked: { tipo: "expense", ordem: "largest" } });
  assert.deepEqual(chipOf([largest, read("2031-03", { tipo: "expense", ordem: "smallest" })]), { month: "2031-03", asked: { tipo: "expense" } });
  assert.deepEqual(chipOf([largest, read("2031-03", { q: "x", ordem: "largest" })]), { month: "2031-03" });
  assert.equal(monthHref("2031-03", { ordem: "smallest" }), "/financas/lancamentos?mes=2031-03&ordem=smallest");
});
