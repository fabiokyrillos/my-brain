import { useSyncExternalStore } from "react";
import { SCENES } from "@/lib/scenes";

/**
 * The scene of a page while it is on its way, as every page has it at hand: who is told of what. It is told of the press
 * by the router (`src/instrumentation-client.ts`), of the address by `Moves`, and of the page by `arrived`; what is done of
 * it is in `scene-stage.ts`, which comes when the app has nothing else to do. Until then there is no scene.
 */
let stage: typeof import("./scene-stage") | null = null;
let asked = false;
function fetchSoon() {
  if (asked || !SCENES) return;
  asked = true;
  const load = () =>
    import("./scene-stage").then(
      (read) => void (stage = read),
      () => void (asked = false),
    );
  if ("requestIdleCallback" in window) requestIdleCallback(load, { timeout: 4000 });
  else setTimeout(load, 1500);
}

export type Way = "push" | "replace" | "traverse";
/** Where a scene stands, and what says for a screen reader what is on its way. */
export let stand: { place: HTMLElement; voice: HTMLElement } | null = null;
/** The last press was in the conversation, which stays as it is while a page changes beside it. */
let aside = false;

/** The address that was pressed, until the app is there: its tab is the one in use from the press on. */
export let aim: string | null = null;
let listeners: (() => void)[] = [];
export const put = (address: string | null) => {
  if (aim === address) return;
  aim = address;
  for (const tell of listeners) tell();
};
const listen = (tell: () => void) => {
  listeners.push(tell);
  return () => void (listeners = listeners.filter((other) => other !== tell));
};
export const useAim = () => useSyncExternalStore(listen, () => aim, () => null);

/** The router begins to go somewhere. */
export const leaves = (url: string, type: Way) => stage?.leaves(url, type, aside);
/** The app has another address, whose page may still be on its way. */
export const turned = (to: string) => stage?.turned(to);
/** A page is ready, and React puts it on the screen in a moment. */
export const ready = () => stage?.ready();
/** Nothing of a scene is left, and none comes. */
export const dropScene = () => stage?.dropScene();
/** A page is there. True when a scene shows it, which is then its motion. */
export function comes(): boolean {
  fetchSoon();
  return stage?.comes() ?? false;
}

/** `ScenePlace` is there. */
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
