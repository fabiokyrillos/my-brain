// What "Explorar" counts, says and keeps in its address, on invented months. Run: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { type Explored, chipsOf, countedMonths, emptyWords, everyExplored, exploreHref, exploredParams, exploredPeriod, readExplored } from "./explore.ts";
import { NOBODY, monthsOf } from "./finance.ts";

const rows = (...months: string[]) => months.map((label) => ({ label }));

test("the months counted: from the first that has something to the last day looked at", () => {
  assert.deepEqual(countedMonths(rows("2031-02", "2031-05"), "2031-06-30"), {
    months: ["2031-02", "2031-03", "2031-04", "2031-05", "2031-06"],
    empty: ["2031-03", "2031-04", "2031-06"],
  });
  assert.deepEqual(countedMonths(rows("2030-12", "2031-01"), "2031-01-05"), { months: ["2030-12", "2031-01"], empty: [] });
  assert.deepEqual(countedMonths([], "2031-06-30"), { months: [], empty: [] });
});

/** Two years of months, all with something but `empty`. */
const all = (...empty: string[]) => ({ months: monthsOf({ from: "2030-01-01", to: "2031-12-31" }), empty });
const LATER = "2033-01";

test("the months with nothing, in words", () => {
  assert.equal(emptyWords(all(), LATER), null);
  assert.equal(emptyWords(all("2031-04"), LATER), "Nada em abril de 2031.");
  assert.equal(emptyWords(all("2031-04", "2031-09"), LATER), "Nada em abril e setembro de 2031.");
  assert.equal(emptyWords(all("2030-11", "2030-12", "2031-02"), LATER), "Nada em novembro e dezembro de 2030 e em fevereiro de 2031.");
  const six = ["2031-01", "2031-02", "2031-04", "2031-05", "2031-07", "2031-08"];
  assert.equal(emptyWords(all(...six), LATER), "Nada em janeiro, fevereiro, abril, maio, julho e agosto de 2031.");
  assert.equal(emptyWords(all(...six, "2031-10"), LATER), "Nada em janeiro, fevereiro, abril, maio, julho e agosto de 2031 e em mais 1 mês.");
  assert.equal(emptyWords(all(...six, "2031-10", "2031-11"), LATER), "Nada em janeiro, fevereiro, abril, maio, julho e agosto de 2031 e em mais 2 meses.");
});

test("the current month is not over: it is told by itself, after the others", () => {
  assert.equal(emptyWords(all("2031-12"), "2031-12"), "Nada ainda em dezembro.");
  assert.equal(emptyWords(all("2031-04", "2031-12"), "2031-12"), "Nada em abril de 2031. Nada ainda em dezembro.");
});

test("nothing is told when the months with nothing are not fewer than the others", () => {
  const of = (n: number, empty: string[]) => ({ months: monthsOf({ from: "2031-01-01", to: "2031-12-31" }).slice(0, n), empty });
  assert.equal(emptyWords(of(4, ["2031-02", "2031-03"]), LATER), null);
  assert.equal(emptyWords(of(5, ["2031-02", "2031-03"]), LATER), "Nada em fevereiro e março de 2031.");
  // The current one counts among them.
  assert.equal(emptyWords(of(4, ["2031-02", "2031-04"]), "2031-04"), null);
  assert.equal(emptyWords(of(2, ["2031-02"]), "2031-02"), null);
});

test("every month of the period is there, with nothing in the ones that have no row", () => {
  assert.deepEqual(everyExplored([{ label: "2031-02", total: 10.5, items: 2 }], { from: "2031-01-10", to: "2031-03-04" }), [
    { month: "2031-01", name: "janeiro de 2031", total: 0, items: 0 },
    { month: "2031-02", name: "fevereiro de 2031", total: 10.5, items: 2 },
    { month: "2031-03", name: "março de 2031", total: 0, items: 0 },
  ]);
});

test("the period that comes from Finanças", () => {
  assert.deepEqual(exploredPeriod({ from: "2031-03-01", to: "2031-03-31" }), { from: "2030-04-01", to: "2031-03-31" });
  assert.deepEqual(exploredPeriod({ from: "2031-12-05", to: "2031-12-09" }), { from: "2031-01-01", to: "2031-12-31" });
  for (const p of [{ from: "2031-01-01", to: "2031-12-31" }, { from: "2031-01-20", to: "2031-02-10" }]) assert.deepEqual(exploredPeriod(p), p);
});

test("the way from Finanças: the filters, and the period by that rule", () => {
  const month = { from: "2031-03-01", to: "2031-03-31" };
  assert.equal(exploreHref(null, month), "/financas/explorar?inicio=2030-04-01&fim=2031-03-31");
  assert.equal(exploreHref({ kind: "expense", query: "a b" }, { from: "2031-01-01", to: "2031-12-31" }), "/financas/explorar?tipo=expense&q=a+b&inicio=2031-01-01&fim=2031-12-31");
  assert.equal(new URL(exploreHref({ kind: "income", payer: "" }, month), "http://x").searchParams.get("de"), NOBODY);
});

const categories = [
  { id: "a", kind: "income" as const, name: "Aulas", is_active: true },
  { id: "b", kind: "expense" as const, name: "Feira", is_active: true },
];
const read = (address: string) => {
  const params = new URLSearchParams(address);
  return readExplored((name) => params.get(name) ?? "", categories);
};
const every: Explored = { kind: "income", payer: "Fulana", description: "Curso", category: categories[0], method: "pix", query: "abc" };

test("the address: incomes by default, a category of its own kind, and a payer only of incomes", () => {
  assert.deepEqual(read(""), { kind: "income", payer: null, description: null, category: null, method: null, query: null });
  assert.equal(read("tipo=expense&de=Fulana&categoria=a").payer, null);
  assert.equal(read("tipo=expense&categoria=a").category, null);
  assert.equal(read("tipo=expense&categoria=b").category?.name, "Feira");
  assert.equal(read(`de=${NOBODY}`).payer, "");
  assert.deepEqual(read(new URLSearchParams(exploredParams(every)).toString()), every);
  assert.deepEqual(exploredParams({ kind: "income", payer: "" }), { tipo: "income", de: NOBODY });
});

test("the chips: one for each filter, and what is left without it", () => {
  const chips = chipsOf(every);
  assert.deepEqual(chips.map((c) => c.label), ["De: Fulana", "Curso", "Categoria: Aulas", "PIX", "Busca: abc"]);
  const keys = ["de", "descricao", "categoria", "forma", "q"];
  chips.forEach((c, i) => assert.deepEqual(Object.keys(c.without), ["tipo", ...keys.filter((_, k) => k !== i)]));
  assert.deepEqual(chipsOf({ ...every, payer: "", description: null, category: null, method: null, query: null }), [{ label: "Sem pagador", without: { tipo: "income" } }]);
  assert.deepEqual(chipsOf(read("tipo=expense")), []);
});
