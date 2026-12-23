import { type RefObject, useEffect, useRef } from "react";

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

/** The part of the Navigation API that is used here, which TypeScript does not know yet. */
type Going = Event & { navigationType: string };

/**
 * While `on`, leaving the page asks first, with a question of the browser: closing or loading it again, a link of the app
 * (`question`), and "Voltar", in the browsers that let a page keep it.
 */
export function useAskToLeave(on: boolean, question: string) {
  useEffect(() => {
    if (!on) return;
    const stay = (e: Event) => {
      if (window.confirm(question)) return;
      e.preventDefault();
      e.stopPropagation();
    };
    const unload = (e: Event) => e.preventDefault();
    const press = (e: MouseEvent) => {
      const link = e.target instanceof Element ? e.target.closest("a") : null;
      if (link?.href && link.target !== "_blank" && !(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)) stay(e);
    };
    const back = (e: Event) => {
      if ((e as Going).navigationType === "traverse" && e.cancelable) stay(e);
    };
    const { navigation } = window as Window & { navigation?: EventTarget };
    window.addEventListener("beforeunload", unload);
    window.addEventListener("click", press, true);
    navigation?.addEventListener("navigate", back);
    return () => {
      window.removeEventListener("beforeunload", unload);
      window.removeEventListener("click", press, true);
      navigation?.removeEventListener("navigate", back);
    };
  }, [on, question]);
}
