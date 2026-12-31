import "./scenes.css";
import type { Scene } from "@/lib/scene-of";

/**
 * The drawings of the scenes, which `scenes.css` moves. This file and that one are fetched when the app is idle, never
 * with a page nor at a press. Each part that moves is an element of its own with its own `<svg>`: WebKit moves an element
 * without the scripts, and never what is inside an `<svg>`. A part is as large as the circle, 200 by 200, so that its
 * motion is said in that measure, or has a `box` of its own when it only turns, grows or fades.
 */
const C = {
  night: "#221b36", dusk: "#2f2650", hill: "#473a78", violet: "#4a3a86", lilac: "#8c7bc9", dark: "#120d20", seam: "#584b8a", unlit: "#4b3f74",
  sun: "#ffc933", orange: "#ffb01f", ray: "#ff9f1c", shine: "#ffc95a", morning: "#ffdf94", halo: "#fff3cf", coin: "#ffd970", mark: "#c97a00",
  mint: "#bfe0d5", mist: "#d3ebe3", shade: "#93c4b5", card: "#7c6fe0", chip: "#c9c3f7", white: "#fff",
  star: "#ffe9a8", moon: "#fff0b3", smoke: "#cfc7ea", brick: "#a8452a", wall: "#fbf0dc", beam: "#e6d3b3", roof: "#ee7752", lamp: "#ffd45c", leaf: "#3f9c78", sprout: "#5cb893",
  sky: "#bcd6f2", day: "#ffdf7d", cloud: "#dcebfa", far: "#8fb4de", near: "#4d9a78", heart: "#ec5476", rose: "#ff8199", gleam: "#ffd0da", skin: "#f3c19a", tan: "#e9b088", hair: "#7a3b22", basket: "#c9843f", rim: "#e3a257", weave: "#a5672b",
  lavender: "#d5cffa", haze: "#e4e0fc", lees: "#aba0e6", ink: "#cfc8dd", key: "#6f61b8", green: "#0b6b4a", faint: "#7bb8a4", bar: "#8f84e6", jade: "#5cc4a4",
  peach: "#ffd9b8", blush: "#ffe6cf", clay: "#eab588", line: "#e6ddcc", lawn: "#cfe3b4", dew: "#dfedca", moss: "#a5c282", crust: "#c17f35", bag: "#d9964a", cream: "#fff0dc", blue: "#7fb2e6",
  pink: "#ffc9d6", ruby: "#d43f63", dawn: "#ffc98a", glow: "#ffdca6", ember: "#ff9f6b", vapour: "#ffe9cc", tower: "#a08fd6", block: "#6f5fb5", teal: "#1f6f66", pool: "#2a8479", steel: "#cdd5e6", edge: "#a9b4cc",
  dusty: "#c8d7ea", dusted: "#dbe6f3", ring: "#b9b2cc", words: "#d8d2e8",
  plum: "#e2d1ec", veil: "#efe3f5", wine: "#bfa3cf", gold: "#e6c669", indigo: "#6457b8", iris: "#7568c9", sea: "#a9dccf",
};

type Box = [x: number, y: number, width: number, height: number];
const svg = (body: string, box: Box = [0, 0, 200, 200]) => `<svg viewBox="${box.join(" ")}">${body}</svg>`;
/** What moves together: `kind` names its motion. */
const move = (kind: string, inside: string, style = "") => `<i class="${kind}" style="${style}">${inside}</i>`;
const part = (kind: string, body: string, style = "") => move(kind, svg(body), style);
const place = ([x, y, width, height]: Box) => `left:${x / 2}%;top:${y / 2}%;width:${width / 2}%;height:${height / 2}%;`;
const small = (kind: string, box: Box, body: string, style = "") => move(kind, svg(body, box), place(box) + style);
/** A plain rectangle needs no drawing. */
const paint = (colour: string, [, , width, height]: Box, round: number) => `background:${colour};border-radius:${(round / width) * 100}%/${(round / height) * 100}%;`;
const tile = (kind: string, box: Box, round: number, colour: string, style = "") => move(kind, "", place(box) + paint(colour, box, round) + style);
const from = (x: number, y: number) => `transform-origin:${x / 2}% ${y / 2}%;`;
const at = (seconds: number) => `animation-delay:${seconds}s;`;
const ground = (colour: string) => `<rect width="200" height="200" fill="${colour}"/>`;
const dot = (x: number, y: number, r: number, colour: string) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${colour}"/>`;
const box = (x: number, y: number, width: number, height: number, round: number, colour: string) => `<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="${round}" fill="${colour}"/>`;
const oval = (x: number, y: number, rx: number, ry: number, colour: string) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${colour}"/>`;
const shape = (colour: string, d: string) => `<path fill="${colour}" d="${d}"/>`;
const stroke = (colour: string, width: number, d: string) => `<path fill="none" stroke="${colour}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" d="${d}"/>`;
/** Its lowest point is at `x`, `y`. */
const heart = (x: number, y: number, size: number, colour: string) => `<path transform="translate(${x} ${y}) scale(${size})" fill="${colour}" d="M0 0C-11-7-10-17-4.5-17q3.5 0 4.5 4.5q1-4.5 4.5-4.5C10-17 11-7 0 0z"/>`;

