import assert from "node:assert/strict";
import { test } from "node:test";
import { openLabel } from "./folds.ts";

test("an open fold never says what it said closed", () => {
  assert.equal(openLabel("Ver as 14 tarefas", { rest: true }), "Ver menos");
  assert.equal(openLabel("Ver os números em tabela"), "Esconder os números em tabela");
  assert.equal(openLabel("Ver encerradas"), "Esconder encerradas");
  assert.equal(openLabel("Ver quais", { less: "Esconder" }), "Esconder");
  assert.equal(openLabel("Por tarefa", { less: "Esconder a divisão por tarefa" }), "Esconder a divisão por tarefa");
});

test("only the first word changes", () => {
  assert.equal(openLabel("Ver o que Ver diz"), "Esconder o que Ver diz");
});
