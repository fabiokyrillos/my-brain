import assert from "node:assert/strict";
import { test } from "node:test";
import { filledOf, starsAt, starsText, stepStars, typedStars } from "./stars.ts";

test("a finger gives halves, never less than 1 nor more than 5", () => {
  assert.deepEqual([0, 0.05, 0.1, 0.15, 0.2, 0.21, 0.3, 0.85, 0.9, 0.95, 1].map(starsAt), [1, 1, 1, 1, 1, 1.5, 1.5, 4.5, 4.5, 5, 5]);
  assert.deepEqual([-3, 7].map(starsAt), [1, 5]);
});

test("the arrows go to the next half, also from a rating that is on none", () => {
  assert.deepEqual([4.3, 4.5, 5, 1, 1.1].map((n) => stepStars(n, true)), [4.5, 5, 5, 1.5, 1.5]);
  assert.deepEqual([4.3, 4.5, 5, 1, 1.1].map((n) => stepStars(n, false)), [4, 4, 4.5, 1, 1]);
  assert.equal(stepStars(null, true), 1);
  assert.equal(stepStars(null, false), null);
});

test("what was saved is written as it is, and never rounded", () => {
  assert.deepEqual([null, 4, 4.5, 4.3].map(typedStars), ["", "4", "4,5", "4,3"]);
  assert.deepEqual([null, 5, 4.3].map(starsText), ["sem nota", "5 de 5", "4,3 de 5"]);
  assert.deepEqual([0, 1, 2, 3, 4].map((i) => filledOf(4.3, i)), [1, 1, 1, 1, 0.3]);
  assert.deepEqual([0, 4].map((i) => filledOf(null, i)), [0, 0]);
});
