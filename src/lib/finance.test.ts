// The words and the arithmetic of the money pages, on invented figures. Run: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  bareMoney,
  lastTwelve,
  leftOver,
  monthRange,
  monthsOf,
  periodParams,
  periodWords,
  readPeriod,
  roundAbove,
  share,
  shareText,
  shiftPeriod,
  shortAmount,
  signedMoney,
  yearRange,
} from "./finance.ts";

test("a period in words", () => {
  assert.equal(periodWords(monthRange("2031-12")), "dezembro de 2031");
  assert.equal(periodWords(monthRange("2032-02")), "fevereiro de 2032");
  assert.equal(periodWords(yearRange(2030)), "2030");
  assert.equal(periodWords({ from: "2031-03-01", to: "2031-08-31" }), "mar a ago de 2031");
  assert.equal(periodWords({ from: "2031-03-01", to: "2031-08-15" }), "01/03/2031 a 15/08/2031");
  assert.equal(periodWords({ from: "2030-11-01", to: "2031-02-28" }), "01/11/2030 a 28/02/2031");
});

test("a period in the address, and back", () => {
  const back = (p: { from: string; to: string }) => readPeriod((k) => periodParams(p)[k] ?? "", "2031-05-10");
  assert.deepEqual(periodParams(monthRange("2031-04")), { mes: "2031-04" });
  assert.deepEqual(periodParams({ from: "2031-04-01", to: "2031-04-29" }), { inicio: "2031-04-01", fim: "2031-04-29" });
  for (const p of [monthRange("2032-02"), yearRange(2030), { from: "2030-11-07", to: "2031-02-03" }]) assert.deepEqual(back(p), p);
});

test("an address that cannot be opens the current month", () => {
  const read = (params: Record<string, string>) => readPeriod((k) => params[k] ?? "", "2031-05-10");
  const now = { from: "2031-05-01", to: "2031-05-31" };
  assert.deepEqual(read({}), now);
  assert.deepEqual(read({ mes: "2031-13" }), now);
  assert.deepEqual(read({ mes: "9999-12" }), now);
  assert.deepEqual(read({ inicio: "2031-03-10", fim: "2031-03-01" }), now);
  assert.deepEqual(read({ inicio: "2031-02-30", fim: "2031-03-01" }), now);
});

test("the arrows move by a month or a year, and by nothing else", () => {
  assert.deepEqual(shiftPeriod(monthRange("2031-01"), -1), monthRange("2030-12"));
  assert.deepEqual(shiftPeriod(yearRange(2031), 1), yearRange(2032));
  assert.equal(shiftPeriod({ from: "2031-03-01", to: "2031-04-30" }, 1), null);
});

test("the months of a period, and the last twelve", () => {
  assert.deepEqual(monthsOf({ from: "2030-11-20", to: "2031-01-02" }), ["2030-11", "2030-12", "2031-01"]);
  assert.deepEqual(lastTwelve("2031-03-14"), { from: "2030-04-01", to: "2031-03-31" });
});

test("shares and signs", () => {
  assert.equal(share(1, 3), 33);
  assert.equal(share(5, 0), null);
  assert.equal(shareText(0.4, 100), "menos de 1%");
  assert.equal(shareText(0, 100), "0%");
  assert.equal(signedMoney(12.5), "+R$ 12,50");
  assert.equal(signedMoney(-12.5), "-R$ 12,50");
  assert.equal(bareMoney(-1234.5), "-1.234,50");
});

test("what was left, or missing", () => {
  assert.deepEqual(leftOver(10.1, 10.2), { label: "Faltou", value: -0.1, text: "R$ 0,10", missing: true });
  assert.equal(leftOver(5, 5).label, "Sobrou");
});

test("the reference line of the chart", () => {
  assert.deepEqual([0, 0.7, 10, 1001, 8400].map(roundAbove), [0, 0.8, 10, 1200, 10000]);
  assert.deepEqual([800, 1500, 10000, -2500000].map(shortAmount), ["800", "1,5 mil", "10 mil", "-2,5 mi"]);
});
