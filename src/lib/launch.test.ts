// What custom fills in "Novo lançamento", and the words of its form, on invented names. Run: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { type Filled, type Said, type Suggestion, amountIs, brings, byCustom, byHand, categoryRow, cutAt, detailsLine, enough, launchWords, oneName, otherKind, payerRow, timesOf } from "./launch.ts";

const nothing: Filled = { categoryId: "", subcategoryId: "", method: "", bank: "", counterparty: "" };
const padaria: Suggestion = { name: "Padaria Trigo Novo", category_id: "mercado", subcategory_id: "padaria", payment_method: "credit_card", bank: "Banco Ipê", counterparty: null };
const feira: Suggestion = { name: "Feira", category_id: "mercado", subcategory_id: null, payment_method: "pix", bank: null, counterparty: null };
const cinema: Suggestion = { name: "Cinema", category_id: "lazer", subcategory_id: "filmes", payment_method: "credit_card", bank: "Banco Aurora", counterparty: null };
const projeto: Suggestion = { name: "Projeto", category_id: "trabalho", subcategory_id: null, payment_method: null, bank: null, counterparty: "Instituto Aurora" };
const all = () => true;
const start = (filled: Partial<Filled> = {}, said: Said = {}) => ({ filled: { ...nothing, ...filled }, said });
const plain = (s: string) => s.replaceAll("\u00a0", " ");

test("a known name fills in all that is empty, and another one changes only what custom had filled", () => {
  const one = byCustom(start(), padaria, "expense", all);
  assert.deepEqual(one.filled, { categoryId: "mercado", subcategoryId: "padaria", method: "credit_card", bank: "Banco Ipê", counterparty: "" });
  assert.deepEqual(Object.entries(one.said).filter(([, by]) => by).map(([key]) => key), ["categoryId", "subcategoryId", "method", "bank"]);
  assert.deepEqual(byCustom(one, cinema, "expense", all).filled, { categoryId: "lazer", subcategoryId: "filmes", method: "credit_card", bank: "Banco Aurora", counterparty: "" });
  // What the second name does not say goes with the first.
  assert.deepEqual(byCustom(one, feira, "expense", all).filled, { ...nothing, categoryId: "mercado", method: "pix" });
  assert.deepEqual(byCustom(one, { ...feira, category_id: null, payment_method: null }, "expense", all).filled, nothing);
});

test("what the person chose is never changed, before a name or after it", () => {
  const before = byHand(start(), { categoryId: "casa" });
  const named = byCustom(before, padaria, "expense", all);
  assert.deepEqual(named.filled, { categoryId: "casa", subcategoryId: "", method: "credit_card", bank: "Banco Ipê", counterparty: "" });
  const after = byHand(byCustom(start(), padaria, "expense", all), { method: "pix" });
  assert.equal(byCustom(after, cinema, "expense", all).filled.method, "pix");
  assert.equal(byCustom(after, cinema, "expense", all).filled.categoryId, "lazer");
  // The same category by hand: what is empty under it is filled, and it is still theirs.
  const same = byCustom(byHand(start(), { categoryId: "mercado" }), padaria, "expense", all);
  assert.deepEqual([same.filled.subcategoryId, same.said.subcategoryId, same.said.categoryId], ["padaria", "custom", "hand"]);
});

test("a choice to leave it empty is a choice, and what a choice leans on is the person's too", () => {
  const none = byHand(byCustom(start(), padaria, "expense", all), { bank: "" });
  assert.deepEqual([byCustom(none, cinema, "expense", all).filled.bank, byCustom(none, feira, "expense", all).filled.method], ["", "credit_card"]);
  const sub = byHand(byCustom(start(), padaria, "expense", all), { subcategoryId: "" });
  assert.deepEqual([byCustom(sub, cinema, "expense", all).filled.categoryId, byCustom(sub, cinema, "expense", all).filled.subcategoryId], ["mercado", ""]);
});

test("another category lets go of the subcategory, and the same one keeps it", () => {
  const one = byCustom(start(), padaria, "expense", all);
  assert.deepEqual([byHand(one, { categoryId: "lazer" }).filled.subcategoryId, byHand(one, { categoryId: "mercado" }).filled.subcategoryId], ["", "padaria"]);
  assert.equal(byHand(one, { categoryId: "lazer" }).said.subcategoryId, undefined);
});

test("what the form began with stays, as in a copy, and a category that the form does not have is not filled", () => {
  const copy = start({ categoryId: "casa", method: "pix" });
  assert.deepEqual(byCustom(copy, padaria, "expense", all).filled, { ...nothing, categoryId: "casa", method: "pix" });
  assert.deepEqual(byCustom(start(), padaria, "expense", () => false).filled, { ...nothing, method: "credit_card", bank: "Banco Ipê" });
});

test("an income has a payer and no bank, an expense no payer", () => {
  assert.deepEqual(byCustom(start(), projeto, "income", all).filled, { ...nothing, categoryId: "trabalho", counterparty: "Instituto Aurora" });
  assert.equal(byCustom(start(), projeto, "expense", all).filled.counterparty, "");
  assert.equal(byCustom(start(), padaria, "income", all).filled.bank, "");
});

