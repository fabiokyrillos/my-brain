import { AREAS } from "@/lib/areas";
import { LONG, OPEN, READY, SCENES, type SceneArea, WAIT, reach, rest, ring, sceneBetween, sceneOf } from "@/lib/scenes";
import { isCovered, play, still } from "./play";

/**
 * The scene of an area while its page is on its way (docs/REDESIGN.md, section 34). It is told of the press by the router
 * (`src/instrumentation-client.ts`), of the address by `Moves`, and of the page by `arrived`, and stands over all of the
 * pages, in the `Scene` of the shell: so it is there while they change under it. It holds a page only by `rest`.
 */
const SWAP = 60;

/** Where the person is going, since when, and whether its page is ready and only not on the screen yet. */
let going: { area: SceneArea; at: number; ready: boolean } | null = null;
/** The scene that is seen, since when, and whether it is opening. */
let seen: { area: SceneArea; since: number; ground: HTMLElement; opening: boolean } | null = null;
let next: ReturnType<typeof setTimeout> | undefined;
let watch: ReturnType<typeof setInterval> | undefined;
let stand: { place: HTMLElement; voice: HTMLElement } | null = null;
/** The last press was in the conversation, which stays as it is while a page changes beside it. */
let aside = false;

let drawings: typeof import("./scene-drawings") | null = null;
let asked = false;
/** The drawings come when the app has nothing else to do, once its first page is there. */
function fetchSoon() {
  if (asked || !SCENES) return;
  asked = true;
  const load = () =>
    import("./scene-drawings").then(
      (read) => void (drawings = read),
      () => void (asked = false),
    );
  if ("requestIdleCallback" in window) requestIdleCallback(load, { timeout: 4000 });
  else setTimeout(load, 1500);
}

/** `wait`: nothing of the page on its way is seen but its name and tabs; `over`: the scene lies over the page of before; `on`: over that of its area, whose top stays in reach. */
const say = (state: "wait" | "over" | "on" | "open" | null) => {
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
/** With large text the tabs have more than one row, and the scene stands under them. */
function makeRoom() {
  const tabs = document.querySelector<HTMLElement>("#conteudo [data-loose]");
  if (seen && tabs?.offsetHeight) seen.ground.style.setProperty("--tabs", `${tabs.getBoundingClientRect().bottom + 8}px`);
}
/** Nothing of a scene is left, and none comes. */
export function dropScene() {
  if (!going && !seen) return;
  clearTimeout(next);
  clearInterval(watch);
  going = null;
  takeAway();
  say(null);
  if (stand) stand.voice.textContent = "";
}

/** The router begins to go somewhere. */
export function leaves(url: string, type: "push" | "replace" | "traverse") {
  if (!SCENES) return;
  const to = new URL(url, location.href).pathname;
  const area = sceneOf(to);
  if (type === "traverse" || aside || !area || !drawings || !navigator.onLine) return dropScene();
  if (going?.area === area) return;
  const under = seen && !seen.opening ? seen : null;
  if (!sceneBetween(location.pathname, to)) return dropScene();
  if (!under) dropScene();
  going = { area, at: performance.now(), ready: false };
  // One that is already on the screen gives its place to the next, or to the page, if that is there at once.
  if (!under) say("wait");
  later(show, under ? SWAP : WAIT);
}

/** The app has another address, whose page may still be on its way. */
export function turned(to: string) {
  const area = sceneOf(to);
  if (!area) dropScene();
  else if (seen && !seen.opening && going?.area === area) {
    say("on");
    makeRoom();
  }
}

/** A page is ready, and React puts it on the screen in a moment: it holds one back for up to 300 ms after the shapes before it. */
export function ready() {
  if (going) going.ready = true;
}

const nameOf = (area: SceneArea) => AREAS.find(({ href }) => href === area)!.label;

function show() {
  if (!going || !stand || !drawings || isCovered()) return dropScene();
  const { area, at, ready } = going;
  const now = performance.now();
  // It came in time: it is only not seen yet, and comes as it would with no scene.
  if (ready && now - at < READY && !seen) return later(show, at + READY - now);
  // One scene after another is one wait: a page that is there holds for no more than the first.
  const before = seen?.since;
  takeAway();
  const ground = document.createElement("div");
  ground.dataset.sceneGround = "";
  ground.style.setProperty("--late", `${Math.max(0, at + LONG - now)}ms`);
  ground.innerHTML = `<div data-orb>${drawings.drawingOf(area)}</div><p data-scene-name class="relative font-display text-title-1 font-extrabold">${nameOf(area)}<span data-scene-long class="font-sans text-label font-normal text-muted">Está demorando um pouco mais…</span></p>`;
  stand.place.append(ground);
  stand.voice.textContent = `Carregando ${nameOf(area)}…`;
  const mine = (seen = { area, since: before ?? now, ground, opening: false });
  // Counted from the frame that shows it.
  if (before === undefined) requestAnimationFrame(() => void (mine.since = performance.now()));
  const isThere = sceneOf(location.pathname) === area;
  say(isThere ? "on" : "over");
  if (isThere) makeRoom();
  clearInterval(watch);
  // What tells of no page (one that does not exist, a failure of the whole app) is not left under it.
  watch = setInterval(() => {
    if (!navigator.onLine) return dropScene();
    // For a moment there may be nothing at all, not even the shapes: that is no page.
    if (going && sceneOf(location.pathname) === going.area && document.querySelector("#conteudo:not(:has(> [role=status] > [data-waiting]))")) comes();
  }, 500);
}

/** A page is there. True when a scene shows it, which is then its motion. */
export function comes(): boolean {
  fetchSoon();
  if (!going || sceneOf(location.pathname) !== going.area) return false;
  const shown = seen && !seen.opening ? seen : null;
  if (!shown || isCovered()) {
    dropScene();
    return false;
  }
  clearInterval(watch);
  // The scene of another area, still there when this page came: nothing is waited for.
  const ms = shown.area === going.area ? rest(shown.since, performance.now()) : 0;
  if (ms > 0) later(open, ms);
  else open();
  return true;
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

/** The place of the scenes, and who says for a screen reader what is on its way. */
export function watchScenes(place: HTMLElement, voice: HTMLElement) {
  stand = { place, voice };
  const press = (e: MouseEvent) => {
    aside = e.target instanceof Element && e.target.closest("[data-talk]") !== null;
  };
  const back = (e: PageTransitionEvent) => void (e.persisted && dropScene());
  addEventListener("click", press, { capture: true });
  addEventListener("pageshow", back);
  return () => {
    removeEventListener("click", press, { capture: true });
    removeEventListener("pageshow", back);
    dropScene();
    stand = null;
  };
}
