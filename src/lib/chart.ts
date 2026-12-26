// The geometry of the charts and of the bars: ratios, places and lengths, in pixels or in parts of a whole. It makes no
// figure: what it gets is what the database gave, and nothing that it gives is ever written as an amount.

const clamp = (value: number, least: number, most: number) => Math.min(Math.max(value, least), most);

// The bars.

/** How much of a whole a part is, from 0 to 1: nothing of a whole that is not above zero. */
export const ratio = (part: number, whole: number) => (whole > 0 ? clamp(part / whole, 0, 1) : 0);

/** What a piece of a bar is: what there is, the other of two, what is of neither, what is still to come, and what there is or is to come past a limit. */
export type Look = "done" | "other" | "share" | "none" | "coming" | "past" | "past-coming" | MonthLook | `${Exclude<MonthLook, "left">}-past`;
/** The pieces of a month of the account: what left it, what is due, what is foreseen to leave, and what is left. */
type MonthLook = "paid" | "due" | "foreseen" | "left";
/** `size`: how much of the bar, from 0 to 1. */
export type Piece = { size: number; look: Look };

/** A whole in what is done of it and what is still to come. */
export const twoPieces = (done: number, coming: number): Piece[] => [
  { size: ratio(done, done + coming), look: "done" },
  { size: ratio(coming, done + coming), look: "coming" },
];

/**
 * The bar of what has a limit: what was spent, then what is still to come, each cut where it passes the limit, and the
 * `mark`, where the limit is. Up to the limit the bar ends in it; past it the bar ends in what was reached, so that from
 * the start to the mark is the limit, and the lengths stand to one another as the amounts do.
 */
export function limitPieces({ limit, spent, coming }: { limit: number; spent: number; coming: number }): { mark: number; pieces: Piece[] } {
  const [reached, all] = [Math.max(spent, 0), Math.max(spent + coming, 0)];
  const end = Math.max(limit, reached, all);
  const cut = (from: number, to: number, look: Look): Piece => ({ size: ratio(to - from, end), look });
  return {
    mark: ratio(limit, end),
    pieces: [
      cut(0, Math.min(reached, limit), "done"),
      cut(limit, reached, "past"),
      cut(Math.min(reached, limit), Math.min(all, limit), "coming"),
      cut(Math.max(reached, limit), all, "past-coming"),
    ].filter((p) => p.size > 0),
  };
}

/** The bar of one of a list, on the scale of the `largest`: what was spent, then what is still to come, which ends where both do. A refund makes neither longer. */
export function sharePieces({ spent, coming, largest }: { spent: number; coming: number; largest: number }): Piece[] {
  const [reached, all] = [Math.max(spent, 0), Math.max(spent + coming, 0)];
  return [
    { size: ratio(reached, largest), look: "share" as const },
    { size: ratio(all - reached, largest), look: "coming" as const },
  ].filter((p) => p.size > 0);
}

/**
 * The bar of a month of the account. Its whole is the larger of what comes in and of what leaves; on it stand, one after the
 * other, what left, what is due and what is foreseen, then what is left. When more leaves than comes in, the `mark` is where
 * the income ends, and each is cut there. None begins before the end of another (a refund may be foreseen): together they
 * are never more than the whole. Counted in cents, so that nothing is left of a month that ends in zero.
 */
export function monthPieces(of: { income: number; paid: number; due: number; foreseen: number }): { mark?: number; pieces: Piece[] } {
  const [income, paid, due, foreseen] = [of.income, of.paid, of.due, of.foreseen].map((v) => Math.round(v * 100));
  const out = paid + due + foreseen;
  const whole = Math.max(income, out);
  let at = 0;
  const upTo = (end: number, look: Look, past: Look = look): Piece[] => {
    const [from, to] = [at, clamp(end, at, Math.max(whole, at))];
    const line = clamp(income, from, to);
    at = to;
    return [
      { size: ratio(line - from, whole), look },
      { size: ratio(to - line, whole), look: past },
    ];
  };
  return {
    ...(out > income ? { mark: ratio(income, whole) } : {}),
    pieces: [...upTo(paid, "paid", "paid-past"), ...upTo(paid + due, "due", "due-past"), ...upTo(out, "foreseen", "foreseen-past"), ...upTo(income, "left")].filter((p) => p.size > 0),
  };
}

// The columns.

/** At most so many steps from the lowest line of a scale to the highest, more or less one. */
const STEPS = 4;

