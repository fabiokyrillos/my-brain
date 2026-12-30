"use client";

import { startTransition, useEffect, useOptimistic, useRef } from "react";
import type { Looked } from "@/lib/trip-address";
import { button } from "@/components/button";
import { OFFLINE, useSay } from "@/components/done-line";
import { useKeptChoice } from "@/components/kept-choice";
import { IconSegments } from "@/components/tabs";
import { showInCards } from "./past-look";

/** Whether the look was just pressed: the other one may have another place on the page, and the focus goes there with it. */
let pressed = false;
/** The look that each was last on the screen in, for the shape that waits for its page. */
const seen: Record<Looked, boolean> = { feitas: false, custos: false };
export const lastInCards = (of: Looked) => seen[of];

const LABELS: Record<Looked, string> = { feitas: "Como ver as viagens que já fizemos", custos: "Como ver quanto custou cada uma" };

/** "Ver em lista" and "Ver em cartões": kept on this device, for each of the two pages apart, and drawn by the server, so that the page never shows one and then the other. */
export function ListOrCards({ of, cards }: { of: Looked; cards: boolean }) {
  const [now, choose] = useOptimistic(cards);
  const line = useRef<HTMLDivElement>(null);
  const say = useSay();
  useEffect(() => {
    seen[of] = cards;
    if (!pressed) return;
    pressed = false;
    if (document.activeElement === document.body) line.current?.querySelector<HTMLElement>("[aria-pressed=true]")?.focus();
  }, [of, cards]);
  return (
    <IconSegments
      ref={line}
      label={LABELS[of]}
      options={[
        { label: "Ver em lista", icon: "list", active: !now },
        { label: "Ver em cartões", icon: "grid", active: now },
      ]}
      choose={(label) => {
        const next = label === "Ver em cartões";
        if (next === now) return;
        startTransition(async () => {
          choose(next);
          pressed = true;
          await showInCards(of, next).catch(() => {
            pressed = false;
            say({ error: OFFLINE });
          });
        });
      }}
    />
  );
}

/**
 * The first ones of a list, `phone` of them, or `desk` on a computer, and the button that shows the others. All of them are
 * in the page from the start. Kept while the app is open: the way back from a trip finds the page as it was. `hidden`: the
 * class of the one in a place of the list.
 */
export function useFirstOnes(of: Looked, count: number, phone: number, desk: number) {
  const [all, setAll] = useKeptChoice(`${of}, todas`, false);
  const words = (rest: number) => (rest === 1 ? "Ver a outra" : `Ver as outras ${rest}`);
  return {
    hidden: (i: number) => (all ? "" : `${i >= phone ? "phone:hidden" : ""} ${i >= desk ? "desk:hidden" : ""}`),
    more:
      count > Math.min(phone, desk) ? (
        <button type="button" aria-expanded={all} onClick={() => setAll(!all)} className={`self-start ${button.tonal} ${count > phone ? "" : "phone:hidden"} ${count > desk ? "" : "desk:hidden"}`}>
          {all ? (
            "Ver menos"
          ) : (
            <>
              <span className="desk:hidden">{words(count - phone)}</span>
              <span className="phone:hidden">{words(count - desk)}</span>
            </>
          )}
        </button>
      ) : null,
  };
}
