import assert from "node:assert/strict";
import { test } from "node:test";
import { addedText, buyAgain, splitQuantity, yearBefore } from "./shopping.ts";

/** What is typed, and what it is: the name, and the quantity when there is one. */
const SPLIT: [string, string, string][] = [
  ["2 kg de tomate", "tomate", "2 kg"],
  ["2kg tomate", "tomate", "2 kg"],
  ["tomate 2 kg", "tomate", "2 kg"],
  ["tomate, 2 kg", "tomate", "2 kg"],
  ["tomate,2kg", "tomate", "2 kg"],
  ["2kg de tomate", "tomate", "2 kg"],
  ["  2   kg  de   tomate  ", "tomate", "2 kg"],
  ["1,5 kg de carne moída", "carne moída", "1,5 kg"],
  ["1.5 kg carne", "carne", "1.5 kg"],
  ["0,5 kg de queijo", "queijo", "0,5 kg"],
  ["500 g de café", "café", "500 g"],
  ["Café 3 Corações 500 g", "Café 3 Corações", "500 g"],
  ["7 Belo 2 pacotes", "7 Belo", "2 pacotes"],
  ["Coca 2 l", "Coca", "2 l"],
  ["Coca 2L", "Coca", "2 L"],
  ["Leite 1 litro", "Leite", "1 litro"],
  ["6 litros de leite", "leite", "6 litros"],
  ["Creme de leite 200 ml", "Creme de leite", "200 ml"],
  ["2 caixas de leite", "leite", "2 caixas"],
  ["1 caixa leite", "leite", "1 caixa"],
  ["3 pacotes de arroz", "arroz", "3 pacotes"],
  ["Milho 2 latas", "Milho", "2 latas"],
  ["1 lata de atum", "atum", "1 lata"],
  ["2 garrafas de água com gás", "água com gás", "2 garrafas"],
  ["1 dúzia de ovos", "ovos", "1 dúzia"],
  ["2 duzias de ovos", "ovos", "2 duzias"],
  ["1 saco de carvão", "carvão", "1 saco"],
  ["Papel higiênico 12 rolos", "Papel higiênico", "12 rolos"],
  ["2 potes de iogurte", "iogurte", "2 potes"],
  ["Azeitona, 1 vidro", "Azeitona", "1 vidro"],
  ["4 unidades de pão", "pão", "4 unidades"],
  ["2 KG de batata", "batata", "2 KG"],
  ["1 maço de coentro", "coentro", "1 maço"],
  ["2 maços de couve", "couve", "2 maços"],
  ["1 maco de salsa", "salsa", "1 maco"],
  ["Coentro 1 maço", "Coentro", "1 maço"],
  ["1 bandeja de morango", "morango", "1 bandeja"],
  ["Frango, 2 bandejas", "Frango", "2 bandejas"],
  ["1 cartela de ovos", "ovos", "1 cartela"],
  ["2 cartelas de pilha", "pilha", "2 cartelas"],
  ["1 barra de chocolate", "chocolate", "1 barra"],
  ["Sabão 5 barras", "Sabão", "5 barras"],
  ["1 dente de alho", "alho", "1 dente"],
  ["Alho 3 dentes", "Alho", "3 dentes"],
  ["1 fatia de bolo", "bolo", "1 fatia"],
  ["200 g de presunto", "presunto", "200 g"],
  ["10 fatias de queijo", "queijo", "10 fatias"],
  ["1 metro de barbante", "barbante", "1 metro"],
  ["Papel alumínio 7,5 metros", "Papel alumínio", "7,5 metros"],
];

