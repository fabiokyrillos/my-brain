/**
 * What lies over the page: the sheets, the conversation of a phone. Each has an entry in the browser's history, at the
 * address of the page, so that "Voltar" takes away the last one opened and not the page. The history is only put right
 * after the fact, once: what closes and opens in one go changes nothing in it.
 */
export type Layer = {
  /** Leaves it as the person does, with its question; with `then`, that is done in its place. */
  leave: (then?: () => void) => void;
  /** Takes it away and asks nothing. */
  shut: () => void;
  /** The control that opened it. */
  opener?: () => HTMLElement | null | undefined;
  /** What is chosen in it changes the address of the page under it, and it stays open: the filters of a list. */
  stays?: boolean;
  /** It goes on over the next page: the conversation. */
  follows?: boolean;
};

const MARK = "over";
const layers: Layer[] = [];
/** How many entries of ours are at the top of the history; the address they stand at, and that of the page under them. */
let entries = 0;
let at = "";
let under = "";
/** The last address of the page that was seen. */
let here = "";
/** What the choices of a sheet that stays open made of the address: the entry under it takes it when the sheet goes. */
let chosen: { state: unknown; href: string } | null = null;
let choosing = false;
/** A step back that the app itself asked for, and how long it is. */
let steps = 0;
let asked = false;
/** The app is on its way to another page: the entry is left behind, and passed over later. */
let going: ReturnType<typeof setTimeout> | null = null;

/** Puts one more over the page. */
export function lay(layer: Layer) {
  layers.push(layer);
  putRight();
}

/** It is no longer there. */
export function lift(layer: Layer | null) {
  const place = layer ? layers.indexOf(layer) : -1;
  if (place < 0) return;
  choosing = Boolean(layer?.stays);
  layers.splice(place, 1);
  putRight();
}

/** It goes, and the page that a link of it leads to takes the place of its entry. */
export function hand(layer: Layer | null) {
  const place = layer ? layers.indexOf(layer) : -1;
  if (place < 0) return;
  layers.splice(place, 1);
  if (entries > 0) entries -= 1;
}

/** Whether something of here is over the page: "Voltar" is about that, and not about the page. */
export const isOver = () => entries > 0;

/** Does `then` in the place of all that is open, after the question of the one in front, when it has one; it is told what opened the first of them. */
export function inPlace(then: (opener: HTMLElement | null) => void) {
  const all = () => {
    const opener = layers[0]?.opener?.() ?? null;
    for (const layer of [...layers]) layer.shut();
    then(opener);
  };
  const top = layers.at(-1);
  if (top) top.leave(all);
  else all();
}

/** Said right before the app opens another page and closes what was open: no step back may cross that. */
export function onItsWay() {
  if (going) clearTimeout(going);
  going = setTimeout(() => {
    going = null;
    putRight();
  }, 1000);
}

function putRight() {
  if (asked) return;
  asked = true;
  queueMicrotask(() => {
    asked = false;
    settle();
  });
}

function settle() {
  if (steps > 0) return;
  if (entries > 0 && location.href !== at) return moved();
  const more = layers.length - entries;
  if (more > 0) {
    if (entries === 0) under = location.href;
    at = location.href;
    for (let i = 0; i < more; i++) history.pushState({ [MARK]: true }, "");
    entries += more;
  } else if (more < 0 && !going) {
    steps = -more;
    history.go(more);
  }
}

/** The page has another address: told by the shell, once the router has written it. */
export function moved() {
  if (entries > 0 && location.href !== at) {
    if (layers.at(-1)?.stays || (choosing && steps > 0)) {
      at = location.href;
      chosen = { state: history.state, href: at };
    } else if (steps === 0) {
      forget();
      for (const layer of [...layers]) if (!layer.follows) layer.shut();
      putRight();
    }
  }
  here = location.href;
}

function forget() {
  entries = 0;
  chosen = null;
  choosing = false;
  if (going) clearTimeout(going);
  going = null;
}

/** The entry that is now on top says what was chosen in the sheet that stood over it. */
function keepChosen() {
  if (chosen && location.href !== chosen.href) {
    history.replaceState({ ...(chosen.state as object | null), [MARK]: undefined }, "", chosen.href);
    under = at = chosen.href;
  }
  chosen = null;
  choosing = false;
}

/** Before the router hears of it, which would take the same address for a navigation. */
function back(e: PopStateEvent) {
  if (steps > 0) {
    entries = Math.max(entries - steps, 0);
    steps = 0;
    e.stopImmediatePropagation();
    keepChosen();
    return settle();
  }
  if (entries > 0 && location.href === under) {
    entries -= 1;
    e.stopImmediatePropagation();
    keepChosen();
    layers.at(-1)?.leave();
    // One that asks first is still there, and has its entry again.
    return putRight();
  }
  if (entries > 0) {
    forget();
    for (const layer of [...layers]) layer.shut();
  }
  // The entry of a sheet that is gone, left behind by the page that was opened from it: it is passed over.
  if ((e.state as Record<string, unknown> | null)?.[MARK]) {
    e.stopImmediatePropagation();
    history.go(location.href === here ? 1 : -1);
  }
}

/** Listens to "Voltar" while the app is there. */
export function watchBack() {
  addEventListener("popstate", back, { capture: true });
  return () => removeEventListener("popstate", back, { capture: true });
}
