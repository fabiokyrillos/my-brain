/**
 * The stars of a visit or a dish: what a press, a key or a drag makes of them. They move in halves, from 1 to 5; a rating
 * saved with other decimals, such as 4,3, stays as it is until the person touches it. Tested in stars.test.ts.
 */

const LEAST = 1;
const MOST = 5;
const within = (n: number) => Math.min(MOST, Math.max(LEAST, n));

/** The rating under a finger: `at`, how far along the five stars it is, from 0 to 1. The half of a star that it is on counts whole. */
export const starsAt = (at: number) => within(Math.ceil(Math.min(1, Math.max(0, at)) * 10) / 2);

/** The next half up or down, as the arrows of the keyboard ask: from 4,3 to 4,5 or to 4. With none, the first press up is 1. */
export function stepStars(now: number | null, up: boolean) {
  if (now === null) return up ? LEAST : null;
  const halves = Math.round(now * 100) / 50;
  return within((up ? Math.floor(halves) + 1 : Math.ceil(halves) - 1) / 2);
}

/** As a person writes it, and as a form sends it: "4", "4,5", "4,3"; "" for none. */
export const typedStars = (n: number | null) => (n === null ? "" : String(n).replace(".", ","));

/** What a screen reader hears of them: "4,5 de 5". */
export const starsText = (n: number | null) => (n === null ? "sem nota" : `${typedStars(n)} de ${MOST}`);

/** How much of a star is filled, from 0 to 1; `i`: its place, from 0. */
export const filledOf = (n: number | null, i: number) => Math.min(1, Math.max(0, Math.round(((n ?? 0) - i) * 100) / 100));
