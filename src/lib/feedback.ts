/**
 * The times of what the app answers (docs/REDESIGN.md, 7), and the two questions about a page that is kept. No imports, so
 * that a test reads it.
 */

/** How long a ticked row stays in sight before it goes, in ms. */
export const HOLD = 400;
/** A page seen again: up to this age it stays as it is; older, it is read again behind. */
export const FRESH = 30_000;
/** Out of sight for longer than this, the app reads its page again when it comes back. */
export const AWAY = 5 * 60_000;

/** Whether a page first seen at `first` is old enough to be read again at `now`; one never seen has just been read. */
export const isDue = (first: number | undefined, now: number) => first !== undefined && now - first > FRESH;

/** Whether the app was away for long: since `left`, when it went out of sight, or null while it was in it. */
export const wasAway = (left: number | null, now: number) => left !== null && now - left > AWAY;