const today = () => [
  svg(ground(C.morning)),
  part("dawn", ground(C.violet)),
  part("halo", dot(100, 98, 44, C.halo)),
  move("up", [
    part("ray", `<path stroke="${C.ray}" stroke-width="7" stroke-linecap="round" d="M100 42v13M100 141v13M44 98h13M143 98h13M60.4 58.4l9.2 9.2M130.4 128.4l9.2 9.2M60.4 137.6l9.2-9.2M130.4 67.6l9.2-9.2"/>`),
    svg(dot(100, 98, 31, C.orange) + dot(92, 90, 18, C.shine)),
  ].join("")),
  part("cloud", `<g fill="${C.white}"><rect x="96" y="60" width="58" height="17" rx="8.5"/><circle cx="118" cy="58" r="13"/><circle cx="134" cy="62" r="9"/></g>`, `animation-duration:11s;${at(-3)}`),
  move("fly", [["M40 52q6-8 11 0q5-8 11 0", [38, 46, 26, 8], 0], ["M66 40q5-7 9 0q4-7 9 0", [64, 34.25, 22, 8], -0.3]].map(([d, box, delay]) => small("flap", box as Box, `<path fill="none" stroke="${C.violet}" stroke-width="3" stroke-linecap="round" d="${d}"/>`, at(delay as number))).join("")),
  svg(`<path d="M-10 156q46-42 96-12t124-22v90H-10z" fill="${C.lilac}"/><path d="M-10 172q60-34 112-10t110-10v60H-10z" fill="${C.violet}"/><path d="M-10 190q70-26 220-4v30H-10z" fill="${C.night}"/>`),
];

const twinkle = (d: string, x: number, y: number, delay: number) => small("star", [x, y, 20, 20], `<path fill="${C.white}" d="${d}"/>`, at(delay));
const money = () => [
  svg(`${ground(C.mint)}${dot(154, 48, 30, C.mist)}${dot(34, 120, 22, C.mist)}<ellipse cx="100" cy="165" rx="66" ry="7" fill="${C.shade}"/>`),
  move("gulp", [
    svg(`<rect x="42" y="84" width="116" height="78" rx="18" fill="${C.dark}"/>`),
    part("slip", `<g transform="rotate(-7 95 90)"><rect x="56" y="60" width="78" height="60" rx="9" fill="${C.card}"/><rect x="62" y="71" width="24" height="7" rx="3.5" fill="${C.chip}"/></g>`, at(0.08)),
    part("slip", `<g transform="rotate(4 105 100)"><rect x="66" y="72" width="78" height="60" rx="9" fill="${C.sun}"/><rect x="66" y="82" width="78" height="9" fill="${C.night}"/></g>`, at(0.2)),
    move("coin", part("spin", `${dot(100, 88, 15, C.orange)}${dot(100, 88, 10, C.coin)}<rect x="98" y="81" width="4" height="14" rx="2" fill="${C.mark}"/>`)),
    svg(`<path d="M42 118q0-12 12-12h92q12 0 12 12v28q0 16-16 16H58q-16 0-16-16z" fill="${C.dusk}"/><path d="M50 116q0-3 4-3h92q4 0 4 3" fill="none" stroke="${C.seam}" stroke-width="2.5" stroke-dasharray="5 5"/><path d="M158 124h-22a11 11 0 0 0 0 22h22z" fill="${C.night}"/>${dot(138, 135, 5, C.sun)}`),
  ].join("")),
  twinkle("M40 56l3 7 7 3-7 3-3 7-3-7-7-3 7-3z", 30, 56, 0),
  twinkle("M164 84l2 5 5 2-5 2-2 5-2-5-5-2 5-2z", 154, 81, -0.9),
];

