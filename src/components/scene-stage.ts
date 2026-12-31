import { areaOf } from "@/lib/areas";
import { COMPUTER } from "@/lib/computer";
import { LONG, OPEN, READY, type Staged, WAIT, reach, rest, ring, sameStage, sceneBetween, sceneOf } from "@/lib/scene-of";
import { TAB_LABELS } from "@/lib/trip-address";
import { isCovered, play, still } from "./play";
import { type Way, aim, put, stand } from "./scene";
import { drawingOf } from "./scene-drawings";

/**
 * The scene of a page while it is on its way (docs/REDESIGN.md, section 34). It stands over all of the pages, in the place
 * that the shell has for it: so it is there while they change under it. It holds a page only by `rest`. It is fetched with
 * the drawings, when the app is idle, and told of everything by `scene.ts`.
 */
const SWAP = 60;

/** Where the person is going, since when, and whether its page is ready and only not on the screen yet. */
let going: { page: Staged; at: number; ready: boolean } | null = null;
/** The scene that is seen, since when, and whether it is opening. `over`: it has no room under the tabs. */
let seen: { page: Staged; since: number; ground: HTMLElement; opening: boolean; over?: boolean } | null = null;
let next: ReturnType<typeof setTimeout> | undefined;
let watch: ReturnType<typeof setInterval> | undefined;

const here = () => location.pathname + location.search;
/** The app is at the page that is waited for, which may still be on its way. */
const isAt = (page: Staged) => sameStage(sceneOf(here()), page);

/** `wait`: nothing of the page on its way is seen but its name and tabs; `on`: the scene lies under them; `under`: under those of the page of before, which are of the same area; `over`: over all of the page of before. */
const say = (state: "wait" | "over" | "under" | "on" | "open" | null) => {
  if (state) document.documentElement.dataset.scene = state;
  else delete document.documentElement.dataset.scene;
};
const later = (work: () => void, ms: number) => {
  clearTimeout(next);
  next = setTimeout(work, ms);
};

function takeAway() {
  seen?.ground.remove();
  seen = null;
}
/** The tabs that are on the page. A computer has those of an area in its rail. */
const tabsInSight = () => [...document.querySelectorAll<HTMLElement>("#conteudo :is([data-tabs], [data-loose]) > nav")].find((line) => line.checkVisibility());
/** Where the tabs of a trip begin under its photo, which only its "Resumo" has: the measures of `PhotoHead`. */
function underPhoto() {
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
  return matchMedia(COMPUTER).matches ? 56 + 15.75 * rem : Math.min(0.4 * innerHeight, 20 * rem) + 0.625 * rem;
}
/** The scene stands under the tabs, wherever they are with the page at its top, where it goes, and stays there when those of the page that comes are higher. */
function makeRoom({ page, ground }: NonNullable<typeof seen>, tabs: HTMLElement) {
  const line = tabs.parentElement!;
  line.style.position = "static";
  const { top, height } = tabs.getBoundingClientRect();
  line.style.position = "";
  const head = page.trip && page.name === TAB_LABELS.geral ? underPhoto() : 0;
  const foot = Math.max(top + scrollY, head) + height + 8;
  ground.style.setProperty("--tabs", `${Math.max(foot, parseFloat(ground.style.getPropertyValue("--tabs")) || 0)}px`);
}
/** Less than this is no picture. */
const SMALLEST = 64;
/** Where the scene stands, by the page that is under it. */
function stands(page: Staged) {
  if (!seen || seen.over) return;
  const { ground } = seen;
  const tabs = tabsInSight();
  const isOfThisArea = aim !== null && areaOf(aim.split("?")[0]) === areaOf(location.pathname);
  // The tab that was pressed is among those of the page of before, and has the look of the one in use.
  const hasTab = tabs?.querySelector("[aria-current]")?.textContent === page.name;
  const state = isAt(page) ? "on" : isOfThisArea && hasTab ? "under" : "over";
  if (state !== "over" && tabs) makeRoom(seen, tabs);
  if (ground.querySelector<HTMLElement>("[data-orb]")!.offsetHeight >= SMALLEST) return say(state);
  // On a phone on its side, or with very large text, a trip has no room under its tabs.
  ground.style.removeProperty("--tabs");
  seen.over = true;
  say("over");
}
/** Nothing of a scene is left, and none comes. */
export function dropScene() {
  put(null);
  if (!going && !seen) return;
  clearTimeout(next);
  clearInterval(watch);
  going = null;
  takeAway();
  say(null);
  if (stand) stand.voice.textContent = "";
}

