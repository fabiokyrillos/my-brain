/** The two heights of a sheet on a phone: about half of what is in view, and nearly all of it. The style says the same (`[data-over]`). */
export type Height = "medium" | "large";
/** What holds only buttons is as high as they are, up to the medium height. */
export const FIT = "fit";
export type Heights = Record<Height, number>;

export const heightsOf = (view: number): Heights => ({ medium: view * 0.5, large: view * 0.92 });

/** Where a sheet stands while the finger asks for it to be `wanted` tall: never over the large height, and under the medium one it goes down whole. */
export function placeOf(wanted: number, { medium, large }: Heights) {
  return { height: Math.min(Math.max(wanted, medium), large), down: Math.max(medium - wanted, 0) };
}

/** Where it goes when it is let go at `wanted`, with the finger at `speed` (pixels in a millisecond, downwards): the nearest height to where it was heading, or away. */
export function landing(wanted: number, speed: number, { medium, large }: Heights): Height | "away" {
  const heading = wanted - speed * 150;
  if (heading < medium * 0.65) return "away";
  return heading > (medium + large) / 2 ? "large" : "medium";
}