const star = (x: number, y: number, r: number, delay: number) => small("star", [x - 4, y - 4, 8, 8], dot(x, y, r, C.star), at(delay));
/** A window goes from dark to lit: the dark one lies over it, and fades. */
const unlit = (box: Box, round: number, delay: number) => small("lit", box, `<rect x="${box[0]}" y="${box[1]}" width="${box[2]}" height="${box[3]}" rx="${round}" fill="${C.unlit}"/>`, at(delay));
const puff = (delay: number) => small("puff", [120, 68, 16, 16], dot(128, 76, 8, C.smoke), at(delay));
const tree = (x: number, y: number, body: string, pops: number, sways: number) => {
  const foot = from(x, y);
  return move("pop", part("sway", body, foot + at(sways)), foot + at(pops));
};
const house = () => [
  svg(`${ground(C.dusk)}${dot(146, 50, 17, C.moon)}${dot(153, 45, 15, C.dusk)}<path d="M-10 160q60-26 110-14t110-8v70H-10z" fill="${C.hill}"/>`),
  ...([[42, 58, 2.5, 0], [72, 34, 2, -0.6], [172, 84, 2.5, -1.2], [112, 26, 2, -0.3], [30, 94, 2, -1.5]] as const).map(([x, y, r, delay]) => star(x, y, r, delay)),
  ...[0, 0.8, 1.6].map(puff),
  move("pop", [
    svg(`<rect x="120" y="78" width="14" height="30" rx="2" fill="${C.brick}"/><rect x="62" y="104" width="82" height="58" rx="4" fill="${C.wall}"/><rect x="62" y="104" width="82" height="9" fill="${C.beam}"/><path d="M50 110 97 70q6-5 12 0l47 40q3 4-3 4H53q-6 0-3-4z" fill="${C.roof}"/>${dot(103, 93, 7, C.lamp)}<rect x="95" y="128" width="17" height="34" rx="8" fill="${C.night}"/>${dot(108, 146, 1.8, C.sun)}<path fill="${C.lamp}" d="M71 124h17v19H71zM119 124h17v19h-17z"/>`),
    unlit([96, 86, 14, 14], 7, 0.62),
    unlit([71, 124, 17, 19], 0, 0.38),
    unlit([119, 124, 17, 19], 0, 0.5),
    svg(`<path d="M79.5 124v19M71 133.5h17M127.5 124v19M119 133.5h17" stroke="${C.wall}" stroke-width="2.5"/>`),
  ].join(""), "transform-origin:51.5% 81%;"),
  part("glow", `<path fill="${C.lamp}" d="M71 162h17l10 18H58zM119 162h17l13 18h-40z"/>`),
  svg(`<path d="M-10 168q100-10 220 0v40H-10z" fill="${C.night}"/>`),
  tree(39, 170, `<rect x="36" y="140" width="6" height="30" rx="3" fill="${C.brick}"/>${dot(39, 126, 18, C.leaf)}${dot(33, 120, 9, C.sprout)}`, 0.12, 0),
  tree(165.5, 172, `<rect x="163" y="150" width="5" height="22" rx="2.5" fill="${C.brick}"/>${dot(165.5, 142, 12, C.leaf)}`, 0.2, -1.2),
];

