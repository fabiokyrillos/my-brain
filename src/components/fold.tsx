"use client";

import { useEffect, useRef, useState } from "react";
import { openLabel } from "@/lib/folds";
import { button } from "./button";
import { type Done, useSay } from "./done-line";
import { Saved, useSaved } from "./saved";

/** The rest of a list, and a label that begins with "Ver", have their pair; any other says what it reads when open. */
type FoldLabel = { label: string; rest: true; less?: undefined } | { label: `Ver ${string}`; rest?: undefined; less?: string } | { label: string; rest?: undefined; less: string };

/**
 * A closed section inside a block or a sheet: its name as a small button, and under it more of what is already there. `open` opens it;
 * when it stops being true, what the person has in front of them stays. `list`: it holds rows, and a save in one of them
 * leaves it open.
 * Open, its control says something else (`openLabel`): `rest` for the rest of a list, `less` for words of its own.
 */
export function Fold({ label, less, rest, open, list = false, id, children }: FoldLabel & { open?: boolean; list?: boolean; id?: string; children: React.ReactNode }) {
  const box = useRef<HTMLDetailsElement>(null);
  const say = useSay();
  // Inside something open, a save closes that; alone, it closes this.
  const outer = useSaved();
  const [first] = useState(open);
  useEffect(() => {
    if (open && box.current) box.current.open = true;
  }, [open]);
  const own = (done: Done) => {
    if (box.current) {
      if (box.current.contains(document.activeElement)) box.current.querySelector("summary")?.focus({ preventScroll: true });
      box.current.open = false;
    }
    say(done);
  };
  return (
    <details
      ref={box}
      id={id}
      open={first}
      className="max-w-full scroll-mt-4 open:w-full"
      onKeyDown={(e) => {
        if (e.key !== "Escape" || !e.currentTarget.open) return;
        e.stopPropagation();
        e.currentTarget.open = false;
        e.currentTarget.querySelector("summary")?.focus();
      }}
    >
      {/* The browser opens it by itself: which of the two is seen, and read, is of the style. */}
      <summary className={`list-none [&::-webkit-details-marker]:hidden ${button.tonal}`}>
        <span className="[details[open]>summary>&]:hidden">{label}</span>
        <span className="hidden [details[open]>summary>&]:inline">{openLabel(label, { rest, less })}</span>
      </summary>
      <div className="pt-1 pb-3 [&_form]:max-w-2xl">
        <Saved.Provider value={list ? null : (outer ?? own)}>{children}</Saved.Provider>
      </div>
    </details>
  );
}
