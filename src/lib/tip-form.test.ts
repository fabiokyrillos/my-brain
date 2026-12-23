// The categories that the form of a tip offers and finds, and what it says of its photos, on invented names. Run: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { byUse, findCategories, foundWords, mostUsed, notSentWords, overWords, sendingWords } from "./tip-form.ts";

test("the most used first, one spelling of each, and by name with the same count", () => {
  const tips = [["Museu", "Trilha"], ["museu", "Café"], ["Ópera"], ["Trilha", "MUSEU"], ["Bar", "bar"], ["Ópera", "Café"]];
  assert.deepEqual(byUse(tips), ["Museu", "Café", "Ópera", "Trilha", "Bar"]);
  assert.deepEqual(byUse([]), []);
});

test("five are offered, without the ones chosen, whatever their capitals", () => {
  const used = ["A1", "B1", "C1", "D1", "E1", "F1", "G1"];
  assert.deepEqual(mostUsed(used, []), ["A1", "B1", "C1", "D1", "E1"]);
  assert.deepEqual(mostUsed(used, ["b1", "Outra"]), ["A1", "C1", "D1", "E1", "F1"]);
  assert.deepEqual(mostUsed(["A1"], ["A1"]), []);
});

const used = ["Trilha", "Café da manhã", "Museu", "Feira de café", "Água", "Cafeteria", "Descafeinado"];

test("those that start with the text come first, then those that hold it; capitals and accents ignored", () => {
  assert.deepEqual(findCategories(used, [], "CAFE").found, ["Café da manhã", "Cafeteria", "Descafeinado", "Feira de café"]);
  assert.deepEqual(findCategories(used, [], "agu").found, ["Água"]);
  assert.deepEqual(findCategories(used, ["cafeteria"], "café").found, ["Café da manhã", "Descafeinado", "Feira de café"]);
});

test("eight at most, and how many there are", () => {
  const many = Array.from({ length: 12 }, (_, i) => `Rota ${String(i).padStart(2, "0")}`);
  const { found, count } = findCategories(many, [], "rota");
  assert.deepEqual([found.length, found[7], count], [8, "Rota 07", 12]);
});

test("a new name can be created only when none is exactly that", () => {
  assert.equal(findCategories(used, [], "  Café  colonial ").fresh, "Café colonial");
  assert.equal(findCategories(used, [], "museu").fresh, null);
  assert.equal(findCategories(used, [], "MUSÉU").fresh, null);
  assert.equal(findCategories(used, [], "   ").fresh, null);
  assert.equal(findCategories(used, [], "x".repeat(60)).fresh, "x".repeat(40));
});

test("one chosen already is neither found nor created, a new one too", () => {
  assert.deepEqual(findCategories(used, ["Museu"], "museu"), { found: [], count: 0, taken: "Museu", fresh: null });
  assert.equal(findCategories(used, ["Vinícola"], "vinicola").taken, "Vinícola");
});

test("how many were found, in words", () => {
  assert.equal(foundWords(0), "Nenhuma categoria encontrada");
  assert.equal(foundWords(1), "1 categoria");
  assert.equal(foundWords(8), "8 categorias");
  assert.equal(foundWords(11), "11 categorias, as 8 primeiras aqui");
});

test("the photos on their way, those that did not come, and those beyond the limit", () => {
  assert.equal(sendingWords(1, 1), "Enviando a foto…");
  assert.equal(sendingWords(3, 7), "Enviando foto 3 de 7…");
  assert.equal(notSentWords(1), "1 foto não foi enviada. Adicione de novo aqui.");
  assert.equal(notSentWords(4), "4 fotos não foram enviadas. Adicione de novo aqui.");
  assert.equal(overWords(1, 80, "dica"), "São no máximo 80 fotos por dica: 1 ficou de fora.");
  assert.equal(overWords(3, 80, "dica"), "São no máximo 80 fotos por dica: 3 ficaram de fora.");
});
