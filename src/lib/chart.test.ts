import assert from "node:assert/strict";
import { test } from "node:test";
import { columnPath, columnsOf, isNamed, levelEnd, limitPieces, monthAt, monthPieces, placeOf, ratio, runsOf, scaleOf, sharePieces, stackOf, twoPieces } from "./chart.ts";

const close = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-9, `${a} is not ${b}`);

test("a part of a whole is never under nothing nor over all of it", () => {
  assert.deepEqual([ratio(30, 120), ratio(120, 120), ratio(130, 120), ratio(-5, 120), ratio(5, 0), ratio(5, -3)], [0.25, 1, 1, 0, 0, 0]);
  assert.deepEqual(twoPieces(300, 100), [{ size: 0.75, look: "done" }, { size: 0.25, look: "coming" }]);
});

test("a limit that was not reached is the end of its bar", () => {
  assert.deepEqual(limitPieces({ limit: 800, spent: 200, coming: 0 }), { mark: 1, pieces: [{ size: 0.25, look: "done" }] });
  assert.deepEqual(limitPieces({ limit: 800, spent: 200, coming: 400 }), { mark: 1, pieces: [{ size: 0.25, look: "done" }, { size: 0.5, look: "coming" }] });
  assert.deepEqual(limitPieces({ limit: 800, spent: 800, coming: 0 }), { mark: 1, pieces: [{ size: 1, look: "done" }] });
  assert.deepEqual(limitPieces({ limit: 800, spent: 0, coming: 0 }), { mark: 1, pieces: [] });
  // A refund larger than what was spent.
  assert.deepEqual(limitPieces({ limit: 800, spent: -50, coming: 0 }), { mark: 1, pieces: [] });
});

test("what passed a limit is past its mark, and what is still to come is told apart on both sides", () => {
  assert.deepEqual(limitPieces({ limit: 800, spent: 1600, coming: 0 }), { mark: 0.5, pieces: [{ size: 0.5, look: "done" }, { size: 0.5, look: "past" }] });
  assert.deepEqual(limitPieces({ limit: 800, spent: 600, coming: 400 }), { mark: 0.8, pieces: [{ size: 0.6, look: "done" }, { size: 0.2, look: "coming" }, { size: 0.2, look: "past-coming" }] });
  assert.deepEqual(limitPieces({ limit: 800, spent: 1000, coming: 600 }), { mark: 0.5, pieces: [{ size: 0.5, look: "done" }, { size: 0.125, look: "past" }, { size: 0.375, look: "past-coming" }] });
  for (const [limit, spent, coming] of [[312.4, 987.65, 12.3], [90, 89.99, 0.02], [1, 5000, 3]]) {
    const { mark, pieces } = limitPieces({ limit, spent, coming });
    close(pieces.reduce((n, p) => n + p.size, 0) / mark, (spent + coming) / limit);
  }
});

test("what was spent and what is still to come, on the scale of a list", () => {
  assert.deepEqual(sharePieces({ spent: 200, coming: 100, largest: 800 }), [{ size: 0.25, look: "share" }, { size: 0.125, look: "coming" }]);
  assert.deepEqual(sharePieces({ spent: 200, coming: 0, largest: 800 }), [{ size: 0.25, look: "share" }]);
  assert.deepEqual(sharePieces({ spent: 0, coming: 100, largest: 800 }), [{ size: 0.125, look: "coming" }]);
  // A refund to come takes nothing from what was spent; one larger than what was spent hides that much of what is to come.
  assert.deepEqual(sharePieces({ spent: 200, coming: -50, largest: 800 }), [{ size: 0.25, look: "share" }]);
  assert.deepEqual(sharePieces({ spent: -100, coming: 300, largest: 800 }), [{ size: 0.25, look: "coming" }]);
  assert.deepEqual(sharePieces({ spent: 0, coming: 0, largest: 0 }), []);
});

