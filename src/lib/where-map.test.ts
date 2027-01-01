// The map of "Para onde foi", on invented categories: how its blocks are arranged at each width, their tints, and that nothing in them is cut. Run: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { type Layout, type MapLine, GAP, HEIGHTS, TYPE, lettersOf, tintsOf, whereMap } from "./where-map.ts";

const NAMES = ["Moradia", "Mercado", "Compras", "Saúde", "Restaurantes", "Carro", "Lazer", "Viagens", "Educação", "Pets", "Casa"];
const lines = (totals: number[], more: Partial<MapLine>[] = []): MapLine[] => totals.map((total, i) => ({ key: `id-${i}`, name: NAMES[i], total, mark: null, ...more[i] }));
const DRAWN = [4694.68, 2610.78, 2399.49, 1792.16, 1500.15, 1000, 900, 800, 700, 400, 267.29];
/** The room of the map, in rem: a phone of 320, 360, 390 and 430 px, 390 px with text at 200%, and the column of a computer. */
const ROOM = { small: 18, narrow: 20.5, phone: 22.375, wide: 24.875, large: 11.1875, desk: 29 };
/** The arrangement that is shown in so much room; null for the list. */
const at = (layouts: Layout[] | undefined, room: number) => layouts?.filter((l) => l.least <= room).at(-1)?.rows ?? null;
const shape = (rows: Layout["rows"] | null) => rows?.map((r) => r.blocks.map((b) => b.name)) ?? null;
const named = (rows: Layout["rows"] | null) => rows?.flatMap((r) => r.blocks).filter((b) => b.line).length ?? 0;
/** Shares of a month, with names of 11 to 17 letters. */
const LONG = ["Plano de saúde", "Supermercados", "Cartão da loja", "Mensalidades", "Alimentação fora", "Eletrodomésticos", "Transportes", "Cuidados pessoais"];
const long = (totals: number[]) => whereMap(lines(totals, totals.map((_, i) => ({ name: LONG[i] }))))!;

test("the five largest and the others, each as large as its share, and the others in the last row", () => {
  const map = whereMap(lines(DRAWN))!;
  const whole = DRAWN.reduce((a, b) => a + b, 0);
  assert.equal(named(at(map.phone, ROOM.small)), 4);
  for (const room of [ROOM.narrow, ROOM.phone, ROOM.wide]) {
    const rows = at(map.phone, room)!;
    assert.equal(named(rows), 5);
    assert.deepEqual([rows.at(-1)!.blocks.at(-1)!.name, rows.at(-1)!.blocks.at(-1)!.amount, rows.at(-1)!.blocks.at(-1)!.tint], ["Outras 6", "4.067,29", 0]);
    for (const row of rows) for (const block of row.blocks) assert.ok(Math.abs(row.high * block.wide - (block.line?.total ?? 4067.29) / whole) < 1e-9);
  }
});

test("rows of one to three blocks, four of them at most", () => {
  for (const totals of [DRAWN, [4500, 1300, 1100, 900, 800, 600, 500], [5900, 1100, 900, 700, 500, 400], [1, 1, 1, 1]])
    for (const { rows } of Object.values(whereMap(lines(totals))!).flat()) assert.ok(rows.length <= 4 && rows.every((r) => r.blocks.length >= 1 && r.blocks.length <= 3));
});

test("the largest first, and among arrangements that are alike the one that is read from the largest to the smallest", () => {
  const rows = at(whereMap(lines([100, 100, 100, 100, 100, 100]))!.phone, ROOM.phone);
  assert.deepEqual(shape(rows), [["Moradia", "Mercado"], ["Compras", "Saúde"], ["Restaurantes", "Carro"]]);
});

test("one of 30% and five names of 11 to 17 letters: the five largest on every phone", () => {
  const map = long([3000, 1700, 1500, 1300, 1100, 500, 500, 400]);
  for (const room of [ROOM.small, ROOM.narrow, ROOM.phone, ROOM.wide]) assert.equal(named(at(map.phone, room)), 5, String(room));
});

test("one of 45% has a row for itself, and the map where there was the list", () => {
  const rows = at(whereMap(lines([4500, 1300, 1100, 900, 800, 600, 500, 300]))!.phone, ROOM.phone)!;
  assert.deepEqual(shape(rows)![0], ["Moradia"]);
  assert.equal(named(rows), 5);
});

test("one of 59%: the three largest have a block where they can, and the list where the rest are alike and have long ones", () => {
  assert.equal(named(at(long([5900, 1100, 900, 700, 500, 400, 300, 200]).phone, ROOM.phone)), 3);
  const alike = long([5900, 900, 900, 800, 800, 700]);
  assert.deepEqual([ROOM.small, ROOM.narrow, ROOM.phone].map((r) => at(alike.phone, r)), [null, null, null]);
  assert.ok(at(alike.desk, ROOM.desk));
});

