import assert from "node:assert/strict";
import { test } from "node:test";
import type { Category, Plan } from "./finance.ts";
import { type Known, type ReviewRow, beforeWords, beganWords, blocksOf, countsWords, nothingWords, readYear, tripsOf, untilWords, wayOf, wordsOf, yearHref, yearOf, yearsOf } from "./year-review.ts";

const row = (part: ReviewRow["part"], rest: Partial<ReviewRow> = {}): ReviewRow => ({ part, place: 1, label: null, amount: 1234.5, items: 3, day: null, ...rest });
const plain = (s: string) => s.replaceAll("\u00a0", " ");
const TODAY = "2031-05-09";
const plan = (rest: Partial<Plan>) => ({ first_on: "2030-11-30", paid: 1, remaining: 3, last_on: "2031-02-28", ...rest }) as Plan;
const category = (id: string, kind: Category["kind"], name: string): Category => ({ id, kind, name, is_active: true, subcategories: [] });
const known: Known = { year: 2030, categories: [category("c1", "income", "Festa"), category("c2", "expense", "Festa")], plans: [], trips: new Map([[1, "t1"]]) };
const search = (way: string | undefined) => Object.fromEntries(new URL(way ?? "", "http://a").searchParams);

test("the year of an address", () => {
  assert.equal(readYear("2029", TODAY), 2029);
  assert.equal(readYear("2031", TODAY), 2031);
  for (const asked of ["", "abcd", "2032", "9999", "0001", "1899", "20290", "-203", "2029.5"]) assert.equal(readYear(asked, TODAY), 2031);
  assert.equal(yearHref(2029), "/nos?ver=retrospectiva&ano=2029");
  assert.deepEqual(yearOf([2029, 2029]), { year: 2029 });
  for (const read of [[], [2029, 2030]]) assert.equal(yearOf(read), null);
});

test("the years offered: those with something and the current one, each once, the newest first, none to come", () => {
  assert.deepEqual(yearsOf([], TODAY), [2031]);
  assert.deepEqual(yearsOf([2027, 2030, 2027, 2032, 2030], TODAY), [2031, 2030, 2027]);
});

test("the two figures of a year", () => {
  assert.deepEqual(wordsOf(row("spent")), { name: "Gasto no ano", made: "em 3 lançamentos", amount: "R$ 1.234,50" });
  assert.deepEqual(wordsOf(row("received", { items: 1 })), { name: "Recebido no ano", made: "em 1 lançamento", amount: "+R$ 1.234,50" });
  assert.equal(wordsOf(row("spent", { items: 1234 })).made, "em 1.234 lançamentos");
  assert.equal(wayOf(row("spent"), known), undefined);
  assert.equal(plain(beforeWords(row("spent_before"), 2030)), "Em 2029, o gasto do ano inteiro foi R$ 1.234,50.");
});

test("the months and the day that stand out, and the transactions each opens", () => {
  const high = row("month_high", { label: "2030-02", day: "2030-02-01" });
  assert.deepEqual(wordsOf(high), { name: "Mês mais caro", made: "fevereiro · 3 lançamentos", amount: "R$ 1.234,50" });
  assert.equal(wayOf(high, known), "/financas/lancamentos?mes=2030-02&tipo=expense");
  assert.equal(wordsOf(row("month_low", { label: "2030-03", items: 1 })).name, "Mês mais leve");
  assert.equal(wordsOf(row("month_low", { label: "2030-03", items: 1 })).made, "março · 1 lançamento");
  const day = row("day_high", { day: "2030-04-01" });
  assert.deepEqual(wordsOf(day), { name: "Dia mais caro", made: "1 de abril · 3 lançamentos", amount: "R$ 1.234,50" });
  assert.equal(wayOf(day, known), "/financas/lancamentos?inicio=2030-04-01&fim=2030-04-01&tipo=expense");
});

test("where it went: a category of the expenses", () => {
  const r = row("category", { label: "Festa" });
  assert.deepEqual(wordsOf(r), { name: "Festa", made: "3 lançamentos", amount: "R$ 1.234,50" });
  assert.equal(wordsOf(row("category", { label: "Festa", items: 1 })).made, "1 lançamento");
  assert.equal(wayOf(r, known), "/financas/lancamentos?inicio=2030-01-01&fim=2030-12-31&tipo=expense&categoria=c2");
  assert.equal(wayOf(row("category", { label: "Outra" }), known), undefined);
});

test("where they bought most: the description in the search, with no space around it", () => {
  const r = row("place", { label: " Banca & Cia " });
  assert.deepEqual(wordsOf(r), { name: "Banca & Cia", made: "3 compras", amount: "R$ 1.234,50" });
  assert.equal(wordsOf(row("place", { label: "Banca", items: 1 })).made, "1 compra");
  assert.deepEqual(search(wayOf(r, known)), { inicio: "2030-01-01", fim: "2030-12-31", tipo: "expense", q: "Banca & Cia" });
});

