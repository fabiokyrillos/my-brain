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
