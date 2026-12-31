import { type Asks, areaOf, hasOwnHead, isInside, pagesOf } from "./areas.ts";
import { movedTo } from "./money-views.ts";
import { TAB_LABELS, TRIP_TABS } from "./trip-address.ts";

// The scene of a page while it is on its way: which one, in which moves, and its times. No secrets; tested in scenes.test.ts.

/** A page that comes before this, from the press on, has no scene. */
export const WAIT = 200;
/** How long a scene stays once it is seen: the only time that a page waits for us. */
export const STAY = 400;
/** How long the circle takes to open. */
export const OPEN = 420;
/** From here on a line says that it is taking long. */
export const LONG = 8000;
/** A page that is ready, and that React is about to put on the screen, is waited for until here with no scene. */
export const READY = 350;

/** The scene of each page, by the name of its tab, or of its area when that has none. */
const PAGES = {
  Hoje: "sun",
  Resumo: "wallet",
  Lançamentos: "machine",
  Análise: "bars",
  Compromissos: "calendar",
  Tarefas: "house",
  Compras: "bag",
  Datas: "cake",
  Viagens: "balloon",
  Cidades: "skyline",
  Lugares: "cloche",
  Retrospectiva: "jar",
  Trabalho: "laptop",
  Registros: "notebook",
  Lembretes: "bell",
} as const;
export type Scene = (typeof PAGES)[keyof typeof PAGES] | "suitcase";
/** A page that has a scene, whatever is chosen in it. `trip`: the one that it is a tab of. */
export type Staged = { scene: Scene; name: string; trip?: string };

/** An address, or where it leads now when it is one of before. */
function read(address: string) {
  const { pathname, searchParams } = new URL(address, "http://app");
  const to = new URL(movedTo(pathname, searchParams) ?? address, "http://app");
  const asks: Asks = (name) => to.searchParams.get(name)?.trim() ?? "";
  return { path: to.pathname, asks };
}
/** The tab of its area that an address is of, as the rail marks it: for one thing, that of its list; for a form, none. */
const tabIn = (path: string, asks: Asks) => pagesOf(path, asks).find((page) => page.active)?.label;

/** The scene of the page of an address; null for one thing that is opened, a form, and what is of no area or of Conta. */
export function sceneOf(address: string): Staged | null {
  const { path, asks } = read(address);
  const trip = path === "/nos" && hasOwnHead(asks) && asks("viagem");
  // All the photos of a trip are a page of their own, and no tab of it.
  if (trip) return asks("aba") === "fotos" ? null : { scene: "suitcase", name: TAB_LABELS[TRIP_TABS.find((tab) => tab === asks("aba")) ?? "geral"], trip };
  const tab = tabIn(path, asks);
  const name = tab ?? areaOf(path)?.label ?? "";
  // "Compromissos" and the other tabs of Finanças have a path of their own, and are inside it only for the way back.
  if (!(name in PAGES) || (isInside(path, asks) && !(tab && path !== "/nos"))) return null;
  return { scene: PAGES[name as keyof typeof PAGES], name };
}

export const sameStage = (a: Staged | null, b: Staged | null) => a?.scene === b?.scene && a?.name === b?.name && a?.trip === b?.trip;

/** The scene of a move from one address to another: from an area to another, from a tab to another of the same area or of the same trip, and from anywhere to Trabalho, Registros and Lembretes, which a phone has in Conta. */
export function sceneBetween(from: string, to: string): Staged | null {
  const next = sceneOf(to);
  const before = sceneOf(from);
  if (!next || sameStage(before, next)) return null;
  // A trip that is opened has its photo, or its shapes.
  if (next.trip) return before?.trip === next.trip ? next : null;
  const [a, b] = [read(from), read(to)];
  const [left, area] = [areaOf(a.path)?.href, areaOf(b.path)?.href];
  if (left === area) return [undefined, next.name].includes(tabIn(a.path, a.asks)) ? null : next;
  if (area === "/trabalho" || area === "/registros" || area === "/lembretes") return a.path === "/login" ? null : next;
  return left && left !== "/mais" ? next : null;
}

/** How long a page that is there at `now` waits for a scene that has been seen since `since`. */
export const rest = (since: number, now: number) => Math.max(0, since + STAY - now);

/** How many points draw the circle: at the far corner of a computer it is less than a pixel from round. */
const POINTS = 72;
/** What covers the page, with a round hole in it: the same points for any `radius`, so that one becomes the other. */
export function ring(x: number, y: number, radius: number) {
  const round = Array.from({ length: POINTS + 1 }, (_, i) => {
    const turn = (i / POINTS) * 2 * Math.PI;
    return `${(x + radius * Math.cos(turn)).toFixed(1)}px ${(y + radius * Math.sin(turn)).toFixed(1)}px`;
  });
  return `polygon(evenodd, 0px 0px, 100% 0px, 100% 100%, 0px 100%, 0px 0px, ${round.join(", ")})`;
}

/** The radius of a circle at a point that takes in the whole of a box. */
export const reach = (x: number, y: number, width: number, height: number) => Math.ceil(Math.hypot(Math.max(x, width - x), Math.max(y, height - y))) + 2;