/** What is all a name. */
const WHOLE = [
  "Banana",
  "3 Corações",
  "7 Belo",
  "Coca 2",
  "meia dúzia de ovos",
  "12 ovos",
  "Barra de cereal",
  "Barra 3 cereais",
  "Fatia húngara",
  "Bandeja de isopor",
  "Escova de dente",
  "Creme dental 3 em 1",
  "Pasta de dentes",
  "Trena de 5 metros",
  "Cartela de adesivo",
  "Metro",
  "1 maço",
  "Barras de ferro",
  "ovos 12",
  "Chip 5G",
  "5G chip",
  "2 kg",
  "2 kg de",
  "3 latas",
  "0 kg de tomate",
  "2 caixas de leite 1 l",
  "2 kg de tomate e 1 kg de cebola",
  "2 kg de tomate, 1 kg de cebola",
  "2 latas de 350 ml",
  "Leite 1 l, 2 caixas",
  "Lixo 100 l, 2 sacos",
  "Caixa com 12 garrafas",
  "Café de 500 g",
  "Leite 2 x 1 l",
  "Leite 2x1 l",
  "1 dúzia e meia de ovos",
  "Arroz 5 kg tipo 1",
  "2 kg, tomate",
  "1/2 kg de carne",
  "meio kg de carne",
  "Vitamina C 500 mg",
  "Pilha AA 2 un",
  "2 gelatinas",
  "3 limões",
  "2 lataria",
  "Leite (2 caixas)",
  "tomate, cebola, alho",
  "123456 kg de sal",
  "Água 1,5",
];

test("a quantity is split from the name only with its unit, before it or after it", () => {
  for (const [typed, name, quantity] of SPLIT) assert.deepEqual(splitQuantity(typed), { name, quantity }, typed);
});

test("without a unit, and in any doubt, all of it is the name", () => {
  for (const typed of WHOLE) assert.deepEqual(splitQuantity(typed), { name: typed, quantity: null }, typed);
  assert.deepEqual(splitQuantity("   "), { name: "", quantity: null });
});

test("what the page says of one that is new, and of one that was there", () => {
  assert.equal(addedText({ id: "1", name: "Banana", quantity: null }), "Banana na lista");
  assert.equal(addedText({ id: "1", name: "Tomate", quantity: "2 kg" }), "Tomate na lista (2 kg)");
  assert.equal(addedText({ id: "1", name: "Leite", quantity: "2 caixas", before: "2 caixas" }), "Leite já estava na lista (2 caixas).");
  assert.equal(addedText({ id: "1", name: "Leite", quantity: null, before: null }), "Leite já estava na lista.");
});

const at = (day: number, name: string) => ({ name, bought_at: `2026-12-${String(day).padStart(2, "0")}T12:00:00+00:00` });

test("what is bought often: by how many times, then by the latest, written as in the latest", () => {
  const bought = [at(20, "Pão"), at(19, "Cafe"), at(18, "Leite"), at(10, "Café"), at(9, "café "), at(8, "Leite"), at(1, "Sal")];
  assert.deepEqual(buyAgain(bought, []), ["Cafe", "Leite", "Pão", "Sal"]);
  // The order that they come in says nothing.
  assert.deepEqual(buyAgain([...bought].reverse(), []), ["Cafe", "Leite", "Pão", "Sal"]);
});

test("what is on the list or was bought today is not offered, and fewer than three are none", () => {
  const bought = [at(20, "Pão"), at(19, "Café"), at(18, "Leite"), at(1, "Sal")];
  assert.deepEqual(buyAgain(bought, ["CAFE"]), ["Pão", "Leite", "Sal"]);
  assert.deepEqual(buyAgain(bought, ["cafe", "pao"]), []);
  assert.deepEqual(buyAgain([], []), []);
  assert.deepEqual(buyAgain(bought.slice(0, 2), []), []);
});

test("sixteen names at most", () => {
  const many = Array.from({ length: 300 }, (_, i) => at((i % 28) + 1, `Item ${i % 40}`));
  assert.equal(buyAgain(many, []).length, 16);
  assert.equal(buyAgain(many.slice(0, 16), []).length, 16);
  assert.equal(buyAgain(many.slice(0, 8), []).length, 8);
});

test("a year before, also of 29 February", () => {
  assert.equal(yearBefore("2026-12-28"), "2025-12-28");
  assert.equal(yearBefore("2028-02-29"), "2027-02-28");
});
