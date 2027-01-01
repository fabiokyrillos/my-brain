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
/** One arrangement of the blocks. `least`: the width, in rem, from which it is the one that is shown, until that of the next; nothing in it is cut from there on. */
export type Layout = { least: number; rows: Row[] };
/** The arrangements for a phone and for a computer, by the width they need, the narrowest first; none where no width is enough. */
type WhereMap = { phone: Layout[]; desk: Layout[] };

/** The height of the map, in rem, on a phone and on a computer, and the gap between two blocks. */
export const HEIGHTS = { phone: 16.875, desk: 21.25 };
export const GAP = 0.3125;
/** How many of the largest have a block of their own, the first that fits; and the fewest categories that make a map. */
const OWN = [5, 4, 3];
const FEWEST = 4;
/** A row has at most so many blocks, and the map so many rows. */
const [IN_A_ROW, ROWS] = [3, 4];
/** The widths, in rem, at which the arrangement is chosen again: those of a phone of 320, 360, 375, 390, 402, 412, 430 px and of wider ones, and those of the column of a computer. */
const WIDTHS = { phone: [18, 20.5, 21.4375, 22.375, 23.125, 23.75, 24.875, 32, 44], desk: [20, 24, 29, 34, 40, 50] };
/** Rooms to spare that differ by less than this, in rem, are alike. */
const ALIKE = 0.75;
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

/**
 * The tint of each of the largest, the largest first: its own, by its id, and no two have the same, so that none that touch do
 * in any arrangement. The one that finds its own taken by a larger takes one that is of nobody.
 */
export function tintsOf(ids: string[]) {
  const own = ids.map(groundOf);
  const tints = own.map((tint, i) => (own.indexOf(tint) === i ? tint : 0));
  return tints.map((tint, i) => {
    if (tint > 0) return tint;
    let next = own[i];
    for (let n = 0; n < 6 && tints.includes(next); n++) next = (next % 6) + 1;
    return (tints[i] = next);
  });
}

/** Every way to put so many blocks in rows, each of them the largest first, the rows by the first of each, and the last block in the last row. */
function waysOf(count: number): number[][][] {
  const ways: number[][][] = [];
  const put = (i: number, rows: number[][]) => {
    if (i === count) {
      const last = rows.find((row) => row.includes(count - 1))!;
      return void ways.push([...rows.filter((row) => row !== last), last]);
    }
    rows.forEach((row, r) => row.length < IN_A_ROW && put(i + 1, rows.map((one, k) => (k === r ? [...row, i] : one))));
    if (rows.length < ROWS) put(i + 1, [...rows, [i]]);
  };
  put(0, []);
  return ways;
}

/** How far an arrangement is from having the largest first, as it is read. */
const turned = (way: number[][]) => way.flat().reduce((n, a, i, all) => n + all.slice(i + 1).filter((b) => b < a).length, 0);

type Piece = { line: MapLine | null; name: string; amount: string; total: number; tint: number };
/** What each block needs, beside what it is given: its part of its row, and what the gaps of the row take. */
type Need = { own: number; wide: number; gaps: number };
type Way = { rows: Row[]; needs: Need[]; least: number; turned: number };

/** One way to put the blocks in a map of this height, with what it needs; null where a row is too low for its words. */
function laidOut(pieces: Piece[], way: number[][], height: number): Way | null {
  const whole = sum(pieces.map((p) => p.total));
  const needs: Need[] = [];
  const rows: Row[] = [];
  for (const row of way) {
    const together = sum(row.map((i) => pieces[i].total));
    const high = together / whole;
    const room = inside(height, way.length) * high;
    const blocks: Block[] = [];
    for (const i of row) {
      const { line, name, amount, total, tint } = pieces[i];
      const wide = total / together;
      const small = wide < SMALL;
      const block: Block = { line, name, amount, mark: line?.mark ?? null, wide, small, tint, from: markFrom(name, amount, small, room) };
      const own = widthOf(block, room);
      if (own === null) return null;
      needs.push({ own, wide, gaps: GAP * (row.length - 1) });
      blocks.push(block);
    }
    rows.push({ high, blocks });
  }
  return { rows, needs, least: Math.ceil(Math.max(...needs.map((n) => n.own / n.wide + n.gaps)) * 100) / 100, turned: turned(way) };
}

/** What the tightest block of a map of this width has to spare. */
const spare = (way: Way, width: number) => Math.min(...way.needs.map((n) => (width - n.gaps) * n.wide - n.own));

/** Of the ways that fit this width, the one whose tightest block has the most to spare; among those that are alike, the one that has the largest first. */
function best(ways: Way[], width: number) {
  const fit = ways.filter((w) => w.least <= width).map((way) => ({ way, room: spare(way, width) }));
  const most = Math.max(...fit.map((f) => f.room));
  return fit.filter((f) => f.room >= most - ALIKE).sort((a, b) => a.way.turned - b.way.turned || b.room - a.room)[0]?.way ?? null;
}

/**
 * The map of the categories of a month, the largest first, in rows of one to three blocks: a row is as high as its share of
 * the whole, and each block as wide as its share of the row. The five largest have a block of their own where that fits, else
 * the four, else the three, and the others are in one, in the last row. Nobody knows here how wide the map will be, so it is
 * made for every width: each arrangement with the one from which it is shown. Null where there is no map: with fewer than four
 * categories, or with one that has less than nothing (a refund), which is part of no whole.
 */
export function whereMap(all: MapLine[]): WhereMap | null {
  const lines = all.filter((l) => l.total !== 0);
  if (lines.length < FEWEST || lines.some((l) => l.total < 0)) return null;
  const tints = tintsOf(lines.slice(0, OWN[0] + 1).map((l) => l.key));
  const tiers = OWN.map((n) => {
    // One alone past them has its own name.
    const own = lines.slice(0, lines.length === n + 1 ? n + 1 : n);
    const others = lines.slice(own.length);
    const pieces = own.map((line, i): Piece => ({ line, name: line.name, amount: bareMoney(line.total), total: line.total, tint: tints[i] }));
    if (others.length === 0) return pieces;
    const total = sum(others.map((l) => l.total));
    return [...pieces, { line: null, name: `Outras ${others.length}`, amount: bareMoney(total), total, tint: 0 }];
  });
  const layouts = (height: number, widths: number[]) => {
    const ways = tiers.map((pieces) => waysOf(pieces.length).flatMap((way) => laidOut(pieces, way, height) ?? []));
    const narrowest = ways.filter((tier) => tier.length > 0).map((tier) => Math.min(...tier.map((w) => w.least)));
    const shown: Layout[] = [];
    for (const width of [...new Set([...widths, ...narrowest])].sort((a, b) => a - b)) {
      const tier = ways.find((some) => some.some((w) => w.least <= width));
      const way = tier && best(tier, width);
      if (way && way.rows !== shown.at(-1)?.rows) shown.push({ least: width, rows: way.rows });
    }
    return shown;
  };
  return { phone: layouts(HEIGHTS.phone, WIDTHS.phone), desk: layouts(HEIGHTS.desk, WIDTHS.desk) };
}

/** Kept on the device, and read by the server: that the list was chosen in the place of the map. */
export const LIST_COOKIE = "para-onde-foi-em-lista";
