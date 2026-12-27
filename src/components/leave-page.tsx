"use client";

import { useRef, useState } from "react";
import { Discard, Out } from "./dialog";
import { useWaysOut } from "./leave";
import { hasUnsaved } from "./unsaved";

/**
 * What a `Dialog` does for the form in it, for a form that has a page of its own: a link, "Voltar" and a `LeaveButton` ask
 * first, with the same question, when something was changed and not saved. `keeps`: the addresses (what is after the
 * domain) where the form stays as it is, by the start of their path and a name in their query; none, when any other leaves it.
 */
export function LeavePage({ keeps, children }: { keeps?: { path: string; param: string }; children: React.ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  /** What is done once the person gives up what was changed. */
  const [asked, setAsked] = useState<{ then: () => void } | null>(null);
  /** The person gave it up: what comes now is not asked about again. */
  const given = useRef(false);

  const unsaved = () => !given.current && hasUnsaved(box.current);
  const hold = (then: () => void) => {
    if (!unsaved()) return false;
    setAsked({ then });
    return true;
  };
  useWaysOut(true, unsaved, (then, to) => {
    const { origin, pathname, searchParams } = new URL(to);
    return !(keeps && origin === location.origin && pathname === keeps.path && searchParams.has(keeps.param)) && hold(then);
  });
  const leave = (then: () => void = () => {}) => void (hold(then) || then());

  return (
    <div ref={box} className="contents">
      <Out.Provider value={{ close: () => {}, leave }}>{children}</Out.Provider>
      {asked ? (
        <Discard
          answer={(discard) => {
            setAsked(null);
            if (!discard) return;
            given.current = true;
            asked.then();
          }}
        />
      ) : null}
    </div>
  );
}
