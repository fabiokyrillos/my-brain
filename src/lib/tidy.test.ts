// The words of "Para arrumar" and what each choice sends to the change of many, on invented rows. Run: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { PART_KEYS, type TidyRow, choicesOf, countWords, leadWords, rowWords, sent, tidiedWords, twinWords } from "./tidy.ts";

const YEAR = "2031";
const plain = (s: string) => s.replace(/\u00a0/g, " ").replace(/\u2060/g, "");
const words = (r: TidyRow) => plain(rowWords(r, YEAR));
const lead = (r: TidyRow) => plain(leadWords(r, YEAR));

const spelling = (...ways: [string, string[]][]): TidyRow => ({ part: "spelling", key: null, kind: "expense", label: ways[0][0], items: ways.flatMap((w) => w[1]).length, ids: ways.flatMap((w) => w[1]), choices: ways.map(([description, ids]) => ({ description, items: ids.length, ids })) });
const category: TidyRow = {
  part: "category", key: "category:x", kind: "expense", label: "Teste", items: 6, ids: ["a", "b", "c", "d", "e", "f"],
  choices: [
    { category_id: "k1", category: "Primeira", items: 3, ids: ["a", "c", "e"] },
    { category_id: "k2", category: "Segunda", items: 2, ids: ["b", "d"] },
    { category_id: "k3", category: "Terceira", items: 1, ids: ["f"] },
  ],
};
const twins = (of: Partial<Extract<TidyRow, { part: "duplicate" }>> = {}): TidyRow => ({ part: "duplicate", key: "duplicate:x", kind: "expense", label: "Teste", items: 3, ids: ["a", "b", "c"], amount: 1234.5, day: "2031-03-01", choices: [], ...of });
const payer: TidyRow = { part: "payer", key: "payer:x", kind: "income", label: "Teste", items: 1, ids: ["a"], amount: 70 };
const subcategory: TidyRow = { part: "subcategory", key: "subcategory:x", kind: "expense", label: "Teste", items: 1300, ids: ["a", "b"], amount: 987654321.09, category_id: "k1", category: "Primeira" };

test("the parts, in the order of the function", () => assert.deepEqual(PART_KEYS, ["spelling", "category", "duplicate", "payer", "subcategory"]));

test("how many things ask to be put in order", () => assert.deepEqual([0, 1, 2, 1234].map(countWords), ["tudo em ordem", "1 item", "2 itens", "1.234 itens"]));

test("what stands under a row of each part", () => {
  assert.equal(words(spelling(["Um", ["a", "b"]], ["um", ["c"]])), "2 jeitos · 3 lançamentos");
  assert.equal(words(category), "Primeira 3 · Segunda 2 · Terceira 1");
  assert.equal(words(twins()), "3 iguais · 1 de março · R$ 1.234,50");
  assert.equal(words(twins({ day: "2030-12-31", amount: -8 })), "3 iguais · 31 de dezembro de 2030 · -R$ 8,00");
  assert.equal(words(payer), "1 lançamento · R$ 70,00");
  assert.equal(words(subcategory), "Primeira · 1.300 lançamentos · R$ 987.654.321,09");
});

test("what each dialog begins with", () => {
  assert.equal(lead(spelling(["Um", ["a", "b"]], ["um", ["c"]])), "Escolha como fica escrito nos 3 lançamentos.");
  assert.equal(lead(category), "Em qual categoria ficam os 6 lançamentos?");
  assert.equal(lead(twins()), "3 iguais em 1 de março, de R$ 1.234,50. Abra um deles para apagar.");
  assert.equal(lead(payer), words(payer));
});

test("one of the equal ones: its category, and how it was paid when that is known", () => {
  assert.equal(twinWords({ category: "Primeira", payment_method: "pix" }), "Primeira · PIX");
  assert.equal(twinWords({ category: "Primeira", payment_method: null }), "Primeira");
});

test("a spelling: the description chosen, to the transactions of the other ways", () => {
  const row = spelling(["Um", ["a", "b"]], ["um", ["c"]], ["UM", ["d"]]);
  assert.deepEqual(sent(row, "0"), { ids: ["c", "d"], ticked: { description: "Um" } });
  assert.deepEqual(sent(row, "1"), { ids: ["a", "b", "d"], ticked: { description: "um" } });
  assert.deepEqual(choicesOf(row), [{ name: "Um", items: 2, changes: 2 }, { name: "um", items: 1, changes: 3 }, { name: "UM", items: 1, changes: 3 }]);
});

test("a way with spaces around it loses them, and its own transactions change too", () => {
  const row = spelling([" Um ", ["a", "b"]], ["Um", ["c"]], ["um", ["d"]]);
  assert.deepEqual(sent(row, "0"), { ids: ["a", "b", "d"], ticked: { description: "Um" } });
  assert.deepEqual(sent(spelling(["Um  dois", ["a"]], ["Um dois", ["b"]]), "0"), { ids: ["b"], ticked: { description: "Um  dois" } }, "those inside are kept");
});

test("a category: the one chosen, to the transactions of the others", () => {
  assert.deepEqual(sent(category, "0"), { ids: ["b", "d", "f"], ticked: { category: "k1" } });
  assert.deepEqual(sent(category, "2"), { ids: ["a", "c", "e", "b", "d"], ticked: { category: "k3" } });
  assert.deepEqual(choicesOf(category).map((c) => c.changes), [3, 4, 5]);
});

test("who paid and a subcategory: to all of them", () => {
  assert.deepEqual(sent(payer, "  Alguém "), { ids: ["a"], ticked: { payer: "Alguém" } });
  assert.deepEqual(sent(subcategory, "s1"), { ids: ["a", "b"], ticked: { subcategory: "s1" } });
  assert.deepEqual(choicesOf(payer), []);
});

test("nothing chosen, or what is not there, sends nothing; equal ones never do", () => {
  for (const choice of ["", " ", "3", "-1", "x", "0.5"]) assert.equal(sent(category, choice), null, choice);
  for (const choice of ["", "  "]) assert.deepEqual([sent(payer, choice), sent(subcategory, choice)], [null, null]);
  assert.equal(sent(twins(), "0"), null);
});

test("what was done says how many were changed", () => assert.deepEqual([1, 2, 1500].map(tidiedWords), ["Arrumado: 1 lançamento.", "Arrumado: 2 lançamentos.", "Arrumado: 1.500 lançamentos."]));
