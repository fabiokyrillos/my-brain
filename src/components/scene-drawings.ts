import "./scenes.css";
import type { SceneArea } from "@/lib/scenes";

/**
 * The drawings of the four scenes, which `scenes.css` moves. This file and that one are fetched when the app is idle, never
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
};

type Box = [x: number, y: number, width: number, height: number];
const svg = (body: string, box: Box = [0, 0, 200, 200]) => `<svg viewBox="${box.join(" ")}">${body}</svg>`;
/** What moves together: `kind` names its motion. */
const move = (kind: string, inside: string, style = "") => `<i class="${kind}" style="${style}">${inside}</i>`;
const part = (kind: string, body: string, style = "") => move(kind, svg(body), style);
const small = (kind: string, box: Box, body: string, style = "") => move(kind, svg(body, box), `left:${box[0] / 2}%;top:${box[1] / 2}%;width:${box[2] / 2}%;height:${box[3] / 2}%;${style}`);
const at = (seconds: number) => `animation-delay:${seconds}s;`;
const ground = (colour: string) => `<rect width="200" height="200" fill="${colour}"/>`;
const dot = (x: number, y: number, r: number, colour: string) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${colour}"/>`;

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
  const foot = `transform-origin:${x / 2}% ${y / 2}%;`;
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

const SCENES: Record<SceneArea, () => string[]> = { "/": today, "/financas": money, "/lar": house, "/nos": us };

/** The drawing of an area, ready to stand in its circle. */
export const drawingOf = (area: SceneArea) => SCENES[area]().join("");
