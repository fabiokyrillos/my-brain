// The map of "Para onde foi", on invented categories: its blocks, their tints, and the width from which nothing in it is cut. Run: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { type MapLine, GAP, HEIGHTS, TYPE, lettersOf, tintsOf, whereMap } from "./where-map.ts";

const NAMES = ["Moradia", "Mercado", "Compras", "Saúde", "Restaurantes", "Carro", "Lazer", "Viagens", "Educação", "Pets", "Casa"];
const lines = (totals: number[], more: Partial<MapLine>[] = []): MapLine[] => totals.map((total, i) => ({ key: `id-${i}`, name: NAMES[i], total, mark: null, ...more[i] }));
const DRAWN = [4694.68, 2610.78, 2399.49, 1792.16, 1500.15, 1000, 900, 800, 700, 400, 267.29];
/** The room of the map, in rem: a phone of 320 and of 390 px, the same with text at 200%, and the column of a computer. */
const ROOM = { small: 18, phone: 22.375, large: 11.1875, desk: 29 };
const fits = (least: number | null, room: number) => least !== null && least <= room;

test("the five largest and the others, in three rows of two, each as large as its share", () => {
  const { rows } = whereMap(lines(DRAWN))!;
  assert.deepEqual(rows.map((r) => r.blocks.map((b) => b.name)), [["Moradia", "Saúde"], ["Mercado", "Restaurantes"], ["Compras", "Outras 6"]]);
  assert.deepEqual(rows[2].blocks.map((b) => [b.amount, b.line?.key ?? null, b.tint === 0]), [["2.399,49", "id-2", false], ["4.067,29", null, true]]);
  const whole = DRAWN.reduce((a, b) => a + b, 0);
  const amounts = [[DRAWN[0], DRAWN[3]], [DRAWN[1], DRAWN[4]], [DRAWN[2], 4067.29]];
  rows.forEach((row, r) => row.blocks.forEach((block, b) => assert.ok(Math.abs(row.high * block.wide - amounts[r][b] / whole) < 1e-9)));
});

test("the map of the drawing fits a phone and a computer, and with text at 200% there is the list", () => {
  const map = whereMap(lines(DRAWN, [{ mark: "costume" }, {}, {}, { mark: "costume" }, { mark: "teto" }]))!;
  assert.ok(fits(map.phone, ROOM.phone) && fits(map.desk, ROOM.desk), JSON.stringify([map.phone, map.desk]));
  assert.ok(!fits(map.phone, ROOM.large));
});

test("one category with 80% leaves the others no room: the list", () => {
  const map = whereMap(lines([8000, 500, 500, 400, 300, 300]))!;
  assert.ok(!fits(map.phone, ROOM.phone) && !fits(map.phone, ROOM.small), String(map.phone));
});

test("six that are alike fit everywhere that the text is not large, each with its own name", () => {
  const map = whereMap(lines([100, 100, 100, 100, 100, 100]))!;
  assert.ok(map.rows.every((r) => Math.abs(r.high - 1 / 3) < 1e-9 && r.blocks.every((b) => b.wide === 0.5 && !b.small)));
  assert.equal(map.rows[2].blocks[1].name, "Carro");
  assert.ok(fits(map.phone, ROOM.small) && fits(map.desk, ROOM.desk));
});

test("a name of thirty letters is in two lines where its block is high enough, and else there is the list", () => {
  const name = "Manutenção e reforma do quinta";
  assert.equal(name.length, 30);
  const long = (totals: number[], i: number) => whereMap(lines(totals, totals.map((_, k) => (k === i ? { name } : {}))))!;
  assert.ok(fits(long([100, 100, 100, 100, 100, 100], 0).phone, ROOM.phone));
  // In a block that is a fourth of its row there is no width for it.
  assert.ok(!fits(long([900, 300, 300, 300, 300, 300], 3).phone, ROOM.phone));
  // In one word it has no second line.
  const word = whereMap(lines([100, 100, 100, 100, 100, 100], [{ name: "M".repeat(30) }]))!;
  assert.ok(!fits(word.phone, ROOM.phone));
});

test("amounts of one figure and of seven", () => {
  const same = (n: number) => whereMap(lines(Array(6).fill(n)))!;
  assert.ok(fits(same(1).phone, ROOM.small));
  const [few, many] = [same(1), same(1234567.89)];
  assert.ok(few.phone! <= many.phone! && fits(many.phone, ROOM.phone), String(many.phone));
});

test("there is no map with fewer than four categories, with none, nor with a refund; one of zero is not counted", () => {
  for (const totals of [[], [10], [30, 20, 10], [30, 20, 10, 0], [30, 20, 10, 5, -5]]) assert.equal(whereMap(lines(totals)), null, totals.join());
  assert.equal(whereMap(lines([30, 20, 10, 5]))!.rows.length, 3);
  assert.deepEqual(whereMap(lines([30, 20, 10, 5]))!.rows.map((r) => r.blocks.length), [2, 1, 1]);
});

test("a row too low for its words has no width that is enough", () => {
  assert.equal(whereMap(lines([10000, 9000, 10, 9000, 8000]))!.phone, null);
});

test("the width that is asked for holds every word, whatever the shares", () => {
  let seed = 7;
  const next = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  for (let n = 0; n < 400; n++) {
    const totals = Array.from({ length: 4 + Math.floor(next() * 7) }, () => Math.round(next() ** 2 * 500000) / 100 + 0.01).sort((a, b) => b - a);
    const map = whereMap(lines(totals, totals.map(() => ({ mark: next() < 0.3 ? "teto" : next() < 0.3 ? "costume" : null }))))!;
    for (const size of ["phone", "desk"] as const) {
      const least = map[size];
      if (least === null) continue;
      for (const row of map.rows) for (const block of row.blocks) {
        const type = TYPE[block.small ? "small" : "large"];
        const wide = (least - GAP * (row.blocks.length - 1)) * block.wide - 2 * type.x;
        const high = (HEIGHTS[size] - GAP * (map.rows.length - 1)) * row.high - 2 * type.y;
        if (block.mark) assert.ok((least - GAP * (row.blocks.length - 1)) * block.wide + 1e-9 >= block.from + TYPE.mark.icon + type.x);
        assert.ok(wide + 1e-9 >= lettersOf(block.amount) * type.amount && high + 1e-9 >= type.nameLine + type.amountLine, `${totals} ${block.name}`);
      }
    }
  }
});

test("a category keeps its tint whatever its place, and no two that touch have the same one", () => {
  const ids = ["a1", "b2", "c3", "d4", "e5"];
  const of = new Map(ids.map((id) => [id, tintsOf([id])[0]]));
  const near = (i: number, j: number) => Math.abs((i % 3) - (j % 3)) <= 1;
  const orders = [ids, [...ids].reverse(), ["c3", "a1", "e5", "b2", "d4"]];
  for (const order of orders) {
    const tints = tintsOf(order);
    tints.forEach((tint, i) => {
      assert.ok(tint >= 1 && tint <= 6);
      tints.forEach((other, j) => assert.ok(i === j || !near(i, j) || tint !== other));
      // Its own, but where a larger one beside it has that already.
      assert.ok(tint === of.get(order[i]) || tints.slice(0, i).some((other, j) => near(i, j) && other === of.get(order[i])));
    });
  }
  // All of one tint by their ids: they still differ.
  assert.equal(new Set(tintsOf(["x", "x", "x", "x", "x"])).size > 2, true);
});
