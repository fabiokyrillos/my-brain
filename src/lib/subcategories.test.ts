import assert from "node:assert/strict";
import { test } from "node:test";
import { findSubcategories, inOrder, isPoints, isTaken, matchSubcategory, usedWords } from "./subcategories.ts";

const all = ["Outros", "Tecidos", "Água", "Bebida", "Agulhas"].map((name, i) => ({ id: String(i), name }));

test("the subcategories stand by name, accents apart, and Outros is the last", () => {
  assert.deepEqual(inOrder(all).map((s) => s.name), ["Água", "Agulhas", "Bebida", "Tecidos", "Outros"]);
  assert.deepEqual(inOrder([]), []);
});

test("with nothing typed the field offers every one but the chosen, and nothing to create", () => {
  assert.deepEqual(findSubcategories(all, null, "").found, ["Água", "Agulhas", "Bebida", "Tecidos", "Outros"]);
  assert.deepEqual(findSubcategories(all, "Bebida", "  ").found, ["Água", "Agulhas", "Tecidos", "Outros"]);
  assert.equal(findSubcategories(all, null, "  ").fresh, null);
});

test("a text finds whatever the capitals and the accents, the ones that start with it first", () => {
  assert.deepEqual(findSubcategories(all, null, "AGU").found, ["Água", "Agulhas"]);
  assert.deepEqual(findSubcategories(all, null, "ecido").found, ["Tecidos"]);
  assert.deepEqual(findSubcategories(all, "Água", "agu").found, ["Agulhas"]);
});

test("a name that no subcategory has can be created, and one that exists cannot", () => {
  assert.equal(findSubcategories(all, null, "  Linha   e agulha ").fresh, "Linha e agulha");
  assert.equal(findSubcategories(all, null, "agu").fresh, "agu");
  assert.equal(findSubcategories(all, null, "agua").fresh, null);
  assert.deepEqual([findSubcategories(all, "Água", "ÁGUA").fresh, findSubcategories(all, "Água", "ÁGUA").taken], [null, "Água"]);
  assert.equal(findSubcategories(all, null, "x".repeat(50)).fresh, "x".repeat(40));
  assert.equal(findSubcategories([], null, "Primeira").fresh, "Primeira");
});

test("a name is taken as the database compares it: capitals and outer spaces do not count, accents do", () => {
  assert.equal(isTaken(all, " bebida "), true);
  assert.equal(isTaken(all, "agua"), false);
  assert.equal(isTaken(all, "bebida", "3"), false);
});

test("a name that a person says finds its subcategory, the one with the same accents first", () => {
  assert.equal(matchSubcategory(all, "agua")?.name, "Água");
  assert.equal(matchSubcategory([...all, { id: "9", name: "Agua" }], "AGUA")?.id, "9");
  assert.equal(matchSubcategory(all, "água mineral"), null);
});

test("miles and points are told by their whole name, whatever its capitals", () => {
  for (const name of ["Milhas e pontos", "MILHAS E PONTOS", "milhas e Pontos"]) assert.equal(isPoints(name), true, name);
  for (const name of ["Milhas", "Milhas e pontos extras", "Milhas  e pontos", ""]) assert.equal(isPoints(name), false, name);
});

test("how many transactions have it, in words", () => {
  assert.deepEqual([0, 1, 12].map(usedWords), ["Nenhum lançamento", "1 lançamento", "12 lançamentos"]);
});
