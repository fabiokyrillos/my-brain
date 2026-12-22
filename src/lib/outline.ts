/**
 * The outline of one country or state, cut from a map of `public/maps/` and fitted to its own box. Those maps hold only
 * straight lines: "M x y l dx dy …z", or "m" with the pairs right after it. No imports.
 */

type Point = [number, number];
/** Left, top, right, bottom. */
export type Box = [number, number, number, number];
type Shape = { points: Point[]; area: number; box: Box };

/** The separate shapes of a path: a mainland and its islands. */
function shapesOf(d: string): Shape[] {
  const shapes: Shape[] = [];
  let [x, y] = [0, 0];
  for (const [, command, rest] of d.matchAll(/([Mm])([^Mm]*)/g)) {
    const numbers = (rest.match(/-?\d*\.?\d+/g) ?? []).map(Number);
    const points: Point[] = [];
    for (let i = 0; i + 1 < numbers.length; i += 2) {
      [x, y] = command === "M" && i === 0 ? [numbers[0], numbers[1]] : [x + numbers[i], y + numbers[i + 1]];
      points.push([x, y]);
    }
    if (points.length === 0) continue;
    [x, y] = points[0]; // "z" goes back to where the shape began
    const [xs, ys] = [points.map((p) => p[0]), points.map((p) => p[1])];
    const area = Math.abs(points.reduce((sum, [ax, ay], i) => sum + ax * points[(i + 1) % points.length][1] - points[(i + 1) % points.length][0] * ay, 0)) / 2;
    shapes.push({ points, area, box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] });
  }
  return shapes;
}

const gap = (a: Box, b: Box) => Math.max(a[0] - b[2], b[0] - a[2], a[1] - b[3], b[1] - a[3], 0);
const joined = (a: Box, b: Box): Box => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])];
const size = (b: Box) => Math.max(b[2] - b[0], b[3] - b[1]);

/** The mainland with what is large or near it. Islands far away would make the rest too small to be recognised. */
function mainOf(shapes: Shape[]) {
  const [first, ...others] = [...shapes].sort((a, b) => b.area - a.area);
  const main = [first, ...others.filter((s) => s.area > first.area / 5)];
  let box = main.map((s) => s.box).reduce(joined);
  const near = size(box) * 0.12;
  let left = others.filter((s) => !main.includes(s));
  for (let more = left; (more = left.filter((s) => gap(s.box, box) < near)).length > 0; left = left.filter((s) => !more.includes(s))) {
    main.push(...more);
    box = more.map((s) => s.box).reduce(joined, box);
  }
  return { box, shapes: main.filter((s) => s === first || size(s.box) > size(box) / 120) };
}

/** The shape with this id in the text of a map, as a picture of its own; null when the map has none. */
export function outlineOf(map: string, id: string): string | null {
  const path = map.split("<path").find((p) => p.includes(` id="${id}"`));
  const d = path && /\sd="([^"]*)"/.exec(path)?.[1];
  const all = d ? shapesOf(d) : [];
  if (all.length === 0) return null;
  const { box, shapes } = mainOf(all);
  const scale = 400 / size(box);
  const at = ([px, py]: Point) => `${((px - box[0]) * scale).toFixed(1)} ${((py - box[1]) * scale).toFixed(1)}`;
  const [width, height] = [(box[2] - box[0]) * scale, (box[3] - box[1]) * scale].map((n) => n.toFixed(1));
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}"><path d="${shapes.map((s) => `M${s.points.map(at).join("L")}Z`).join("")}"/></svg>`;
}

/** Where a region is on its map, without the islands far away: what the map goes to when its group is chosen. */
export const boxOf = (d: string): Box | null => {
  const all = shapesOf(d);
  return all.length > 0 ? mainOf(all).box : null;
};

/** The part of a map, `width` by `height`, that holds those boxes with a margin: in the map's own proportions, never past its edges, and never under a third of it. With no box, all of it. */
export function frameOf(boxes: Box[], width: number, height: number) {
  if (boxes.length === 0) return { x: 0, y: 0, scale: 1 };
  const [left, top, right, bottom] = boxes.reduce(joined);
  const scale = Math.min(1, Math.max(1 / 3, ((right - left) / width) * 1.25, ((bottom - top) / height) * 1.25));
  const from = (middle: number, whole: number) => Math.min(Math.max(middle - (whole * scale) / 2, 0), whole * (1 - scale));
  return { x: from((left + right) / 2, width), y: from((top + bottom) / 2, height), scale };
}
