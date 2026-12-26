"use client";

import { useEffect } from "react";

/** How long what stands over it may still be coming. */
const COMING = 4000;

/**
 * In a part of a page that comes after it: when the address names that part (`#id`), brings it into sight, which the browser
 * looks for only once, before it is there; and keeps it there while what stands over it grows, until the person does something.
 */
export function Reach({ id }: { id: string }) {
  useEffect(() => {
    const [part, page] = [document.getElementById(id), document.getElementById("conteudo")];
    if (location.hash !== `#${id}` || !part || !page) return;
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
  }, [id]);
  return null;
}
