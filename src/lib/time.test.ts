// The short dates of the lists. Run: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { lastTime, shortDay, shortMonth } from "./time.ts";

test("a short date, with the year only when it is another one", () => {
  assert.equal(shortDay("2031-01-22"), "22 jan");
  assert.equal(shortDay("2031-05-02", "2031"), "2 mai");
  assert.equal(shortDay("2032-05-12", "2031"), "12 mai 2032");
});

test("the last time of something: the day this year, the month before it", () => {
  assert.equal(shortMonth("2031-09-30"), "set 2031");
  assert.equal(lastTime("2031-12-20", "2031-12-31"), "20 dez");
  assert.equal(lastTime("2030-12-20", "2031-01-02"), "dez 2030");
});
