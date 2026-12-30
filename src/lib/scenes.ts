import { AREAS, type AreaHref, areaOf } from "./areas.ts";

// The scene of an area while its page is on its way: which moves have one, and its times. No secrets; tested in scenes.test.ts.

/** The scenes, the icons that answer the press and the opening of the app (docs/REDESIGN.md, section 34). False turns all of it off, whatever `MOVES` says. */
export const SCENES = true;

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

export type SceneArea = Extract<AreaHref, "/" | "/financas" | "/lar" | "/nos">;
const FOUR: readonly string[] = AREAS.slice(0, 4).map((area) => area.href);

/** The one of the four areas that a path is in; null for Registros, Lembretes, Conta and "Entrar". */
export function sceneOf(path: string): SceneArea | null {
  const href = areaOf(path)?.href;
  return href && FOUR.includes(href) ? (href as SceneArea) : null;
}

/** The scene of a move from one path to another: only from one of the four areas to another of them. */
export function sceneBetween(from: string, to: string): SceneArea | null {
  const [a, b] = [sceneOf(from), sceneOf(to)];
  return a && b && a !== b ? b : null;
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