test("one category with 80% leaves the others no room: the list", () => {
  const map = long([8000, 500, 500, 400, 300, 300]);
  assert.deepEqual([at(map.phone, ROOM.phone), at(map.phone, ROOM.small)], [null, null]);
});

test("six that are alike fit everywhere that the text is not large, each with its own name", () => {
  const map = whereMap(lines([100, 100, 100, 100, 100, 100]))!;
  for (const rows of [at(map.phone, ROOM.small), at(map.phone, ROOM.phone), at(map.desk, ROOM.desk)]) assert.equal(named(rows), 6);
});

test("the more room, the more categories have a block of their own", () => {
  for (const totals of [DRAWN, [5900, 1100, 900, 700, 500, 400, 300, 200], [5200, 2100, 900, 800, 400, 300, 200]]) {
    const own = long(totals.slice(0, 8)).phone.map((l) => named(l.rows));
    assert.deepEqual(own, [...own].sort((a, b) => a - b), own.join());
  }
});

test("a name of thirty letters is in two lines where its block is high enough, and in one word there is the list", () => {
  const name = "Manutenção e reforma do quinta";
  assert.equal(name.length, 30);
  const six = (first: string) => whereMap(lines([100, 100, 100, 100, 100, 100], [{ name: first }]))!;
  assert.ok(at(six(name).phone, ROOM.phone));
  assert.equal(at(six("M".repeat(30)).phone, ROOM.phone), null);
});

test("amounts of one figure and of seven", () => {
  const same = (n: number) => whereMap(lines(Array(6).fill(n)))!;
  assert.ok(at(same(1).phone, ROOM.small) && at(same(1234567.89).phone, ROOM.phone));
});

test("there is no map with fewer than four categories, with none, nor with a refund; one of zero is not counted", () => {
  for (const totals of [[], [10], [30, 20, 10], [30, 20, 10, 0], [30, 20, 10, 5, -5]]) assert.equal(whereMap(lines(totals)), null, totals.join());
  assert.equal(named(at(whereMap(lines([30, 20, 10, 5]))!.phone, ROOM.phone)), 4);
});

test("nothing is cut from the width of an arrangement on, whatever the shares", () => {
  let seed = 7;
  const next = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  for (let n = 0; n < 300; n++) {
    const totals = Array.from({ length: 4 + Math.floor(next() * 7) }, () => Math.round(next() ** 2 * 500000) / 100 + 0.01).sort((a, b) => b - a);
    const map = whereMap(lines(totals, totals.map(() => ({ mark: next() < 0.3 ? "teto" : next() < 0.3 ? "costume" : null }))))!;
    for (const size of ["phone", "desk"] as const) {
      assert.ok(map[size].every((l, i) => i === 0 || l.least > map[size][i - 1].least));
      for (const { least, rows } of map[size]) for (const row of rows) for (const block of row.blocks) {
        const type = TYPE[block.small ? "small" : "large"];
        const wide = (least - GAP * (row.blocks.length - 1)) * block.wide;
        const high = (HEIGHTS[size] - GAP * (rows.length - 1)) * row.high - 2 * type.y;
        if (block.mark) assert.ok(wide + 1e-9 >= block.from + TYPE.mark.icon + type.x);
        assert.ok(wide - 2 * type.x + 1e-9 >= lettersOf(block.amount) * type.amount && high + 1e-9 >= type.nameLine + type.amountLine, `${totals} ${block.name}`);
      }
    }
  }
});

test("a category keeps its tint at every width, and no two have the same one", () => {
  const ids = ["a1", "b2", "c3", "d4", "e5", "f6"];
  const of = new Map(ids.map((id) => [id, tintsOf([id])[0]]));
  for (const order of [ids, [...ids].reverse(), ["c3", "a1", "e5", "b2", "f6", "d4"]]) {
    const tints = tintsOf(order);
    assert.deepEqual([...tints].sort(), [1, 2, 3, 4, 5, 6]);
    // Its own, but where a larger one has that already.
    tints.forEach((tint, i) => assert.ok(tint === of.get(order[i]) || order.slice(0, i).some((id) => of.get(id) === of.get(order[i]))));
  }
  assert.equal(new Set(tintsOf(["x", "x", "x", "x", "x"])).size, 5);
  for (const size of ["phone", "desk"] as const) {
    const seen = new Map<string, number>();
    for (const { rows } of whereMap(lines([5900, 1100, 900, 700, 500, 400, 300, 200]))![size]) for (const { line, tint } of rows.flatMap((r) => r.blocks)) if (line) assert.equal(seen.get(line.key) ?? tint, (seen.set(line.key, tint), tint));
  }
});
