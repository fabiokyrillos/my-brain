"use client";

import { useEffect, useRef } from "react";

/**
 * Around the costs of a trip, whose rows filter its purchases, the block `list`: after a press on a row that block comes
 * into view, with the focus on its heading; when the filter goes, the page stays, and the heading takes the focus only from
 * what left with it. `chosen`: the row, a subcategory or a city, or null for every purchase; `words`: what is shown, said to a screen reader.
 */
export function OneFilter({ list, chosen, words, children }: { list: string; chosen: string | null; words: string; children: React.ReactNode }) {
  const pressed = useRef(false);
  const before = useRef(chosen);
  useEffect(() => {
    if (before.current === chosen) return;
    before.current = chosen;
    const block = document.getElementById(list);
    const heading = block?.querySelector<HTMLElement>("h2");
    if (chosen !== null && pressed.current) {
      heading?.focus({ preventScroll: true });
      block?.scrollIntoView({ block: "start" });
    } else if (document.activeElement === document.body) {
      heading?.focus({ preventScroll: true });
    }
    pressed.current = false;
  }, [chosen, list]);
  return (
    // A press that opens another tab is not one of these: the link leaves it to the browser.
    <div
      className="contents"
      onClick={(e) => {
        if (e.defaultPrevented && e.target instanceof Element && e.target.closest("a")) pressed.current = true;
      }}
    >
      {children}
      <p role="status" className="sr-only">
        {words}
      </p>
    </div>
  );
}
