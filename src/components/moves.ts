import { COMPUTER } from "@/lib/computer";
import { type Move, hasPhotoHead, moveOf, sameAddress } from "@/lib/moves";

/**
 * How one page becomes another (docs/REDESIGN.md, section 31): the page that leaves goes at once, and only what comes
 * moves, by `opacity`, `transform` and `clip-path` alone. No picture of a page is ever taken: on an iPhone each one stays
 * in the memory of the app. False turns all of it off.
 */
export const MOVES = true;

const ENTER = "cubic-bezier(0.05, 0.7, 0.1, 1)"; // --ease-enter
const STANDARD = "cubic-bezier(0.2, 0, 0, 1)"; // --ease-standard
const UP = 280;
const FADE = 160;
const GROW = 320;

/** Where the browser's own "Voltar" or "Avançar" led, until the page is there: nothing of ours moves then. */
let popped: string | null = null;
/** The last press was in what lies over the page. */
let covered = false;
/** The picture that was pressed: where it leads, itself, its box and corners, and its motion and the box where it ends, once it has begun. */
let pressed: { to: string; img: HTMLImageElement; box: DOMRect; round: number; motion?: Animation; end?: DOMRect } | null = null;
/** How the page of the address in use comes, until it is there. */
let due: Move = null;

const here = () => location.pathname + location.search;
const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const isCovered = () => document.querySelector("dialog:modal") !== null;

const pop = () => {
  popped = here();
  pressed = null;
};

/** The picture that goes with a link: the one of its line or card. */
function pictureOf(link: Element) {
  for (let at: Element | null = link; at && !at.matches("ul, ol, section, main"); at = at.parentElement) {
    const found = at.querySelectorAll("img");
    if (found.length > 0) return found.length === 1 ? found[0] : null;
    if (at.matches("li")) return null;
  }
  return null;
}

const press = (e: MouseEvent) => {
  popped = null;
  covered = isCovered();
  const link = e.target instanceof Element ? e.target.closest<HTMLAnchorElement>("a[href]") : null;
  // What is no link takes nobody elsewhere, and the same link again leads to the same page: the picture goes on.
  if (!link || link.href === pressed?.to) return;
  pressed = null;
  if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || still()) return;
  if (!link.closest("#conteudo") || location.pathname !== "/nos" || !hasPhotoHead(link.href) || moveOf(here(), link.href) !== "up") return;
  const picture = pictureOf(link);
  const box = picture?.parentElement;
  if (!picture || !box || !picture.complete || picture.naturalWidth === 0) return;
  pressed = { to: link.href, img: picture, box: box.getBoundingClientRect(), round: parseFloat(getComputedStyle(box).borderTopLeftRadius) || 0 };
};

export function watchMoves() {
  if (!MOVES) return;
  addEventListener("popstate", pop);
  addEventListener("click", press, { capture: true });
  return () => {
    removeEventListener("popstate", pop);
    removeEventListener("click", press, { capture: true });
  };
}

/** The app has another address, whose page may still be on its way. */
export function turn(from: string, to: string) {
  if (!MOVES) return;
  const back = popped !== null && sameAddress(popped, to);
  due = back || covered || still() ? null : moveOf(from, to, matchMedia(COMPUTER).matches);
  popped = null;
}

/**
 * Moves something. A page that comes takes the browser a moment to
 * draw, which WebKit would count as part of the motion: it stands at its beginning until that is done, two frames later.
 */
function play(what: Element, frames: PropertyIndexedKeyframes, timing: KeyframeAnimationOptions) {
  const motion = what.animate(frames, timing);
  motion.pause();
  requestAnimationFrame(() => requestAnimationFrame(() => motion.play()));
  return motion;
}

/** What stays as it is: the bars, the name, the tabs and the foot of a page, and a picture that grows (`grow`). */
const STILL = "[data-still], [data-grows]";
/** The photo of a head and the words over it: they only fade, in their places. */
const OVER = "[data-photo], [data-over-photo] > *";

