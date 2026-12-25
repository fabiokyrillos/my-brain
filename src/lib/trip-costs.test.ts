// The words, the days and the one subtraction of "Custos", on invented trips. Run: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { NONE } from "./subcategories.ts";
import { addedWords, chosenRow, datedDay, daysBefore, eachText, idOfRow, ofRow, ofTotal, outWords, paidText, purchaseDay, subcategoriesOf, toCome } from "./trip-costs.ts";

const trip = (trip_id: string, starts_on: string | null, ends_on = starts_on) => ({ trip_id, starts_on, ends_on });

test("what is still to come due is made in cents, and is never below zero", () => {
  assert.equal(toCome({ total: 1000.3, paid: 999.9 }), 0.4);
  assert.equal(toCome({ total: 70.07, paid: 70.07 }), 0);
  assert.equal(toCome({ total: 10, paid: 12 }), 0);
});

test("instalments in words", () => {
  assert.equal(eachText({ installments: 1, each: null }), null);
  assert.equal(eachText({ installments: 3, each: 1250.5 }), "3x de R$ 1.250,50");
  assert.equal(eachText({ installments: 3, each: null }), "3 parcelas");
  assert.deepEqual([0, 1, 2].map(paidText), ["nenhuma paga", "1 paga", "2 pagas"]);
});

test("the day has its year when it is not the trip's", () => {
  const may = { starts_on: "2031-05-03", ends_on: "2031-05-09" };
  assert.equal(purchaseDay("2031-05-04", may), "4 mai");
  assert.equal(purchaseDay("2031-01-20", may), "20 jan");
  assert.equal(purchaseDay("2030-11-20", may), "20 nov 2030");
  assert.equal(purchaseDay("2032-01-02", may), "2 jan 2032");
  assert.equal(purchaseDay("2031-05-04", { starts_on: null, ends_on: null }), "4 mai 2031");
  assert.equal(datedDay("2031-05-04"), "4 mai 2031");
});

test("over New Year, only a day of the trip goes without its year", () => {
  const newYear = { starts_on: "2030-12-28", ends_on: "2031-01-04" };
  assert.equal(purchaseDay("2031-01-02", newYear), "2 jan");
  assert.equal(purchaseDay("2030-12-30", newYear), "30 dez");
  assert.equal(purchaseDay("2030-01-02", newYear), "2 jan 2030");
  assert.equal(purchaseDay("2031-11-02", newYear), "2 nov 2031");
});

test("before this trip: from the day after the one before it ended, to its last day", () => {
  const trips = [trip("a", "2031-02-01", "2031-02-10"), trip("b", "2031-05-03", "2031-05-09"), trip("c", "2031-08-01", "2031-08-02"), trip("d", null)];
  assert.deepEqual(daysBefore(trips[1], trips), { from: "2031-02-11", to: "2031-05-09" });
  assert.deepEqual(daysBefore(trips[2], trips), { from: "2031-05-10", to: "2031-08-02" });
});

test("with no trip before it, twelve months; with no dates, nothing", () => {
  const first = trip("a", "2032-02-29", "2032-03-04");
  assert.deepEqual(daysBefore(first, [first, trip("b", "2032-06-01")]), { from: "2031-02-28", to: "2032-03-04" });
  assert.equal(daysBefore(trip("d", null), [first]), null);
});

test("a trip that begins on the day another ends begins its days there; one that overlaps is not before it", () => {
  const a = trip("a", "2031-05-01", "2031-05-05");
  assert.deepEqual(daysBefore(trip("b", "2031-05-05", "2031-05-08"), [a]), { from: "2031-05-05", to: "2031-05-08" });
  assert.deepEqual(daysBefore(trip("b", "2031-05-03", "2031-05-08"), [a]), { from: "2030-05-03", to: "2031-05-08" });
});

test("what the page says after adding", () => {
  assert.equal(addedWords({ added: 1, already: 0, left: 0 }), "1 compra adicionada");
  assert.equal(addedWords({ added: 3, already: 1, left: 0 }), "3 compras adicionadas");
  assert.equal(addedWords({ added: 0, already: 2, left: 0 }), "Já estava tudo na viagem");
  assert.equal(addedWords({ added: 2, already: 0, left: 1 }), "2 compras adicionadas. 1 não entrou: já é de outra viagem, ou não existe mais");
  assert.equal(addedWords({ added: 0, already: 0, left: 2 }), "2 não entraram: já são de outra viagem, ou não existem mais");
});

