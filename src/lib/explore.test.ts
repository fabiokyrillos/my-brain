// Which months "Explorar" counts and tells, on invented months. Run: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { countedMonths } from "./explore.ts";

const rows = (...months: string[]) => months.map((label) => ({ label }));

test("the months counted: from the first that has something to the last day looked at", () => {
  assert.deepEqual(countedMonths(rows("2031-02", "2031-05"), "2031-06-30"), {
    months: ["2031-02", "2031-03", "2031-04", "2031-05", "2031-06"],
    empty: ["2031-03", "2031-04", "2031-06"],
  });
  assert.deepEqual(countedMonths(rows("2030-12", "2031-01"), "2031-01-05"), { months: ["2030-12", "2031-01"], empty: [] });
  assert.deepEqual(countedMonths([], "2031-06-30"), { months: [], empty: [] });
});
