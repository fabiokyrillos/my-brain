"use client";

import { useEffect } from "react";

/** How long what stands over it may still be coming. */
const COMING = 4000;

/**
 * In a part of a page that comes after it: when the address names that part (`#id`), brings it into sight, which the browser
 * looks for only once, before it is there; and keeps it there while what stands over it grows, until the person does something.
 `asked`: the
 * address names it in a word of its own, and that is answered once, not again when the person comes back to the page.
 */
export function Reach({ id, asked }: { id: string; asked?: boolean }) {
  useEffect(() => {
    const [part, page] = [document.getElementById(id), document.getElementById("conteudo")];
    if (!(asked === undefined ? location.hash === `#${id}` : asked && !history.state?.reached) || !part || !page) return;
    if (asked) history.replaceState({ ...history.state, reached: true }, "");
    const reach = () => part.scrollIntoView({ block: "start", behavior: "instant" });
    const grown = new ResizeObserver(reach);
    const acts = ["wheel", "touchstart", "pointerdown", "keydown"] as const;
    const stop = () => {
      grown.disconnect();
      clearTimeout(late);
      for (const act of acts) window.removeEventListener(act, stop);
    };
    const late = setTimeout(stop, COMING);
    for (const act of acts) window.addEventListener(act, stop, { passive: true });
    reach();
    grown.observe(page);
    return stop;
  }, [id, asked]);
  return null;
}
