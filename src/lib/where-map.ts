// The map of "Para onde foi": the blocks of the categories of a month, each as large as its share. It makes no figure: it says
// which blocks there are, how large each is, of which tint, and how wide the map has to be for every name and amount to be whole.

import { bareMoney, sum } from "./finance.ts";
import { groundOf } from "./trip-days.ts";

/** What a block says besides its name and its amount: one thing at most. */
export type MapMark = "teto" | "costume";
export type MapLine = { key: string; name: string; total: number; mark: MapMark | null };
/** `line`: null for the block of the others. `wide`, `high`: its part of the row, and of the map, from 0 to 1. `tint`: from 1 to 6, 0 for the others. `small`: its letters are the small ones. `from`: where its mark may begin, from its left edge, in rem: after the amount, where it is too low for the two to stand one over the other. */
export type Block = { line: MapLine | null; name: string; amount: string; mark: MapMark | null; wide: number; small: boolean; tint: number; from: number };
export type Row = { high: number; blocks: Block[] };
/** `phone`, `desk`: the least width, in rem, at which nothing in it is cut, by the height that it has there; null when none is enough. */
export type WhereMap = { rows: Row[]; phone: number | null; desk: number | null };

/** The height of the map, in rem, on a phone and on a computer, and the gap between two blocks. */
export const HEIGHTS = { phone: 16.875, desk: 21.25 };
export const GAP = 0.3125;
/** The categories that have a block of their own, and the fewest that make a map. */
const [LARGEST, FEWEST] = [5, 4];
/** The first stands with the fourth, the second with the fifth, the third with the others. */
const PAIRS = [[0, 3], [1, 4], [2, 5]];
/** Under this part of its row a block has the small letters. */
const SMALL = 0.32;

/** The measures of a block, in rem: its padding at the sides and over and under, the size and the line of its name and of its amount, and those of its mark, whose word gives way where there is room for its icon alone. */
export const TYPE = {
  large: { x: 0.6875, y: 0.5, name: 0.875, nameLine: 1.125, amount: 0.8125, amountLine: 1.0625 },
  small: { x: 0.4375, y: 0.4375, name: 0.78125, nameLine: 1, amount: 0.75, amountLine: 1 },
  mark: { size: 0.75, line: 1, icon: 0.875, gap: 0.375 },
};

/** What a letter takes at the most, in parts of its size, in the semibold of a name, as measured in the font of the app; with an accent, what it does without. */
const LETTERS: [string, number][] = [["ijlI.,:;'’ ", 0.27], ["1f/", 0.37], ["rt()", 0.43], ["askvxzEFJLZ27-", 0.58], ["ceghnouyPST3", 0.61], ["bdpqBKRXY45689", 0.66], ["ACDHNUV0", 0.74], ["GOQ&", 0.79], ["w", 0.82], ["mM", 0.94]];
const WIDEST = 1.02;
export const lettersOf = (text: string) => [...text.normalize("NFD").replace(/\p{M}/gu, "")].reduce((n, c) => n + (LETTERS.find(([group]) => group.includes(c))?.[1] ?? WIDEST), 0);

/** The narrowest that a name can be in so many lines, which only end between two words. */
function nameWidth(name: string, lines: number) {
  const words = name.split(" ");
  const whole = lettersOf(name);
  if (lines < 2 || words.length < 2) return whole;
  return Math.min(...words.slice(1).map((_, i) => Math.max(lettersOf(words.slice(0, i + 1).join(" ")), lettersOf(words.slice(i + 1).join(" ")))));
}

/** How wide a block of this height has to be, both in rem; null when it is too low for what it says. */
function widthOf({ name, amount, mark, small, from }: Block, height: number) {
  const type = TYPE[small ? "small" : "large"];
  const lines = Math.floor((height - 2 * type.y - type.amountLine) / type.nameLine);
  if (lines < 1) return null;
  const foot = Math.max(lettersOf(amount) * type.amount + type.x, mark ? from + TYPE.mark.icon : 0);
  return Math.max(nameWidth(name, lines) * type.name + type.x, foot) + type.x;
}

/** Where the mark of a block may begin: at its padding when it is always under the amount, whatever the lines that the name takes. */
function markFrom(name: string, amount: string, small: boolean, height: number) {
  const type = TYPE[small ? "small" : "large"];
  const under = (name.includes(" ") ? 2 : 1) * type.nameLine + type.amountLine + TYPE.mark.line <= height - 2 * type.y;
  return type.x + (under ? 0 : lettersOf(amount) * type.amount + TYPE.mark.gap);
}

/** What the gaps leave of the height of the map. */
const inside = (height: number, rows: number) => height - GAP * (rows - 1);

/** The least width at which every block of a map of this height holds what it says, rounded up. */
function leastWidth(rows: Row[], height: number) {
  const room = inside(height, rows.length);
  const needs = rows.flatMap((row) =>
    row.blocks.map((block) => {
      const own = widthOf(block, room * row.high);
      return own === null ? null : own / block.wide + GAP * (row.blocks.length - 1);
    }),
  );
  return needs.some((n) => n === null) ? null : Math.ceil(Math.max(...(needs as number[])) * 100) / 100;
}

/** The tint of each of the largest, by its own id. Where two that touch would have the same one, the smaller takes the next that is free. */
export function tintsOf(ids: string[]) {
  const tints: number[] = [];
  const rowOf = (i: number) => PAIRS.findIndex((pair) => pair.includes(i));
  ids.forEach((id, i) => {
    const near = tints.filter((_, j) => Math.abs(rowOf(j) - rowOf(i)) <= 1);
    let tint = groundOf(id);
    while (near.includes(tint)) tint = (tint % 6) + 1;
    tints.push(tint);
  });
  return tints;
}

/**
 * The map of the categories of a month, the largest first: the five largest and, in one block, the others, in three rows of
 * two. A row is as high as its share of the whole, and each block as wide as its share of the row. Null where there is no map:
 * with fewer than four categories, or with one that has less than nothing (a refund), which is part of no whole.
 */
export function whereMap(all: MapLine[]): WhereMap | null {
  const lines = all.filter((l) => l.total !== 0);
  if (lines.length < FEWEST || lines.some((l) => l.total < 0)) return null;
  // One alone past the largest has its own name.
  const own = lines.slice(0, lines.length === LARGEST + 1 ? LARGEST + 1 : LARGEST);
  const others = lines.slice(own.length);
  const tints = tintsOf(own.map((l) => l.key));
  const amounts = [...own.map((l) => l.total), ...(others.length > 0 ? [sum(others.map((l) => l.total))] : [])];
  const whole = sum(amounts);
  const pairs = PAIRS.map((pair) => pair.filter((i) => i < amounts.length)).filter((pair) => pair.length > 0);
  const rows = pairs.map((pair): Row => {
    const together = sum(pair.map((i) => amounts[i]));
    return {
      high: together / whole,
      blocks: pair.map((i) => {
        const line = own[i] ?? null;
        const [wide, name, amount] = [amounts[i] / together, line?.name ?? `Outras ${others.length}`, bareMoney(amounts[i])];
        const small = wide < SMALL;
        return { line, name, amount, mark: line?.mark ?? null, wide, small, tint: tints[i] ?? 0, from: markFrom(name, amount, small, inside(HEIGHTS.phone, pairs.length) * (together / whole)) };
      }),
    };
  });
  return { rows, phone: leastWidth(rows, HEIGHTS.phone), desk: leastWidth(rows, HEIGHTS.desk) };
}

/** Kept on the device, and read by the server: that the list was chosen in the place of the map. */
export const LIST_COOKIE = "para-onde-foi-em-lista";
