// The words of the house and the bar that divides its chores, on invented names. Run: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { ageText, barParts, doneText, turnText } from "./house.ts";

test("the words of a turn: one for each basis, and none without an answer", () => {
  assert.equal(turnText({ basis: "assigned", display_name: "Lia" }), "com Lia");
  assert.equal(turnText({ basis: "usual", display_name: "Lia" }), "costuma ser Lia");
  assert.equal(turnText({ basis: "turn", display_name: "Lia" }), "vez de Lia");
  assert.equal(turnText(undefined), null);
});

test("how many chores, in words", () => {
  assert.deepEqual([0, 1, 7].map(doneText), ["nenhuma", "1 tarefa", "7 tarefas"]);
});

test("the words of an age: a person has a birthday, anything else completes years", () => {
  assert.equal(ageText({ kind: "birthday", turning: 8 }), "faz 8 anos");
  assert.equal(ageText({ kind: "birthday", turning: 1 }), "faz 1 ano");
  assert.equal(ageText({ kind: "anniversary", turning: 8 }), "8 anos");
  assert.equal(ageText({ kind: "other", turning: 1 }), "1 ano");
  assert.equal(ageText({ kind: "birthday", turning: null }), null);
});

test("the parts of the bar add up to the whole, in the order given", () => {
  assert.deepEqual(barParts([3, 1]).map((p) => p?.share), [75, 25]);
  const shares = barParts([5, 7, 11]).map((p) => p!.share);
  assert.ok(Math.abs(shares.reduce((a, b) => a + b, 0) - 100) < 1e-9);
});

test("a part with at least one chore is never under 8 px, however small its share", () => {
  const [large, small] = barParts([365, 1]);
  assert.ok(small!.share < 1);
  assert.equal(small!.least, 8);
  assert.equal(large!.least, 8);
});

test("zero has no part: the other takes the whole bar", () => {
  assert.deepEqual(barParts([0, 4]), [null, { share: 100, least: 8 }]);
  assert.deepEqual(barParts([0, 0]), [null, null]);
});