/** The router begins to go somewhere. */
export function leaves(url: string, type: Way, aside: boolean) {
  const { pathname, search } = new URL(url, location.href);
  const to = pathname + search;
  if (type === "traverse" || aside || !navigator.onLine) return dropScene();
  if (going && sameStage(going.page, sceneOf(to))) return;
  const under = seen && !seen.opening ? seen : null;
  const page = sceneBetween(here(), to);
  if (!page) return dropScene();
  if (!under) dropScene();
  going = { page, at: performance.now(), ready: false };
  put(to);
  // One that is already on the screen gives its place to the next, or to the page, if that is there at once.
  if (!under) say("wait");
  later(show, under ? SWAP : WAIT);
}

/** The app has another address, whose page may still be on its way. */
export function turned(to: string) {
  const page = sceneOf(to);
  if (!page) dropScene();
  else if (sameStage(going?.page ?? null, page)) {
    if (seen && !seen.opening) stands(page);
    put(null);
  }
}

/** A page is ready, and React puts it on the screen in a moment: it holds one back for up to 300 ms after the shapes before it. */
export function ready() {
  if (going) going.ready = true;
}

function show() {
  if (!going || !stand || isCovered()) return dropScene();
  const { page, at, ready } = going;
  const now = performance.now();
  // It came in time: it is only not seen yet, and comes as it would with no scene.
  if (ready && now - at < READY && !seen) return later(show, at + READY - now);
  // One scene after another is one wait: a page that is there holds for no more than the first.
  const before = seen?.since;
  takeAway();
  const ground = document.createElement("div");
  ground.dataset.sceneGround = "";
  ground.style.setProperty("--late", `${Math.max(0, at + LONG - now)}ms`);
  ground.innerHTML = `<div data-orb>${drawingOf(page.scene)}</div><p data-scene-name class="relative font-display text-title-1 font-extrabold">${page.name}<span data-scene-long class="font-sans text-label font-normal text-muted">Está demorando um pouco mais…</span></p>`;
  stand.place.append(ground);
  stand.voice.textContent = `Carregando ${page.name}…`;
  const mine = (seen = { page, since: before ?? now, ground, opening: false });
  // Counted from the frame that shows it.
  if (before === undefined) requestAnimationFrame(() => void (mine.since = performance.now()));
  stands(page);
  clearInterval(watch);
  // What tells of no page (one that does not exist, a failure of the whole app) is not left under it.
  watch = setInterval(() => {
    if (!navigator.onLine) return dropScene();
    // For a moment there may be nothing at all, not even the shapes: that is no page.
    if (going && isAt(going.page) && document.querySelector("#conteudo:not(:has(> [role=status] > [data-waiting]))")) comes();
  }, 500);
}

/** A page is there. True when a scene shows it, which is then its motion. */
export function comes(): boolean {
  if (!going || !isAt(going.page)) return false;
  const shown = seen && !seen.opening ? seen : null;
  if (!shown || isCovered()) {
    dropScene();
    return false;
  }
  clearInterval(watch);
  // The scene of another page, still there when this page came: nothing is waited for.
  const ms = sameStage(shown.page, going.page) ? rest(shown.since, performance.now()) : 0;
  if (ms > 0) later(rested, ms);
  else open();
  return true;
}

/** The scene may have been drawn only after its page came, which keeps the browser busy: it stays from then. */
function rested() {
  const ms = seen ? rest(seen.since, performance.now()) : 0;
  if (ms > 0) later(rested, ms);
  else open();
}

/** The circle opens, and the page is seen through it. */
function open() {
  if (!seen) return;
  if (still()) return dropScene();
  const { ground } = seen;
  const [box, orb] = [ground.getBoundingClientRect(), ground.querySelector("[data-orb]")!.getBoundingClientRect()];
  const [x, y] = [orb.x + orb.width / 2 - box.x, orb.y + orb.height / 2 - box.y];
  seen.opening = true;
  going = null;
  ground.dataset.opening = "";
  say("open");
  if (stand) stand.voice.textContent = "";
  play(ground, { clipPath: [ring(x, y, orb.width / 2), ring(x, y, reach(x, y, box.width, box.height))] }, { duration: OPEN, easing: "cubic-bezier(0.5, 0, 0.2, 1)", fill: "forwards" }).onfinish = dropScene;
  // An app that is put away in the middle draws no frame.
  later(dropScene, OPEN + 600);
}
