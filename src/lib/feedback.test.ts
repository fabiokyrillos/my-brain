import assert from "node:assert/strict";
import test from "node:test";
import { AWAY, FRESH, isDue, wasAway } from "./feedback.ts";

test("a page never seen before has just been read", () => {
  assert.equal(isDue(undefined, 1_000_000), false);
});

test("a page seen again is read again only when it is older than half a minute", () => {
  const first = 1_000_000;
  assert.equal(isDue(first, first), false);
  assert.equal(isDue(first, first + FRESH), false);
  assert.equal(isDue(first, first + FRESH + 1), true);
});

test("the app was away when it was out of sight for more than five minutes", () => {
  const left = 1_000_000;
  assert.equal(wasAway(null, left + 10 * AWAY), false);
  assert.equal(wasAway(left, left + 4 * 60_000), false);
  assert.equal(wasAway(left, left + AWAY), false);
  assert.equal(wasAway(left, left + 6 * 60_000), true);
});