const us = () => [
  svg(ground(C.sky) + dot(46, 50, 15, C.day)),
  part("cloud", `<g fill="${C.cloud}"><rect x="100" y="46" width="62" height="16" rx="8"/><circle cx="122" cy="44" r="13"/><circle cx="140" cy="47" r="9"/></g>`, `animation-duration:12s;${at(-7)}`),
  part("hill", `<path d="M-60 176c40-46 60-46 100-10s60 46 100 10c40-46 60-46 100-10s60 46 100 10c40-46 60-46 100-10s60 46 100 10v60h-600z" fill="${C.far}"/>`, "animation-duration:9s"),
  part("hill", `<path d="M-10 184c40-22 60-22 100-6s60 22 100 6c40-22 60-22 100-6s60 22 100 6c40-22 60-22 100-6s60 22 100 6v50h-600z" fill="${C.near}"/>`, "animation-duration:5.5s"),
  move("rise", move("bob", [
    svg(`<path d="M100 124C62 98 50 78 50 58a27 27 0 0 1 50-14 27 27 0 0 1 50 14c0 20-12 40-50 66z" fill="${C.heart}"/><path d="M100 124C80 98 76 76 78 56c1-13 10-20 22-12 12-8 21-1 22 12 2 20-2 42-22 68z" fill="${C.rose}"/><path d="M62 48q4-10 14-10" fill="none" stroke="${C.gleam}" stroke-width="5" stroke-linecap="round"/><path d="M91 116l-7 26M109 116l7 26" stroke="${C.night}" stroke-width="2"/>${dot(93, 137, 7, C.skin)}<path d="M86 137a7 7 0 0 1 14 0q-3-4-7-4t-7 4z" fill="${C.night}"/>${dot(107.5, 138, 6.5, C.tan)}<path d="M100.5 145v-8a7 7 0 0 1 14 0v8q-2-2-2.5-8-4 1-9 0 0 5-2.5 8z" fill="${C.hair}"/>`),
    part("wave", `<path d="M87 145l-9-9" stroke="${C.skin}" stroke-width="4" stroke-linecap="round"/>`),
    svg(`<path d="M80 142h40l-4 19q-1 5-6 5H90q-5 0-6-5z" fill="${C.basket}"/><path d="M79 141h42v6H79z" fill="${C.rim}"/><path d="M86 153h28" stroke="${C.weave}" stroke-width="2.5"/>`),
  ].join(""))),
  part("cloud", `<g fill="${C.white}"><rect x="90" y="118" width="70" height="18" rx="9"/><circle cx="114" cy="116" r="15"/><circle cx="135" cy="119" r="11"/></g>`, `animation-duration:6s;${at(-1)}`),
];

const machine = () => [
  svg(ground(C.lavender) + dot(42, 58, 26, C.haze) + dot(168, 128, 32, C.haze) + oval(100, 182, 56, 6, C.lees)),
  part("feed", shape(C.white, "M72 20l5-6 6 6 6-6 6 6 6-6 6 6 6-6 6 6 6-6 5 6v90H72z") + box(80, 30, 26, 6, 3, C.ink) + box(80, 43, 18, 5, 2.5, C.ink) + box(80, 55, 22, 5, 2.5, C.ink) + box(80, 67, 15, 5, 2.5, C.ink) + box(110, 43, 12, 5, 2.5, C.dusk) + box(108, 55, 14, 5, 2.5, C.dusk) + box(112, 67, 10, 5, 2.5, C.dusk)),
  move("gulp", [
    svg(box(56, 88, 88, 94, 15, C.dusk) + box(66, 94, 68, 6, 3, C.dark) + box(66, 107, 68, 25, 6, C.mint) + box(73, 114, 28, 5, 2.5, C.green) + box(73, 122, 18, 4, 2, C.faint) + [1, 2, 3, 5, 6, 7].map((i) => box(68 + 17 * (i % 3), 140 + 12 * Math.floor(i / 3), 12, 8, 3, C.key)).join("") + box(120, 140, 12, 8, 3, C.heart) + box(120, 152, 12, 20, 3, C.sun)),
    ...[0, 1, 2].map((i) => tile("star", [68 + 17 * i, 140 + 12 * i, 12, 8], 3, C.key, `animation-duration:1.3s;${at(-0.6 * i)}`)),
  ].join(""), `animation-duration:2.6s;${from(100, 182)}`),
];

const bars = () => [
  svg(ground(C.dusk) + shape(C.night, "M0 160h200v40H0z") + `<path stroke="${C.hill}" stroke-width="2" stroke-dasharray="3 6" d="M34 130h132M34 100h132M34 70h132"/>`),
  star(38, 66, 2, 0),
  star(164, 52, 2.5, -0.8),
  star(100, 24, 2, -1.3),
  ...([[42, 44, C.bar, 1.25], [73, 68, C.heart, 0.75], [104, 56, C.jade, 1.2], [135, 94, C.sun, 0.86]] as const).map(([x, height, colour, to], i) => {
    const size: Box = [x, 160 - height, 21, height];
    return move("pop", move("beat", "", `${paint(colour, size, 6)}--to:${to};${at(0.08 * i + 0.7)}`), `${place(size)}transform-origin:50% 100%;${at(0.08 * i)}`);
  }),
  part("draw", stroke(C.white, 5, "M40 104Q66 96 83 78T114 84T160 42")),
  small("tick", [149, 31, 22, 22], dot(160, 42, 11, C.white) + stroke(C.green, 3, "M155 45l5-6 5 6"), at(0.9)),
];

