/** What the motions of the app share: those of a page (`moves.ts`), of a page on its way (`scene.ts`) and of a photo (`photo-viewer.tsx`). */
export const STANDARD = "cubic-bezier(0.2, 0, 0, 1)"; // --ease-standard

export const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
/** Whether something lies over the page and holds it: nothing moves under it. */
export const isCovered = () => document.querySelector("dialog:modal") !== null;

/**
 * Moves something. A page that comes takes the browser a moment to
 * draw, which WebKit would count as part of the motion: it stands at its beginning until that is done, two frames later.
 */
export function play(what: Element, frames: PropertyIndexedKeyframes, timing: KeyframeAnimationOptions) {
  const motion = what.animate(frames, timing);
  motion.pause();
  requestAnimationFrame(() => requestAnimationFrame(() => motion.play()));
  return motion;
}