test("the lines of a scale are round, hold every value and have zero among them", () => {
  assert.deepEqual(scaleOf([0, 0]), [0]);
  assert.deepEqual(scaleOf([8400, 310]), [0, 2500, 5000, 7500, 10000]);
  assert.deepEqual(scaleOf([800]), [0, 200, 400, 600, 800]);
  assert.deepEqual(scaleOf([0.7]), [0, 0.2, 0.4, 0.6, 0.8]);
  assert.deepEqual(scaleOf([-300, 900]), [-500, 0, 500, 1000]);
  assert.deepEqual(scaleOf([-4100, -20]), [-6000, -4000, -2000, 0]);
  assert.deepEqual(scaleOf([0.1 + 0.2]), [0, 0.1, 0.2, 0.3]);
  for (let n = 1; n < 4000; n += 7) {
    const values = [n * 3.37, -n * (n % 5) * 1.11];
    const lines = scaleOf(values);
    assert.ok(lines.includes(0) && lines[0] <= values[1] && lines[lines.length - 1] >= values[0] && lines.length >= 3 && lines.length <= 7, `${values} ${lines}`);
  }
});

test("a value stands on the scale as far as it is", () => {
  assert.deepEqual([0, 5000, 10000, 2500].map((v) => placeOf(v, scaleOf([8400]), 160)), [160, 80, 0, 120]);
  assert.deepEqual([-500, 0, 1000].map((v) => placeOf(v, scaleOf([-300, 900]), 150)), [150, 100, 0]);
  assert.equal(placeOf(0, [0], 160), 160);
});

test("the columns stand in the middle of their month, none over another, however many they are", () => {
  for (const count of [1, 2, 6, 12, 24]) for (const series of [1, 2]) for (const width of [180, 282, 900]) {
    const { slot, wide, left } = columnsOf(count, series, width);
    assert.ok(wide > 2 && wide <= (series > 1 ? 14 : 24), `${count} ${series} ${width}: ${wide}`);
    const ends = Array.from({ length: count }, (_, m) => Array.from({ length: series }, (_, k) => [left(m, k), left(m, k) + wide])).flat();
    assert.ok(ends[0][0] >= 0 && ends[ends.length - 1][1] <= width);
    ends.slice(1).forEach(([from], i) => assert.ok(from > ends[i][1]));
    close((left(0, 0) + left(0, series - 1) + wide) / 2, slot / 2);
  }
});

test("a column goes from zero to its value, up or down, and is never too short to be seen", () => {
  assert.equal(columnPath(10, 12, 100, 40), "M10 100V44Q10 40 14 40H18Q22 40 22 44V100Z");
  assert.equal(columnPath(10, 12, 100, 130), "M10 100V126Q10 130 14 130H18Q22 130 22 126V100Z");
  assert.equal(columnPath(0, 12, 100, 99.8), "M0 100V100Q0 98 2 98H10Q12 98 12 100V100Z");
});

test("the month under a finger", () => {
  assert.deepEqual([0, 24.9, 25, 299, 300, -40, 900].map((x) => monthAt(x, 300, 12)), [0, 0, 1, 11, 11, 0, 11]);
  assert.equal(monthAt(10, 0, 12), 0);
});

test("a line has a break where a month is not there", () => {
  assert.deepEqual(runsOf(["2031-01", "2031-02", "2031-05", "2031-06", "2031-08"]), [[0, 1], [2, 3], [4]]);
  assert.deepEqual(runsOf(["2030-12", "2031-01"]), [[0, 1]]);
  assert.deepEqual(runsOf([]), []);
});

test("which months are named when there is no room for all: January always", () => {
  const months = ["2030-11", "2030-12", "2031-01", "2031-02", "2031-03", "2031-04"];
  const named = (every: number) => months.filter((_, i) => isNamed(months, i, every)).map((m) => m.slice(5));
  assert.deepEqual(named(1), ["11", "12", "01", "02", "03", "04"]);
  assert.deepEqual(named(2), ["11", "01", "03"]);
  assert.deepEqual(named(3), ["01", "04"]);
  assert.ok(isNamed(["2031-03", "2031-04"], 0, 3));
});