const calendar = () => [
  svg(ground(C.peach) + dot(160, 60, 28, C.blush) + dot(36, 140, 24, C.blush) + oval(100, 170, 60, 6, C.clay)),
  move("pop", [
    svg(box(46, 50, 108, 118, 15, C.white) + shape(C.heart, "M46 65q0-15 15-15h78q15 0 15 15v15H46z") + stroke(C.dusk, 7, "M74 42v16M126 42v16") + Array.from({ length: 18 }, (_, i) => dot(64 + 18 * (i % 5), 98 + 18 * Math.floor(i / 5), 5, C.line)).join("")),
    ...[[82, 98], [118, 116], [64, 134], [136, 134], [100, 152]].map(([x, y], i) => small("tick", [x - 9, y - 9, 18, 18], dot(x, y, 9, C.sun) + stroke(C.night, 2.5, `M${x - 4} ${y + 0.5}l3 3 5-6`), at(0.3 + 0.25 * i))),
  ].join(""), from(100, 168)),
];

const bag = () => [
  svg(ground(C.lawn) + dot(44, 62, 24, C.dew) + dot(162, 110, 30, C.dew) + oval(100, 176, 58, 6, C.moss)),
  move("gulp", [
    svg(shape(C.weave, "M56 92h88l-3 14H59z")),
    part("sway", shape(C.leaf, "M122 100q-8-32 4-46 14 14 4 46z") + shape(C.sprout, "M132 100q-2-26 14-36 6 18-4 36z"), from(133.5, 100)),
    svg(`<g transform="rotate(-10 147 168)">${box(64, 48, 18, 60, 9, C.rim)}${stroke(C.crust, 3, "M69 62l8 5M69 74l8 5M69 86l8 5")}</g>`),
    part("fall", dot(100, 92, 13, C.heart) + stroke(C.hair, 3, "M100 80q1-7 7-8")),
    part("fall", box(90, 78, 20, 28, 4, C.white) + shape(C.blue, "M90 86l10-12 10 12zM90 92h20v7H90z"), at(0.8)),
    part("fall", shape(C.ray, "M100 110l-9-28q9-7 18 0z") + stroke(C.leaf, 4, "M100 80l-6-10M100 80v-12M100 80l6-10"), at(1.6)),
    svg(shape(C.bag, "M54 98h92l-7 70q-1 7-8 7H69q-7 0-8-7z") + shape(C.crust, "M54 98h92l-1.5 13h-89z") + heart(100, 155.5, 1.5, C.cream)),
  ].join(""), `animation-duration:.8s;animation-delay:.25s;${from(100, 175)}`),
];

const cake = () => [
  svg(ground(C.pink)),
  ...[C.sun, C.card, C.white, C.leaf, C.heart, C.sun, C.card].map((colour, i) => tile("bit", [[26, 52, 78, 112, 138, 164, 180][i], 0, 7, 11], 2, colour, `--y:${200 + ((i * 370) % 800)}%;${at(-0.37 * i)}`)),
  svg(shape(C.heart, "M0 166h200v40H0z") + shape(C.ruby, "M0 166h200v8H0z")),
  move("pop", [
    svg(oval(100, 168, 66, 8, C.white) + box(50, 122, 100, 44, 9, C.wall) + shape(C.card, "M50 131q0-9 9-9h82q9 0 9 9v7q-8 11-16 0-8 11-17 0-8 11-17 0-8 11-17 0-8 11-17 0-8 11-16 0z") + box(66, 90, 68, 34, 8, C.wall) + shape(C.sun, "M66 98q0-8 8-8h52q8 0 8 8v5q-7 9-14 0-6 9-13 0-7 9-14 0-6 9-13 0-7 9-14 0z") + [66, 89, 111, 134].map((x) => dot(x, 152, 4, C.heart)).join("") + box(79, 66, 6, 25, 3, C.blue) + box(97, 66, 6, 25, 3, C.heart) + box(115, 66, 6, 25, 3, C.jade)),
    ...[82, 100, 118].map((x, i) => small("flame", [x - 7, 44, 14, 22], shape(C.ray, `M${x} 44q9 10 6 16t-6 5-6-5 6-16z`), at(-0.2 * i))),
    svg(dot(82, 59, 3, C.moon) + dot(100, 59, 3, C.moon) + dot(118, 59, 3, C.moon)),
  ].join(""), from(100, 176)),
];

