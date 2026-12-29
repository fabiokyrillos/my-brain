/**
 * What a finger does to a large photo: where a swipe ends, how large two fingers make it, and how far it may be moved.
 * Lengths in px of the window. No imports; tested in photo-moves.test.ts.
 */

/** The most that a photo is made larger, and what a double tap makes of it. */
export const LARGEST = 3;
export const TAPPED = 2.5;
/** How far a finger goes before it is a move, and not a tap. */
export const SLACK = 8;
/** Of the width of the window, what a slow swipe has to cross; of a fast one, how fast it is, in px for each ms, and the least it goes. */
const PART = 0.3;
const FAST = 0.4;
const LEAST = 24;
/** How far down a slow one closes the photo. */
const DOWN = 110;

/** The photo as it stands: `s` times its size, moved by `x` and `y` from the middle. */
export type Zoom = { s: number; x: number; y: number };
export const WHOLE: Zoom = { s: 1, x: 0, y: 0 };
export type Size = { width: number; height: number };

/** What a move is, once it is one. A photo that is larger is moved by one finger, but downwards when its top is already in sight. */
export function kindOf(dx: number, dy: number, large: boolean, atTop: boolean): "side" | "down" | "pan" | "none" | null {
  if (Math.hypot(dx, dy) < SLACK) return null;
  const upright = Math.abs(dy) > Math.abs(dx);
  if (large) return upright && dy > 0 && atTop ? "down" : "pan";
  if (!upright) return "side";
  return dy > 0 ? "down" : "none";
}

/** Whether a swipe let go of at `dx`, at `speed`, passes: 1 to the next, -1 to the one before, 0 to stay. */
export function passes(dx: number, speed: number, width: number, first: boolean, last: boolean): -1 | 0 | 1 {
  const to = dx < 0 ? 1 : -1;
  if (to === 1 ? last : first) return 0;
  const fast = Math.abs(speed) >= FAST && Math.abs(dx) >= LEAST;
  // Fast the other way, it was given up.
  if (fast) return Math.sign(speed) === Math.sign(dx) ? to : 0;
  return Math.abs(dx) > width * PART ? to : 0;
}

/** Whether one let go of at `dy` downwards closes the photo. */
export const closes = (dy: number, speed: number) => (Math.abs(speed) >= FAST && dy >= LEAST ? speed > 0 : dy > DOWN);

/** With nothing beyond, the photo goes only a part of the way that the finger goes. */
export const held = (dx: number, first: boolean, last: boolean) => ((dx > 0 && first) || (dx < 0 && last) ? dx * 0.3 : dx);

/** The size at which a photo is whole in the window, as large as fits. */
export function fitted(photo: Size, box: Size): Size {
  if (!(photo.width > 0 && photo.height > 0)) return box;
  const by = Math.min(box.width / photo.width, box.height / photo.height);
  return { width: photo.width * by, height: photo.height * by };
}

/** How far it may be moved to each side of the middle: never past its own edge, and not at all where it is smaller than the window. */
export const reach = (s: number, shown: Size, box: Size) => ({ x: Math.max(0, (shown.width * s - box.width) / 2), y: Math.max(0, (shown.height * s - box.height) / 2) });

const between = (n: number, most: number) => Math.min(Math.max(n, -most), most) + 0;
export function within(z: Zoom, shown: Size, box: Size): Zoom {
  const s = Math.min(Math.max(z.s, 1), LARGEST);
  const most = reach(s, shown, box);
  return { s, x: between(z.x, most.x), y: between(z.y, most.y) };
}

/** Made `s` times its size around a point, given from the middle of the window, which stays where it is; `to`: where the fingers have taken it. */
export function around(z: Zoom, s: number, from: { x: number; y: number }, to = from): Zoom {
  const by = s / z.s;
  return { s, x: to.x - (from.x - z.x) * by, y: to.y - (from.y - z.y) * by };
}