test("the largest purchases: at once or in instalments, and from the first day to the last one", () => {
  const once = row("purchase", { label: "Sofá", items: 1, day: "2030-02-01" });
  assert.deepEqual(wordsOf(once), { name: "Sofá", made: "de uma vez · 1 de fevereiro", amount: "R$ 1.234,50" });
  assert.deepEqual(search(wayOf(once, known)), { inicio: "2030-02-01", fim: "2030-02-01", tipo: "expense", q: "Sofá" });
  const parts = row("purchase", { label: "Sofá", items: 4, day: "2030-11-30" });
  assert.equal(wordsOf(parts).made, "em 4 vezes · começou em 30 de novembro");
  // The end is that of the purchase of that day in as many times; the last one of two; without any, the month of the last instalment.
  const end = (plans: Plan[]) => search(wayOf(parts, { ...known, plans })).fim;
  assert.equal(end([plan({}), plan({ paid: 2, last_on: "2031-04-30" }), plan({ first_on: "2030-11-29", last_on: "2031-05-29" })]), "2031-02-28");
  assert.equal(end([plan({}), plan({ last_on: "2031-03-02" })]), "2031-03-02");
  assert.equal(end([]), "2031-02-28");
});

test("who paid: the incomes of that payer", () => {
  const r = row("payer", { label: "Ateliê" });
  assert.deepEqual(wordsOf(r), { name: "Ateliê", made: "3 recebimentos", amount: "+R$ 1.234,50" });
  assert.equal(wordsOf(row("payer", { label: "Ateliê", items: 1 })).made, "1 recebimento");
  assert.deepEqual(search(wayOf(r, known)), { inicio: "2030-01-01", fim: "2030-12-31", tipo: "income", de: "Ateliê" });
});

test("the trips: the words, the count beside the title, and the Custos of each", () => {
  const r = row("trip", { label: "Serra", day: "2030-07-20" });
  assert.deepEqual(wordsOf(r), { name: "Serra", made: "começou em 20 de julho · 3 compras", amount: "R$ 1.234,50" });
  assert.equal(wordsOf(row("trip", { label: "Serra", day: "2030-07-20", items: 1 })).made, "começou em 20 de julho · 1 compra");
  assert.equal(wayOf(r, known), "/nos?ver=viagens&viagem=t1&aba=custos");
  assert.equal(wayOf({ ...r, place: 2 }, known), undefined);
  assert.equal(plain(beganWords(row("trips", { items: 2 }), [r])), "2 viagens · R$ 1.234,50");
  assert.equal(beganWords(row("trips", { items: 1, amount: 0 }), []), "1 viagem");
});

test("the trip of each row: its name, first day and cost, and of two the same, by id", () => {
  const trips = [["t3", "Serra"], ["t1", "Serra"], ["t2", "Serra"], ["t4", "Praia"]].map(([trip_id, title]) => ({ trip_id, title, starts_on: "2030-07-20" }));
  const spend = new Map([["t1", { total: 90, purchases: 3 }], ["t2", { total: 1234.5, purchases: 3 }], ["t3", { total: 1234.5, purchases: 3 }], ["t4", { total: 1234.5, purchases: 3 }]]);
  const of = (place: number, label: string, day = "2030-07-20") => row("trip", { place, label, day });
  assert.deepEqual([...tripsOf([of(1, "Serra"), of(2, "Serra"), of(3, "Praia"), of(4, "Praia"), of(5, "Serra", "2030-07-21")], trips, spend)], [[1, "t2"], [2, "t3"], [3, "t4"]]);
});

test("what is left out", () => {
  assert.equal(blocksOf([]), null);
  assert.equal(blocksOf([row("spent", { amount: 0, items: 0 }), row("received", { amount: 0, items: 0 }), row("spent_before")]), null);
  const only = blocksOf([row("spent", { amount: 0, items: 0 }), row("received")]);
  assert.deepEqual(only?.figures.map((r) => r.part), ["received"]);
  assert.equal(only?.before, null);
  for (const list of [only?.months, only?.categories, only?.places, only?.purchases, only?.payers, only?.trips]) assert.deepEqual(list, []);
  assert.equal(only?.began, null);
  assert.equal(blocksOf([row("spent"), row("trips", { items: 0, amount: 0 })])?.began, null);
  const all = blocksOf([row("day_high"), row("month_low"), row("month_high"), row("spent_before"), row("received"), row("spent")]);
  assert.deepEqual(all?.figures.map((r) => r.part), ["spent", "received"]);
  assert.deepEqual(all?.months.map((r) => r.part), ["month_high", "month_low", "day_high"]);
  assert.ok(all?.before);
  assert.deepEqual(blocksOf([row("spent"), row("place", { place: 2 }), row("place", { place: 1 }), row("payer")])?.places.map((r) => r.place), [1, 2]);
});

test("the foot and the year with nothing", () => {
  assert.equal(untilWords(2031, TODAY), "Contado até hoje, 9 de maio.");
  assert.equal(untilWords(2030, TODAY), null);
  assert.equal(nothingWords(2029), "Nenhum lançamento em 2029.");
});

test("how many transactions a year is made of", () => {
  const [spent, received] = [row("spent", { items: 1204 }), row("received", { items: 1 })];
  assert.equal(countsWords([spent, received], 2030), "Em 2030: gasto em 1.204 lançamentos e recebido em 1 lançamento.");
  assert.equal(countsWords([received], 2030), "Em 2030: recebido em 1 lançamento.");
});