test("the bar of a month: its parts in the ratios of the figures, one after the other, never past its track", () => {
  const looks = (of: Parameters<typeof monthPieces>[0]) => monthPieces(of).pieces.map((p) => `${p.look} ${Math.round(p.size * 1000) / 1000}`);
  assert.deepEqual(monthPieces({ income: 1000, paid: 500, due: 200, foreseen: 100 }), { pieces: [{ size: 0.5, look: "paid" }, { size: 0.2, look: "due" }, { size: 0.1, look: "foreseen" }, { size: 0.2, look: "left" }] });
  // More leaves than comes in: the mark is where the income ends, and what stands across it is cut there.
  assert.equal(monthPieces({ income: 600, paid: 500, due: 200, foreseen: 300 }).mark, 0.6);
  assert.deepEqual(looks({ income: 600, paid: 500, due: 200, foreseen: 300 }), ["paid 0.5", "due 0.1", "due-past 0.1", "foreseen-past 0.3"]);
  assert.deepEqual(looks({ income: 0, paid: 80, due: 20, foreseen: 0 }), ["paid-past 0.8", "due-past 0.2"]);
  // Nothing is left of a month that ends in zero, and nothing lacks: 0.1 and 0.2 are 0.3.
  assert.deepEqual(monthPieces({ income: 0.3, paid: 0.1, due: 0.2, foreseen: 0 }), { pieces: [{ size: 1 / 3, look: "paid" }, { size: 2 / 3, look: "due" }] });
  assert.deepEqual(monthPieces({ income: 0, paid: 0, due: 0, foreseen: 0 }), { pieces: [] });
  for (const what of [{ income: 1000, paid: -50, due: 100, foreseen: 20 }, { income: 100, paid: 500, due: 20, foreseen: -300 }, { income: 100, paid: 333.33, due: 33.33, foreseen: 0.01 }, { income: 10, paid: 50, due: 0, foreseen: -45 }]) {
    const { mark, pieces } = monthPieces(what);
    assert.ok(pieces.every((p) => p.size > 0 && p.size <= 1) && pieces.reduce((n, p) => n + p.size, 0) <= 1 + 1e-9 && (mark === undefined || (mark >= 0 && mark < 1)), JSON.stringify(what));
  }
});

test("a column in pieces: each begins where the one under it ends, and the last ends at the whole", () => {
  assert.deepEqual(stackOf(450.1, [300.05, 99.9, 50.15]), [{ part: 0, from: 0, to: 300.05 }, { part: 1, from: 300.05, to: 399.95 }, { part: 2, from: 399.95, to: 450.1 }]);
  assert.deepEqual(stackOf(80, [0, 0, 80]), [{ part: 2, from: 0, to: 80 }]);
  assert.deepEqual(stackOf(0, [0, 0, 0]), []);
  // 0.1 and 0.2 are 0.3.
  assert.deepEqual(stackOf(0.3, [0.1, 0.2, 0]), [{ part: 0, from: 0, to: 0.1 }, { part: 1, from: 0.1, to: 0.3 }]);
});

test("a refund in a column never makes it higher than its whole, nor a piece begin under another", () => {
  assert.deepEqual(stackOf(455, [500, 0, -45]), [{ part: 0, from: 0, to: 455 }]);
  assert.deepEqual(stackOf(150, [100, 80, -30]), [{ part: 0, from: 0, to: 100 }, { part: 1, from: 100, to: 150 }]);
  assert.deepEqual(stackOf(50, [-50, 100, 0]), [{ part: 1, from: 0, to: 50 }]);
  assert.deepEqual(stackOf(-20, [10, 0, -30]), [{ part: 2, from: 0, to: -20 }]);
  assert.deepEqual(stackOf(0, [30, 0, -30]), []);
});

test("the month that the page is of keeps its name, whichever others lose theirs", () => {
  const months = ["2030-12", "2031-01", "2031-02", "2031-03"];
  assert.deepEqual(months.map((_, i) => isNamed(months, i, 2, 2)), [true, false, true, false]);
  assert.deepEqual(months.map((_, i) => isNamed(months, i, 2)), [false, true, false, true]);
});

test("the name of the line stands at the end where no column passes it, else over the plot", () => {
  assert.equal(levelEnd([900, 800, 500, 400], 700), "right");
  assert.equal(levelEnd([700, 600, 500, 701], 700), "left");
  assert.equal(levelEnd([900, 100, 100, 900], 700), "over");
  assert.equal(levelEnd([900, 900, 700], 700), "over");
  assert.equal(levelEnd([], 700), "right");
});
