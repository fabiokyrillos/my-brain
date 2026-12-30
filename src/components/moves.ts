import { COMPUTER } from "@/lib/computer";
import { hasPhotoHead, moveOf, sameAddress } from "@/lib/moves";

/** How one page becomes another (docs/REDESIGN.md, phase 65). False turns all of it off: every page then comes as it did before. */
export const MOVES = true;

/** What React asks for at the moment when a page takes the place of another: the look of that move in globals.css. "none" at any other moment, as after a save. */
export const moving: { default: string } = { default: "none" };

/** Where the browser's own "Voltar" or "Avançar" led, until the page is there: nothing of ours moves then. */
let popped: string | null = null;
/** Whether the browser drew that by itself, as with the finger on an iPhone. */
let drawn = false;
/** The picture that was pressed: where it leads, its address, and its box, which has the name of the one that grows. */
let pressed: { to: string; src: string; box: HTMLElement } | null = null;
/** How far down the page that leaves was. */
let down = 0;

const here = () => location.pathname + location.search;
const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

const letGo = () => {
  if (pressed) pressed.box.style.viewTransitionName = "";
  pressed = null;
};

const pop = (e: PopStateEvent) => {
  popped = here();
  drawn = e.hasUAVisualTransition === true;
  letGo();
};

/** What is under way ends at once when the person goes on: nothing waits for a motion. */
const go = () => {
  for (const motion of document.getAnimations()) if (motion.effect instanceof KeyframeEffect && motion.effect.pseudoElement?.startsWith("::view-transition")) motion.finish();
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

/** While a page moves the browser gives a press to no part of it, only to the whole: it is given to what was pressed. */
const pass = ({ clientX: x, clientY: y }: Pick<MouseEvent, "clientX" | "clientY">, tries = 30) => {
  const at = document.elementFromPoint(x, y);
  if (at === document.documentElement && tries > 0) {
    // It may have begun after the press did.
    go();
    requestAnimationFrame(() => pass({ clientX: x, clientY: y }, tries - 1));
    return;
  }
  const what = at?.closest<HTMLElement>("a, button, summary, label, input, select, textarea");
  what?.focus({ preventScroll: true });
  what?.click();
};

const press = (e: MouseEvent) => {
  const plain = e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;
  if (plain && e.isTrusted && e.target === document.documentElement) return pass(e);
  letGo();
  drawn = false;
  popped = null;
  if (!plain || still()) return;
  const link = e.target instanceof Element ? e.target.closest<HTMLAnchorElement>("#conteudo a[href]") : null;
  if (!link || location.pathname !== "/nos" || !hasPhotoHead(link.href) || moveOf(here(), link.href) !== "up") return;
  const picture = pictureOf(link);
  const box = picture?.parentElement;
  if (!picture || !box || !picture.complete || picture.naturalWidth === 0) return;
  box.style.viewTransitionName = "photo";
  pressed = { to: link.href, src: picture.currentSrc || picture.src, box };
};

export function watchMoves() {
  if (!MOVES) return;
  addEventListener("popstate", pop);
  addEventListener("click", press, { capture: true });
  addEventListener("pointerdown", go, { capture: true });
  addEventListener("keydown", go, { capture: true });
  return () => {
    removeEventListener("popstate", pop);
    removeEventListener("click", press, { capture: true });
    removeEventListener("pointerdown", go, { capture: true });
    removeEventListener("keydown", go, { capture: true });
  };
}

/** The page of `to` is about to take the place of that of `from`. Nothing moves under what lies over the page; the conversation at the side of a computer is beside it. */
export function begin(from: string, to: string) {
  if (!MOVES || typeof document === "undefined") return;
  const back = drawn || (popped !== null && sameAddress(popped, to));
  moving.default = back || still() || document.querySelector("dialog:modal") ? "none" : (moveOf(from, to, matchMedia(COMPUTER).matches) ?? "none");
  down = scrollY;
}

/** The new page has its place: the one that leaves is drawn where it was, however far down that is. */
export const placed = () => document.documentElement.style.setProperty("--was", `${scrollY - down}px`);

/** It is there, and what it moved with is over. */
export function arrived() {
  moving.default = "none";
  popped = null;
  drawn = false;
}

/** The picture that was pressed to come to an address, which stands in the place of the large one until that is there. */
export const smallOf = (address: string) => (pressed && sameAddress(pressed.to, address) ? pressed.src : null);
/** The large one is there. */
export const grown = letGo;
