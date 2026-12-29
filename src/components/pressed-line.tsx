"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect } from "react";

/** For each address, the link that was pressed in it last, and how far down the window it was. */
const pressed = new Map<string, { href: string; top: number }>();
const MANY = 30;
/** For how long a line that is not there yet is waited for: the lists may come after the address. */
const WAIT = 2000;
/** What a person does to move the page: from then on it stays where they put it. */
const MOVES = ["wheel", "touchstart", "pointerdown", "keydown"] as const;
/** Whether the page in sight was reached through the history of the browser. */
let back = false;

const pop = () => {
  back = true;
};
const press = (e: MouseEvent) => {
  back = false;
  const link = e.target instanceof Element ? e.target.closest("#conteudo a[href]") : null;
  if (!link) return;
  const from = location.pathname + location.search;
  pressed.delete(from);
  pressed.set(from, { href: link.getAttribute("href")!, top: link.getBoundingClientRect().top });
  if (pressed.size > MANY) pressed.delete(pressed.keys().next().value!);
};

/**
 * On the way back, the line that was pressed is in sight again. The browser puts a page back by itself as far down as it
 * was, but only when all of the page is there at that moment, which is not always so; this does it when it did not.
 */
export function PressedLine() {
  const address = `${usePathname()}?${useSearchParams()}`;
  useEffect(() => {
    addEventListener("popstate", pop);
    addEventListener("click", press, { capture: true });
  }, []);
  useEffect(() => {
    // The browser is given its turn first; and the page may be drawn before `pop` is told.
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(look);
    });
    const until = performance.now() + WAIT;
    const stop = () => {
      cancelAnimationFrame(frame);
      for (const move of MOVES) removeEventListener(move, stop, { capture: true });
    };
    const look = () => {
      const was = back ? pressed.get(location.pathname + location.search) : null;
      const line = was && [...document.querySelectorAll(`#conteudo a[href="${CSS.escape(was.href)}"]`)].find((a) => a.checkVisibility());
      if (was && !line && performance.now() < until) {
        frame = requestAnimationFrame(look);
        return;
      }
      stop();
      const box = line?.getBoundingClientRect();
      if (was && box && (box.top < 0 || box.bottom > innerHeight)) scrollBy({ top: box.top - was.top, behavior: "instant" });
    };
    for (const move of MOVES) addEventListener(move, stop, { capture: true, passive: true });
    return stop;
  }, [address]);
  return null;
}