/** The scale of a chart that holds these values and zero: its lines, from the lowest, a round step apart, the first and the last at or past every value. */
export function scaleOf(values: number[]) {
  const [up, down] = [Math.max(0, ...values), Math.max(0, ...values.map((v) => -v))];
  if (up + down === 0) return [0];
  const about = (up + down) / STEPS;
  const unit = 10 ** Math.floor(Math.log10(about));
  const step = ([1, 2, 2.5, 5, 10].find((s) => s * unit >= about * 0.999999) ?? 10) * unit;
  // The least bit over a line, as sums of cents have it, is on it.
  const [first, last] = [-Math.ceil(down / step - 1e-9), Math.ceil(up / step - 1e-9)];
  return Array.from({ length: last - first + 1 }, (_, i) => Number(((first + i) * step).toPrecision(12)));
}

/** How far from the top of a plot of this height a value is, on a scale of `scaleOf`. */
export function placeOf(value: number, lines: number[], height: number) {
  const [low, high] = [lines[0], lines[lines.length - 1]];
  return high === low ? height : ((high - value) / (high - low)) * height;
}

/** The widest column, alone in its month or one of two. */
const WIDEST = [24, 14];

/** The columns of a plot of this width: how wide each is, and where the one of a month and a series begins. */
export function columnsOf(count: number, series: number, width: number) {
  const slot = width / count;
  const gap = series > 1 ? Math.min(2, slot * 0.1) : 0;
  const wide = Math.min(WIDEST[series > 1 ? 1 : 0], (slot * 0.76 - gap * (series - 1)) / series);
  const all = wide * series + gap * (series - 1);
  return { slot, wide, left: (month: number, of: number) => slot * (month + 0.5) - all / 2 + of * (wide + gap) };
}

/** The outline of a column from the line of zero to its end, the only side with round corners. One that would be too short to be seen is 2 px. */
export function columnPath(left: number, wide: number, zero: number, end: number) {
  const up = end <= zero;
  const long = Math.max(Math.abs(zero - end), 2);
  const r = Math.min(4, wide / 2, long);
  const [to, turn] = [up ? zero - long : zero + long, up ? r : -r];
  const n = (v: number) => Number(v.toFixed(2));
  return `M${n(left)} ${n(zero)}V${n(to + turn)}Q${n(left)} ${n(to)} ${n(left + r)} ${n(to)}H${n(left + wide - r)}Q${n(left + wide)} ${n(to)} ${n(left + wide)} ${n(to + turn)}V${n(zero)}Z`;
}

/**
 * A column in pieces, one on top of the other from the line of zero: where each begins and ends, on the scale of the values.
 * It is as high as its `whole`, which the pieces never pass: a part may be under zero (a refund that is foreseen), and then
 * those under it end where the whole does. A whole under zero is one piece, that of what makes it so. Counted in cents.
 */
export function stackOf(whole: number, parts: number[]): { part: number; from: number; to: number }[] {
  const all = Math.round(whole * 100);
  if (all < 0) return [{ part: parts.indexOf(Math.min(...parts)), from: 0, to: whole }];
  let [at, sum] = [0, 0];
  return parts
    .map((value, part) => {
      sum += Math.round(value * 100);
      const from = at;
      at = clamp(sum, at, all);
      return { part, from: from / 100, to: at / 100 };
    })
    .filter((p) => p.to > p.from);
}

/** Where the name of a line that crosses the columns at `level` stands: at its right end, or its left one, whichever has no column that passes the line in its half; else over the plot. */
export function levelEnd(wholes: number[], level: number): "right" | "left" | "over" {
  const half = Math.ceil(wholes.length / 2);
  const free = (some: number[]) => some.every((v) => v <= level);
  return free(wholes.slice(-half)) ? "right" : free(wholes.slice(0, half)) ? "left" : "over";
}

/** Which month is under a point of a plot, the first or the last one for a point past an end. */
export const monthAt = (x: number, width: number, count: number) => (width > 0 ? clamp(Math.floor((x / width) * count), 0, count - 1) : 0);

const numberOf = (month: string) => Number(month.slice(0, 4)) * 12 + Number(month.slice(5, 7));

/** The months (`YYYY-MM`) in runs with none missing between them, by their places: a line is never drawn over a month that is not there. */
export function runsOf(months: string[]) {
  const runs: number[][] = [];
  months.forEach((m, i) => {
    if (i > 0 && numberOf(m) === numberOf(months[i - 1]) + 1) runs[runs.length - 1].push(i);
    else runs.push([i]);
  });
  return runs;
}

/** Whether a month has its name under the plot when only one of each `every` has: counted from the first January, or from the month at `from`, which always has. */
export function isNamed(months: string[], at: number, every: number, from = Math.max(months.findIndex((m) => m.endsWith("-01")), 0)) {
  return (((at - from) % every) + every) % every === 0;
}