/** A pane that is dark until its moment: a little larger than the lit one under it, whose edge would be seen. */
const dark = ([x, y, width, height]: Box, seconds: number) => tile("lit", [x - 0.6, y - 0.6, width + 1.2, height + 1.2], 1.5, C.unlit, at(seconds));
/** A building comes up with its windows dark, and they are lit one by one. */
const building = (x: number, y: number, width: number, colour: string, rows: number, delay: number) => {
  const panes = Array.from({ length: rows * 2 }, (_, i): Box => [x + (width * (i % 2 ? 2 : 1)) / 3 - 3, y + 10 + 15 * Math.floor(i / 2), 6, 8]);
  return move("pop", svg(box(x, y, width, 176 - y, 3, colour) + panes.map(([left, top], i) => box(left, top, 6, 8, 1.5, i === 0 || i === 5 || i === 6 ? C.moon : C.lamp)).join("")) + panes.map((pane, i) => dark(pane, 0.4 + 0.07 * i)).join(""), from(x + width / 2, 176) + at(delay));
};
const skyline = () => [
  svg(ground(C.dawn) + dot(100, 112, 54, C.glow) + dot(100, 112, 34, C.ember)),
  part("cloud", box(100, 70, 52, 14, 7, C.vapour) + dot(120, 68, 11, C.vapour), `animation-duration:12s;${at(-5)}`),
  building(20, 112, 30, C.tower, 3, 0.05),
  building(154, 104, 30, C.tower, 3, 0.1),
  building(50, 84, 30, C.block, 5, 0.15),
  building(126, 72, 32, C.block, 5, 0.2),
  move("pop", svg(stroke(C.dusk, 4, "M100 26v24") + shape(C.dusk, "M84 62q0-16 16-16t16 16v114H84z") + Array.from({ length: 12 }, (_, i) => box(i % 2 ? 102 : 91, 66 + 16 * Math.floor(i / 2), 7, 9, 1.5, C.lamp)).join("")) + Array.from({ length: 12 }, (_, i) => dark([i % 2 ? 102 : 91, 66 + 16 * Math.floor(i / 2), 7, 9], 0.5 + 0.06 * i)).join(""), from(100, 176) + at(0.28)),
  svg(shape(C.night, "M-5 170h210v40H-5z") + stroke(C.sun, 4, "M40 182h22M88 182h24M138 182h22")),
  part("plane", `<path d="M2 52h-38" stroke="${C.white}" stroke-width="3" stroke-dasharray="7 6" stroke-linecap="round"/>` + shape(C.white, "M6 50q0-6 10-6h26q12 0 16 8-4 6-16 6H14q-8 0-8-8z") + shape(C.heart, "M6 50l-6-14h9l9 9z") + shape(C.lavender, "M26 54l-9 15h9l16-15z")),
];

const cloche = () => [
  svg(ground(C.teal) + dot(48, 56, 22, C.pool) + dot(160, 74, 28, C.pool) + shape(C.wall, "M0 156h200v44H0z") + `<path opacity=".85" fill="${C.heart}" d="${[6, 34, 62, 90, 118, 146, 174].map((x) => `M${x} 156h14v44h-14z`).join("")}"/>` + oval(100, 158, 68, 9, C.white) + oval(100, 156, 52, 5, C.line)),
  ...[[84, 96], [104, 92], [92, 94]].map(([x, y], i) => small("puff", [x - 8, y - 8, 16, 16], dot(x, y, 6, C.mist), at(0.8 * i))),
  svg(shape(C.basket, "M64 150q-6 6 4 6h64q10 0 4-6z") + shape(C.sprout, "M60 146q6-7 13 0t13 0 13 0 13 0 13 0 14 0v6H60z") + box(63, 136, 74, 11, 5.5, C.hair) + shape(C.sun, "M62 136h76l-10 8-8-6z") + shape(C.rim, "M64 134q0-26 36-26t36 26z") + dot(86, 120, 2, C.cream) + dot(100, 115, 2, C.cream) + dot(114, 121, 2, C.cream) + dot(97, 126, 2, C.cream)),
  part("lid", shape(C.steel, "M42 152a58 58 0 0 1 116 0z") + stroke(C.white, 7, "M54 146a48 48 0 0 1 30-38") + box(36, 149, 128, 8, 4, C.edge) + dot(100, 89, 8, C.sun)),
];

