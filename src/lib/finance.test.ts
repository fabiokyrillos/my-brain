// The words and the arithmetic of the money pages, on invented figures. Run: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  bareMoney,
  categoriesOf,
  change,
  changeWords,
  comparedMonths,
  firstMonths,
  forecast,
  lastTwelve,
  leftOver,
  listOf,
  median,
  monthRange,
  monthSpan,
  monthsOf,
  moreOrLess,
  periodParams,
  periodState,
  periodWords,
  readPeriod,
  roundAbove,
  share,
  shareText,
  shiftPeriod,
  shortAmount,
  signedMoney,
  spanWords,
  whatMoved,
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

test("which months two years are compared by", () => {
  const complete = "2031-08-31";
  assert.deepEqual(comparedMonths(2030, 2029, "2031-06-10", complete), { count: 12, cut: false });
  // The current year: the month that is not over does not count, on its last day either.
  assert.deepEqual(comparedMonths(2031, 2030, "2031-06-10", complete), { count: 5, cut: false });
  assert.deepEqual(comparedMonths(2031, 2030, "2031-06-30", complete), { count: 5, cut: false });
  assert.deepEqual(comparedMonths(2031, 2030, "2031-07-01", complete), { count: 6, cut: false });
  // With the end of the complete records inside it, on the last day of a month or not.
  assert.deepEqual(comparedMonths(2031, 2030, "2031-11-10", complete), { count: 8, cut: true });
  assert.deepEqual(comparedMonths(2031, 2030, "2031-11-10", "2031-08-30"), { count: 7, cut: true });
  // A year after it, a year to come, and January.
  assert.deepEqual(comparedMonths(2032, 2031, "2032-05-10", complete), { count: 0, cut: true });
  assert.deepEqual(comparedMonths(2032, 2031, "2031-06-10", complete), { count: 0, cut: false });
  assert.deepEqual(comparedMonths(2031, 2030, "2031-01-20", complete), { count: 0, cut: false });
  // The year compared with is held to the same.
  assert.deepEqual(comparedMonths(2030, 2031, "2031-11-10", complete), { count: 8, cut: true });
});

test("the compared months in words, and their totals", () => {
  assert.equal(monthSpan(1), "em janeiro");
  assert.equal(monthSpan(6), "de janeiro a junho");
  assert.deepEqual([["a"], ["a", "b"], ["a", "b", "c"]].map(listOf), ["a", "a e b", "a, b e c"]);
  assert.deepEqual(firstMonths([{ month: "2031-02", spent: 5, received: 7 }], 2031, 2), [
    { month: "2031-01", spent: 0, received: 0 },
    { month: "2031-02", spent: 5, received: 7 },
  ]);
});

test("a change, and no percentage from zero", () => {
  assert.deepEqual(change(200, 250.5), { value: 50.5, percent: 25 });
  assert.deepEqual(change(0, 10), { value: 10, percent: null });
  assert.equal(changeWords(200, 150), "caiu 25%");
  assert.equal(changeWords(1000, 1001), "subiu menos de 1%");
  assert.equal(changeWords(5, 5), "igual");
  assert.equal(changeWords(0, 5), null);
  assert.equal(moreOrLess(-20, 10.1), "R$ 30,10 a mais");
  assert.equal(moreOrLess(10, 10), "igual");
});

test("the categories, from the largest rise to the largest fall", () => {
  const rows = (o: Record<string, number>) => Object.entries(o).map(([label, total]) => ({ label, total, items: 1 }));
  const moved = whatMoved(rows({ a: 100, b: 50, gone: 80 }), rows({ a: 110, b: 20, fresh: 30 }));
  assert.deepEqual(moved.map((m) => [m.label, m.value, m.percent]), [["fresh", 30, null], ["a", 10, 10], ["b", -30, 60], ["gone", -80, 100]]);
  assert.deepEqual([moved[0].before, moved[3].after], [null, null]);
});

test("the median", () => {
  assert.equal(median([30, 10, 20]), 20);
  assert.equal(median([10, 40, 20, 1000]), 30);
  assert.equal(median([0.01, 0.02]), 0.02);
  assert.equal(median([7]), 7);
});

test("the forecast: its basis, its middle, its range", () => {
  const spent = [100, 900, 120, 110, 130, 5000, 90, 1];
  const every = spent.map((s, i) => ({ month: `2031-0${i + 1}`, spent: s, received: 200 }));
  const f = forecast(every, "2031-09-05", "2031-07-31");
  // Not August, after the complete records; not January, the seventh.
  assert.deepEqual(f?.months, ["2031-02", "2031-03", "2031-04", "2031-05", "2031-06", "2031-07"]);
  assert.deepEqual([f?.received, f?.spent, f?.lowest, f?.highest, f?.left, f?.year], [200, 125, 90, 5000, 75, 900]);
  // A month without rows between two that have counts as zero.
  assert.equal(forecast([every[0], every[3]], "2031-05-01", "2031-12-31")?.lowest, 0);
  assert.equal(forecast(every, "2031-03-31", "2031-12-31"), null);
  assert.equal(forecast(every.slice(5), "2031-09-05", "2031-07-31"), null);
  assert.equal(forecast([], "2031-09-05"), null);
  assert.equal(spanWords(f!.months), "fevereiro a julho de 2031");
  assert.equal(spanWords(["2030-12", "2031-01"]), "dezembro de 2030 a janeiro de 2031");
});

test("a period that is over, under way or still to come", () => {
  const march = monthRange("2031-03");
  assert.equal(periodState(march, "2031-02-28"), "ahead");
  assert.equal(periodState(march, "2031-03-01"), "current");
  assert.equal(periodState(march, "2031-03-31"), "current");
  assert.equal(periodState(march, "2031-04-01"), "past");
  assert.equal(periodState(yearRange(2031), "2031-04-01"), "current");
});

test("the categories to choose from: of one kind, active or kept, by name", () => {
  const c = (id: string, kind: "expense" | "income", name: string, is_active = true) => ({ id, kind, name, is_active });
  const all = [c("1", "expense", "Zelo"), c("2", "expense", "Água"), c("3", "income", "Outros"), c("4", "expense", "Outros"), c("5", "expense", "Barco", false), c("6", "expense", "Antiga", false)];
  assert.deepEqual(categoriesOf(all, "expense").map((x) => x.id), ["2", "4", "1"]);
  assert.deepEqual(categoriesOf(all, "expense", (x) => x.id === "5").map((x) => x.id), ["2", "5", "4", "1"]);
  assert.deepEqual(categoriesOf(all, "income").map((x) => x.id), ["3"]);
});
