// The short dates of the lists. Run: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { shortDay } from "./time.ts";

test("a short date, with the year only when it is another one", () => {
  assert.equal(shortDay("2031-01-22"), "22 jan");
  assert.equal(shortDay("2031-05-02", "2031"), "2 mai");
  assert.equal(shortDay("2032-05-12", "2031"), "12 mai 2032");
});