/** A folded paper, with `x`, `y` in the middle of what it is turned around. */
const paper = (turn: number, x: number, y: number, colour: string) => `<g transform="rotate(${turn} ${x} ${y})">${box(x - 9, y - 6, 20, 13, 3, colour)}<path d="M${x + 1} ${y - 6}v13" stroke="${C.night}" stroke-opacity=".16" stroke-width="2"/></g>`;
/** Always seven papers: it is a drawing, and says nothing of how many there are. */
const jar = () => [
  svg(ground(C.plum) + dot(42, 70, 24, C.veil) + dot(164, 120, 30, C.veil) + oval(100, 176, 54, 6, C.wine)),
  part("float", heart(48, 105, 1, C.heart), from(48, 96.5)),
  part("float", heart(154, 98.8, 1.2, C.heart), from(154, 88.6) + at(1)),
  part("float", heart(162, 67.2, 0.8, C.rose), from(162, 60.4) + at(2)),
  svg(`<path fill="${C.white}" fill-opacity=".55" d="M62 80q-8 8-8 20v58q0 18 18 18h56q18 0 18-18v-58q0-12-8-20z"/>` + paper(-12, 73, 162, C.sun) + paper(8, 97, 164, C.blue) + paper(-6, 121, 161, C.rose) + paper(16, 81, 148, C.jade) + paper(-14, 107, 149, C.white) + paper(20, 127, 146, C.sun)),
  part("drop", paper(-10, 93, 132, C.heart)),
  svg(stroke(C.white, 6, "M66 96q-3 4-3 12v34") + stroke(C.white, 4, "M62 80q-8 8-8 20v58q0 18 18 18h56q18 0 18-18v-58q0-12-8-20z") + box(58, 72, 84, 9, 4.5, C.white)),
  part("pop", box(82, 100, 36, 24, 6, C.moon) + heart(100, 119.2, 0.8, C.heart), from(100, 124) + at(0.2)),
];

const notebook = () => [
  svg(ground(C.star) + dot(160, 56, 26, C.halo) + dot(38, 132, 26, C.halo) + oval(100, 172, 62, 6, C.gold)),
  move("pop", [
    svg(box(48, 42, 104, 126, 13, C.violet) + box(60, 48, 86, 114, 7, C.white) + [60, 82, 104, 126, 148].map((y) => box(42, y, 16, 7, 3.5, C.lilac)).join("") + box(72, 60, 40, 9, 4.5, C.sun)),
    ...([[84, 62, 0], [101, 62, 0.9], [118, 40, 1.78]] as const).map(([y, width, delay]) => tile("line", [72, y, width, 6], 3, C.dusk, at(delay))),
  ].join(""), from(97, 168)),
  part("pen", shape(C.heart, "M72 88l4-13 34-34 9 9-34 34z") + shape(C.rose, "M110 41l5-5q4-4 9 0t0 9l-5 5z") + shape(C.wall, "M72 88l4-13 9 9z") + shape(C.night, "M72 88l1.5-5 3.5 3.5z")),
];

const bell = () => [
  svg(ground(C.indigo) + dot(100, 102, 62, C.iris)),
  ...([["M42 74q-13 24 0 48", 38.75, 0], ["M158 74q13 24 0 48", 161.25, 0], ["M26 64q-19 34 0 68", 21.25, 0.15], ["M174 64q19 34 0 68", 178.75, 0.15]] as const).map(([d, x, delay]) => part("sound", stroke(C.star, 6, d), from(x, 98) + at(delay))),
  part("ring", stroke(C.orange, 9, "M100 44v12") + dot(100, 146, 12, C.ray) + shape(C.sun, "M100 52c-26 0-36 20-36 42 0 22-6 30-12 38q-3 6 4 6h88q7 0 4-6c-6-8-12-16-12-38 0-22-10-42-36-42z") + stroke(C.moon, 7, "M80 74q-6 9-6 24") + box(48, 130, 104, 11, 5.5, C.orange)),
];