test("the other kind takes away what custom had filled, and leaves what the person chose", () => {
  const one = byCustom(start(), padaria, "expense", all);
  assert.deepEqual(otherKind(one, "", "").filled, nothing);
  assert.deepEqual(otherKind(byHand(one, { method: "pix" }), "", "").filled, { ...nothing, method: "pix" });
  assert.equal(otherKind(one, "casa", "").filled.categoryId, "casa");
  assert.equal(byCustom(otherKind(one, "casa", ""), padaria, "expense", all).filled.categoryId, "casa");
});

test("the row of categories: the five most used, the chosen one first, and the rest behind", () => {
  const list = ["a", "b", "c", "d", "e", "f", "g"].map((id) => ({ id }));
  const ids = ({ row, rest }: ReturnType<typeof categoryRow<{ id: string }>>) => [row, rest].map((some) => some.map((c) => c.id).join(""));
  assert.deepEqual(ids(categoryRow(list, ["g", "c", "x"], "")), ["gcabd", "ef"]);
  assert.deepEqual(ids(categoryRow(list, ["g", "c", "x"], "a")), ["agcbd", "ef"]);
  assert.deepEqual(ids(categoryRow(list, ["g", "c", "x"], "f")), ["fgcabd", "e"]);
  assert.deepEqual(ids(categoryRow(list, [], "")), ["abcde", "fg"]);
  assert.deepEqual(ids(categoryRow(list.slice(0, 3), [], "")), ["abc", ""]);
  assert.deepEqual(ids(categoryRow([], ["a"], "a")), ["", ""]);
});

test("what a name brings, in words", () => {
  assert.equal(brings(padaria, "expense", "Mercado"), "Mercado · Cartão Banco Ipê");
  assert.equal(brings({ ...padaria, bank: null }, "expense", "Mercado"), "Mercado · Cartão");
  assert.equal(brings(feira, "expense", undefined), "PIX");
  assert.equal(brings(projeto, "income", "Trabalho"), "Trabalho · Instituto Aurora");
  assert.equal(brings({ ...projeto, counterparty: null }, "income", undefined), "");
});

test("where what was typed is in a name", () => {
  assert.deepEqual(cutAt("Pão de Açúcar", "acu"), ["Pão de ", "Açú", "car"]);
  assert.deepEqual(cutAt("Padaria", " PAD "), ["", "Pad", "aria"]);
  assert.deepEqual(cutAt("Café 100%", "0%"), ["Café 10", "0%", ""]);
  assert.deepEqual(cutAt("Feira", "xyz"), ["Feira", "", ""]);
  assert.deepEqual(cutAt("Feira", ""), ["Feira", "", ""]);
  assert.ok(oneName(" CAFÉ da praça ", "cafe da Praca") && !oneName("Café", "Café 2"));
  assert.ok(enough("ab") && !enough(" a ") && !enough(""));
});

test("what the button does", () => {
  assert.deepEqual(["", "0", "abc", "-5", "1.200", "38,90", "1200"].map((a) => plain(launchWords(a, null))), ["Lançar", "Lançar", "Lançar", "Lançar", "Lançar", "Lançar R$ 38,90", "Lançar R$ 1.200,00"]);
  assert.deepEqual([launchWords("1200", 10), launchWords("", 10)], ["Lançar em 10x", "Lançar"]);
  assert.deepEqual([plain(amountIs("1.200,00")), amountIs("")], ["R$ 1.200,00 é", "O valor é"]);
  assert.deepEqual(["2", "48", "1", "49", "", "2,5", "-3", "10"].map(timesOf), [2, 48, null, null, null, null, null, 10]);
});

test("the line of the details: what is filled in, or what is there", () => {
  const none = { kind: "expense" as const, method: "", split: false, subcategory: "", bank: "", repeat: "" };
  assert.equal(detailsLine(none), "Subcategoria e repetir");
  assert.equal(detailsLine({ ...none, method: "credit_card" }), "Subcategoria, banco e repetir");
  assert.equal(detailsLine({ ...none, method: "credit_card", split: true }), "Subcategoria e banco");
  assert.equal(detailsLine({ ...none, kind: "income" }), "Subcategoria, forma e repetir");
  assert.equal(detailsLine({ ...none, method: "credit_card", bank: "Banco Ipê", subcategory: "Padaria" }), "Padaria · Banco Ipê");
  // A bank is of a card, and nothing is repeated in instalments.
  assert.equal(detailsLine({ ...none, method: "pix", bank: "Banco Ipê" }), "Subcategoria e repetir");
  assert.equal(detailsLine({ ...none, repeat: "2031-07" }), "Todo mês até julho de 2031");
  assert.equal(detailsLine({ ...none, method: "credit_card", split: true, repeat: "2031-07" }), "Subcategoria e banco");
  assert.equal(detailsLine({ ...none, kind: "income", method: "pix" }), "PIX");
});

test("the payers: the last ones, and the chosen one before them", () => {
  assert.deepEqual(payerRow(["Rute", "Instituto"], ""), ["Rute", "Instituto"]);
  assert.deepEqual(payerRow(["Rute", "Instituto"], "Instituto"), ["Instituto", "Rute"]);
  assert.deepEqual(payerRow(["Rute"], "Outro"), ["Outro", "Rute"]);
});
