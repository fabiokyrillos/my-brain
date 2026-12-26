import { type RefObject, useEffect, useEffectEvent, useRef } from "react";
import { isOver } from "./over";

/**
 * For a control that makes its own line leave a list. `remember` notes where the line stands before the action; when the
 * control goes with the keyboard's focus on it, the focus passes to the next line, or to the heading of the list.
 */
export function useLeave(control: RefObject<HTMLElement | null>) {
  const next = useRef<() => HTMLElement | null | undefined>(null);
  useEffect(
    () => () => {
      if (document.activeElement === document.body) next.current?.()?.focus({ preventScroll: true });
    },
    [],
  );
  return function remember() {
    const line = control.current?.closest("li, tr");
    // Outside the line itself, which may be a section with a heading of its own.
    const heading = (line?.parentElement ?? control.current)?.closest("section")?.querySelector<HTMLElement>("h2") ?? document.getElementById("conteudo");
    const around = [line?.nextElementSibling, line?.previousElementSibling];
    next.current = () => around.map((l) => (l?.isConnected ? l.querySelector<HTMLElement>("[data-tick], a, summary, button") : null)).find(Boolean) ?? (heading?.isConnected ? heading : document.getElementById("conteudo"));
  };
}

/**
 * The same for a `list` that is only in the page, each line with a button that takes it away: called with the place of the
 * line, before it goes, the focus passes to the one that takes that place, or to the button that chooses files.
 */
export function useLeaveChosen(box: RefObject<HTMLElement | null>, list: unknown[]) {
  const gone = useRef<number | null>(null);
  useEffect(() => {
    if (gone.current === null) return;
    const left = box.current?.querySelectorAll<HTMLElement>("li button");
    (left?.[Math.min(gone.current, left.length - 1)] ?? box.current?.querySelector<HTMLElement>("input[type=file]"))?.focus({ preventScroll: true });
    gone.current = null;
  }, [box, list]);
  return (place: number) => {
    gone.current = place;
  };
}

/** The part of the Navigation API that is used here, which TypeScript does not know yet. */
type Going = Event & { navigationType: string; destination: { url: string; key: string } };
type Navigation = EventTarget & { traverseTo: (key: string) => void };

/**
 * The ways out of a page, while `on`: a link of the app, and "Voltar", in the browsers that let a page keep it. Each asks
 * `hold`, with where it leads (`to`) and how to go there later (`then`), and the page stays when it answers true. Closing
 * the page or loading it again has the question of the browser, when `unsaved` says that something would be lost.
 */
export function useWaysOut(on: boolean, unsaved: () => boolean, hold: (then: () => void, to: string) => boolean) {
  const lost = useEffectEvent(unsaved);
  const held = useEffectEvent(hold);
  useEffect(() => {
    if (!on) return;
    const stop = (e: Event) => {
      e.preventDefault();
      e.stopPropagation();
    };
    const unload = (e: Event) => lost() && e.preventDefault();
    const press = (e: MouseEvent) => {
      const link = e.target instanceof Element ? e.target.closest("a") : null;
      if (link?.href && link.target !== "_blank" && !(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) && held(() => link.click(), link.href)) stop(e);
    };
    const { navigation } = window as Window & { navigation?: Navigation };
    const back = (e: Event) => {
      const { navigationType, destination } = e as Going;
      // What is over the page has an entry of its own: putting it away leaves nothing.
      if (navigationType !== "traverse" || !e.cancelable || isOver() || destination.url === location.href) return;
      if (held(() => navigation?.traverseTo(destination.key), destination.url)) stop(e);
    };
    window.addEventListener("beforeunload", unload);
    window.addEventListener("click", press, true);
    navigation?.addEventListener("navigate", back);
    return () => {
      window.removeEventListener("beforeunload", unload);
      window.removeEventListener("click", press, true);
      navigation?.removeEventListener("navigate", back);
    };
  }, [on]);
}

/** While `on`, leaving the page asks first, with a question of the browser. */
export const useAskToLeave = (on: boolean, question: string) =>
  useWaysOut(
    on,
    () => true,
    () => !window.confirm(question),
  );
