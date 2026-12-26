import assert from "node:assert/strict";
import test from "node:test";
import { heightsOf, landing, placeOf } from "./sheet-heights.ts";

const ends = heightsOf(800);

test("the two heights are half and nearly all of what is in view", () => {
  assert.deepEqual(ends, { medium: 400, large: 736 });
  assert.deepEqual(heightsOf(400), { medium: 200, large: 368 });
});

test("a dragged sheet follows the finger between its heights, and goes down whole under the medium one", () => {
  assert.deepEqual(placeOf(500, ends), { height: 500, down: 0 });
  assert.deepEqual(placeOf(900, ends), { height: 736, down: 0 });
  assert.deepEqual(placeOf(250, ends), { height: 400, down: 150 });
});

test("let go, it goes to the nearest height, or away", () => {
  assert.equal(landing(700, 0, ends), "large");
  assert.equal(landing(569, 0, ends), "large");
  assert.equal(landing(567, 0, ends), "medium");
  assert.equal(landing(300, 0, ends), "medium");
  assert.equal(landing(259, 0, ends), "away");
});

test("a flick counts for more than the place", () => {
  assert.equal(landing(700, 1, ends), "medium");
  assert.equal(landing(700, 4, ends), "away");
  assert.equal(landing(420, -1.5, ends), "large");
  assert.equal(landing(300, -1, ends), "medium");
});

test("with one height it stays or leaves", () => {
  const one = { medium: 600, large: 600 };
  assert.deepEqual(placeOf(700, one), { height: 600, down: 0 });
  assert.equal(landing(300, 0, one), "away");
  assert.notEqual(landing(590, 0, one), "away");
});