/** The parts of a page that come, each as large as it can be with nothing in it that stays. */
function partsOf(el: Element): HTMLElement[] {
  if (el.matches(STILL) || !(el instanceof HTMLElement)) return [];
  const display = getComputedStyle(el).display;
  if (display === "none") return [];
  return display === "contents" || el.id === "conteudo" || el.querySelector(`${STILL}, ${OVER}`) ? [...el.children].flatMap(partsOf) : [el];
}

/** The page itself is there, and no longer its shapes. */
export function arrived(page: HTMLElement | null) {
  // After the shell has told of the address and the router has put the page at its top, and before anything is drawn.
  queueMicrotask(() => {
    const move = due;
    due = null;
    if (!move || !page?.isConnected || isCovered()) return;
    letGo(page);
    for (const part of partsOf(page)) {
      if (move === "fade") play(part, { opacity: [0.4, 1] }, { duration: FADE });
      else if (part.matches(OVER)) play(part, { opacity: [0, 1] }, { duration: UP });
      else play(part, { opacity: [0, 1], transform: ["translateY(12px)", "none"] }, { duration: UP, easing: ENTER });
    }
  });
}

/** Whether a picture was pressed to come to an address: it stands in the head of its page until the large one is there. */
export const hasPressed = (address: string) => pressed !== null && sameAddress(pressed.to, address);

/**
 * A head is laid out, that of the page that is on its way or that of the page itself: the picture stands in it, and goes
 * once from the box that was pressed to its place. The second head takes the picture and the motion as the first one left them.
 * `whole`: with all of its page, which takes a moment to draw (`play`); the page that is on its way does not, and its picture moves at once.
 */
export function grow(place: HTMLElement | null, whole = true) {
  const from = pressed;
  if (!place || !from) return;
  // The very one, which is loaded: its list has just left the page.
  from.img.decoding = "sync";
  from.img.className = "absolute inset-0 size-full object-cover";
  place.prepend(from.img);
  // After the router has put the page at its top, and before anything is drawn.
  queueMicrotask(() => {
    const to = place.getBoundingClientRect();
    const before = from.motion;
    from.end = to;
    if (!place.isConnected || to.width === 0 || to.height === 0 || before?.playState === "finished") return;
    // The whole picture, made as small as still covers the box, and cut to it.
    const scale = Math.max(from.box.width / to.width, from.box.height / to.height);
    const [x, y] = [from.box.x + from.box.width / 2 - to.x - to.width / 2, from.box.y + from.box.height / 2 - to.y - to.height / 2];
    const [across, down] = [(to.width - from.box.width / scale) / 2, (to.height - from.box.height / scale) / 2];
    const frames = {
      transform: [`translate(${x}px, ${y}px) scale(${scale})`, "none"],
      clipPath: [`inset(${down}px ${across}px round ${from.round / scale}px)`, `inset(0px 0px round ${getComputedStyle(place).borderTopLeftRadius})`],
    };
    const timing = { duration: GROW, easing: STANDARD };
    from.motion = whole && !before ? play(place, frames, timing) : place.animate(frames, timing);
    if (before?.startTime != null) from.motion.startTime = before.startTime;
  });
}

/** The page has no place for the picture that stood in the head before it, as there is no photo, or no thing: it fades where it was, under what comes. */
function letGo(page: HTMLElement) {
  const end = pressed?.end;
  if (!end || !hasPressed(here()) || page.contains(pressed!.img)) return;
  const place = document.createElement("span");
  place.className = "pointer-events-none absolute top-0 left-0 -z-1 overflow-hidden";
  place.dataset.grows = "";
  page.append(place);
  const at = place.getBoundingClientRect();
  Object.assign(place.style, { width: `${end.width}px`, height: `${end.height}px`, translate: `${end.x - at.x}px ${end.y - at.y}px` });
  grow(place);
  place.style.opacity = "0";
  place.animate({ opacity: [1, 0] }, { duration: FADE }).onfinish = () => place.remove();
}