test("what the page says after taking one out: its date may give it to another trip", () => {
  assert.equal(outWords(null), "Compra tirada da viagem");
  assert.equal(outWords({ trip_id: null, how: null }), "Compra tirada da viagem");
  assert.equal(outWords({ trip_id: null, how: "none" }), "Compra tirada da viagem");
  assert.equal(outWords({ trip_id: "b", how: "dates" }), "Tirada desta viagem. Pelas datas, é de outra");
  assert.equal(outWords({ trip_id: "b", how: "linked" }), "Compra tirada da viagem");
});

const [boats, tents] = [{ id: "s-boats", name: "Barcos" }, { id: "s-tents", name: "Barracas" }];
const bought = (transaction_id: string, plan_id: string | null = null) => ({ transaction_id, plan_id });
const part = (id: string, subcategories: typeof boats, installment_plan_id: string | null = null) => ({ id, installment_plan_id, subcategories });
/** One of each kind: in one payment, in instalments of one subcategory, of two, and two with none. */
const all = [bought("one"), bought("same", "p-same"), bought("mixed", "p-mixed"), bought("none"), bought("bare", "p-bare")];
const of = subcategoriesOf(all, [part("one", boats), part("same", boats, "p-same"), part("same-2", boats, "p-same"), part("mixed-2", tents, "p-mixed"), part("mixed-3", boats, "p-mixed")]);
const line = (label: string, items: number) => ({ label, total: 10 * items, items });
const rows = [line("Barcos", 2), line("Barracas", 1), line("", 2)];

test("the subcategory of a purchase in instalments is the first that one of them has", () => {
  assert.deepEqual([...of].map(([id, s]) => [id, s.name]), [["one", "Barcos"], ["same", "Barcos"], ["mixed", "Barracas"]]);
});

test("a row keeps the purchases of its subcategory, in their order, and no other", () => {
  const kept = (row: (typeof rows)[number] | null) => ofRow(all, row, of).map((p) => p.transaction_id);
  assert.deepEqual(kept(rows[0]), ["one", "same"]);
  assert.deepEqual(kept(rows[1]), ["mixed"]);
  assert.deepEqual(kept(rows[2]), ["none", "bare"]);
  assert.deepEqual(kept(null), all.map((p) => p.transaction_id));
});

test("an address names a row by the id of its subcategory", () => {
  assert.deepEqual(rows.map((r) => idOfRow(r, of)), [boats.id, tents.id, NONE.id]);
  for (const r of rows) assert.equal(chosenRow(idOfRow(r, of)!, rows, of), r);
});

test("an address that names nothing the trip has shows every purchase", () => {
  for (const asked of ["", "s-gone", "Barcos", "(outra)"]) assert.equal(chosenRow(asked, rows, of), null);
  assert.equal(chosenRow(NONE.id, rows.slice(0, 2), of), null);
  assert.equal(chosenRow(tents.id, [rows[0], rows[2]], of), null);
});

test("with one row there is nothing to choose", () => {
  assert.equal(chosenRow(boats.id, [line("Barcos", 3)], of), null);
  assert.equal(chosenRow(NONE.id, [], of), null);
});

test("beside the title: how many, and how many of all while a row is chosen", () => {
  assert.equal(ofTotal(5, null), "5 compras");
  assert.equal(ofTotal(1, null), "1 compra");
  assert.equal(ofTotal(5, rows[0]), "2 de 5");
});

test("two subcategories of one name, of two categories, are one row, and the id of either leads to it", () => {
  const both = subcategoriesOf([bought("one"), bought("two")], [part("one", boats), part("two", { id: "s-other", name: "Barcos" })]);
  const its = [line("Barcos", 2), line("", 1)];
  for (const id of [boats.id, "s-other"]) assert.equal(chosenRow(id, its, both), its[0]);
  assert.equal(ofRow([bought("one"), bought("two")], its[0], both).length, 2);
});
