import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { type Checked, PLACES, fieldOf, fieldProblem, summaryOf } from "./field-problems.ts";

const fine = { valueMissing: false, typeMismatch: false, badInput: false, rangeUnderflow: false, rangeOverflow: false, customError: false };
const field = (type: string, wrong: Partial<Checked["validity"]>, more: Partial<Checked> = {}): Checked => ({ type, validationMessage: "words of the browser", validity: { ...fine, ...wrong }, ...more });

test("an empty field says what to do in it, by its kind", () => {
  const missing = (type: string) => fieldProblem(field(type, { valueMissing: true }));
  assert.equal(missing("text"), "Preencha este campo.");
  assert.equal(missing("textarea"), "Preencha este campo.");
  assert.equal(missing("select-one"), "Escolha uma opção.");
  assert.equal(missing("date"), "Escolha a data.");
  assert.equal(missing("file"), "Escolha um arquivo.");
});

test("a value out of its limits says them, a day as it is typed", () => {
  assert.equal(fieldProblem(field("number", { rangeOverflow: true }, { min: "1", max: "31" })), "Use um número de 1 a 31.");
  assert.equal(fieldProblem(field("number", { rangeUnderflow: true }, { min: "2" })), "Use no mínimo 2.");
  assert.equal(fieldProblem(field("number", { rangeOverflow: true }, { max: "9" })), "Use no máximo 9.");
  assert.equal(fieldProblem(field("date", { rangeOverflow: true }, { max: "2026-12-25" })), "Escolha uma data até 25/12/2026.");
  assert.equal(fieldProblem(field("date", { rangeUnderflow: true }, { min: "1900-01-01" })), "Escolha uma data a partir de 01/01/1900.");
});

test("what is typed and is no value is told apart from an empty field", () => {
  assert.equal(fieldProblem(field("date", { badInput: true, valueMissing: true })), "Confira a data: ela está incompleta ou não existe.");
  assert.equal(fieldProblem(field("number", { badInput: true, valueMissing: true })), "Escreva um número.");
  assert.equal(fieldProblem(field("email", { typeMismatch: true })), "Escreva o e-mail completo, como nome@exemplo.com.");
});

test("the words that the page gave a field win, and the browser's stand for what is not foreseen", () => {
  assert.equal(fieldProblem(field("text", { customError: true, valueMissing: true }, { validationMessage: "Espere." })), "Espere.");
  assert.equal(fieldProblem(field("text", {})), "words of the browser");
});

test("the summary names the fields, and only points at them when one has no name", () => {
  assert.equal(summaryOf(["Descrição"]), "Confira o campo “Descrição”.");
  assert.equal(summaryOf(["Valor", "Descrição", "Data"]), "Confira os campos “Valor”, “Descrição” e “Data”.");
  assert.equal(summaryOf([""]), "Confira o campo marcado.");
  assert.equal(summaryOf(["Valor", ""]), "Confira os campos marcados.");
});

const named = (name: string, value = "") => ({ name, value });

test("a refusal finds its field, by its name, and none when the form has none", () => {
  const form = [named("id", "7"), named("title"), named("event_date")];
  assert.equal(fieldOf("Escreva o nome da data.", form), form[1]);
  assert.equal(fieldOf("Essa data não existe no calendário.", form), form[2]);
  assert.equal(fieldOf("Escolha a categoria.", form), undefined);
  assert.equal(fieldOf("Não consegui salvar a data.", form), undefined);
  assert.equal(fieldOf("Escolha o estado de Vila Clara.", [named("city_name", "Vila Clara"), named("state")])?.name, "state");
});

test("of several alike, the one that is wrong", () => {
  const visit = [named("rating", "4,5"), named("item_rating", "5"), named("item_rating", ""), named("item_rating", "5,5")];
  assert.equal(fieldOf("As notas vão de 1 a 5, com uma casa decimal.", visit), visit[3]);
  for (const [typed, wrong] of [["0", true], ["1", false], ["4.5", false], ["4,55", true], ["6", true], ["boa", true], ["5,0", false]] as const) {
    assert.equal(fieldOf("As notas vão de 1 a 5, com uma casa decimal.", [named("rating", typed)]) !== undefined, wrong, typed);
  }
  const stop = [named("starts_on", "2026-03-01"), named("ends_on", "")];
  assert.equal(fieldOf("Escolha o primeiro e o último dia.", stop), stop[1]);
});

test("every sentence of the table is one that the code says", () => {
  const files = (at: string): string[] => readdirSync(at, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? files(join(at, f.name)) : /\.tsx?$/.test(f.name) && !f.name.startsWith("field-problems") ? [join(at, f.name)] : []));
  const code = files("src").map((f) => readFileSync(f, "utf8")).join("\n");
  assert.deepEqual(Object.keys(PLACES).filter((sentence) => !(sentence.endsWith("…") ? code.includes(`\`${sentence.slice(0, -1)}`) : code.includes(`"${sentence}"`))), []);
});