/** What is done on the table of work: three things ticked, one after the other. */
const laptop = () => [
  svg(ground(C.dusty) + dot(46, 56, 24, C.dusted) + dot(164, 88, 30, C.dusted) + shape(C.basket, "M0 150h200v50H0z") + shape(C.rim, "M0 150h200v8H0z")),
  move("pop", [
    svg(box(50, 52, 100, 78, 9, C.dusk) + box(57, 59, 86, 64, 4, C.white) + ([[74, 42], [93, 34], [112, 46]] as const).map(([y, width]) => `<circle cx="72" cy="${y}" r="6" fill="none" stroke="${C.ring}" stroke-width="2.5"/>` + box(85, y - 3, width, 6, 3, C.words)).join("")),
    ...[74, 93, 112].map((y, i) => small("tick", [64, y - 8, 16, 16], dot(72, y, 8, C.sun) + stroke(C.night, 2.5, `M68 ${y + 0.5}l3 3 5-6`), at(0.35 + 0.45 * i))),
    svg(shape(C.violet, "M38 134q0-4 4-4h116q4 0 4 4v6q0 10-10 10H48q-10 0-10-10z") + box(84, 131, 32, 5, 2.5, C.night)),
  ].join(""), from(100, 150)),
  ...([[166, 0], [170, 0.8], [166, 1.6]] as const).map(([x, delay]) => small("puff", [x - 5, 111, 10, 10], dot(x, 116, 5, C.white), at(delay))),
  part("pop", `<path d="M174 134q12-2 12 7t-13 7" fill="none" stroke="${C.heart}" stroke-width="5"/>` + shape(C.heart, "M156 128h20v18q0 8-8 8h-4q-8 0-8-8z") + shape(C.hair, "M156 128h20v6h-20z"), from(171, 154) + at(0.15)),
  move("pop", [
    part("sway", shape(C.leaf, "M24 134q-14-14-8-34 12 12 8 34z") + shape(C.sprout, "M26 134q0-22 14-32 4 18-14 32z"), from(25, 134)),
    svg(shape(C.sun, "M12 132h28l-4 20q-1 4-5 4H21q-4 0-5-4z")),
  ].join(""), from(26, 156) + at(0.22)),
];

const suitcase = () => [
  svg(ground(C.sea) + dot(54, 56, 18, C.day)),
  part("cloud", box(96, 46, 52, 15, 7.5, C.white) + dot(116, 44, 12, C.white), `animation-duration:11s;${at(-4)}`),
  part("sway", stroke(C.weave, 8, "M160 172q-4-50 6-86") + shape(C.leaf, "M166 86q-26-20-44 2 24-6 44-2zM166 86q-10-30-34-26 20 6 34 26zM166 86q24-24 44-4-22-4-44 4zM166 86q2 24-14 34 4-18 14-34z"), from(166, 172)),
  svg(shape(C.morning, "M-5 168q100-16 210 0v40H-5z")),
  move("hop", [
    part("slip", stroke(C.night, 7, "M82 82V60q0-6 6-6h24q6 0 6 6v22"), `animation-duration:.5s;${at(0.15)}`),
    svg(box(66, 166, 12, 11, 5, C.night) + box(122, 166, 12, 11, 5, C.night) + box(52, 78, 96, 92, 15, C.heart) + shape(C.ruby, "M52 93q0-15 15-15h9v92h-9q-15 0-15-15zM124 78h9q15 0 15 15v62q0 15-15 15h-9z") + dot(98, 108, 13, C.sun) + stroke(C.night, 3.5, "M92 108.5l4.5 4.5 8-9") + box(88, 130, 28, 18, 4, C.white) + heart(102, 144.4, 0.6, C.card)),
    part("sway", `<path d="M118 82v12" stroke="${C.night}" stroke-width="2.5"/>` + box(110, 93, 16, 22, 4, C.moon), `animation-duration:1s;${from(118, 82)}`),
  ].join("")),
];

const SCENES: Record<Scene, () => string[]> = { sun: today, wallet: money, machine, bars, calendar, house, bag, cake, balloon: us, skyline, cloche, jar, suitcase, laptop, notebook, bell };

/** The drawing of a scene, ready to stand in its circle. */
export const drawingOf = (scene: Scene) => SCENES[scene]().join("");
