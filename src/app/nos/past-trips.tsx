"use client";

import { startTransition, useEffect, useOptimistic, useRef, useState } from "react";
import { byYear } from "@/lib/trip-days";
import { Row, Rows } from "@/components/block";
import { button } from "@/components/button";
import { PhotoTile, Tiles } from "@/components/card";
import { OFFLINE, useSay } from "@/components/done-line";
import { IconSegments } from "@/components/tabs";
import { showPastInCards } from "./past-look";

/** `meta`: its days, and in the list its cities too; the picture is that of the look in use. */
export type PastTrip = { id: string; href: string; starts_on: string | null; title: string; meta: string; amount: string | null; picture: React.ReactNode };

/** Whether all of them were asked for, for as long as the app is open: the way back from a trip finds the page as it was. */
let asked = false;
/** Whether the look was just pressed: the other one has another place on a computer, and the focus goes there with it. */
let pressed = false;
/** The look that was last on the screen, for the shape that waits for the page. */
let seen = false;
export const lastInCards = () => seen;

/** "Ver em lista" and "Ver em cartões": kept on this device, and drawn by the server, so that the page never shows one and then the other. */
export function PastLook({ cards }: { cards: boolean }) {
  const [now, choose] = useOptimistic(cards);
  const line = useRef<HTMLDivElement>(null);
  const say = useSay();
  useEffect(() => {
    seen = cards;
    if (!pressed) return;
    pressed = false;
    if (document.activeElement === document.body) line.current?.querySelector<HTMLElement>("[aria-pressed=true]")?.focus();
  }, [cards]);
  return (
    <IconSegments
      ref={line}
      label="Como ver as viagens que já fizemos"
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
          await showPastInCards(next).catch(() => {
            pressed = false;
            say({ error: OFFLINE });
          });
        });
      }}
    />
  );
}

/**
 * The trips that are over, the latest first: a list by year, or `cards` in one grid, which years would leave holes in. All
 * of them are on the page from the start, and those after the first `phone`, or `desk` on a computer, are seen once they are asked for.
 */
export function PastTrips({ trips, phone, desk, cards }: { trips: PastTrip[]; phone: number; desk: number; cards: boolean }) {
  const [all, setAll] = useState(asked);
  const hidden = (i: number) => (all ? "" : `${i >= phone ? "phone:hidden" : ""} ${i >= desk ? "desk:hidden" : ""}`);
  const rest = (shown: number) => trips.length - shown;
  const words = (n: number) => (n === 1 ? "Ver a outra" : `Ver as outras ${n}`);
  const places = new Map(trips.map((t, i) => [t, i]));

  return (
    <>
      {cards ? (
        <Tiles close>
          {trips.map((t, i) => (
            <PhotoTile key={t.id} className={hidden(i)} href={t.href} picture={t.picture} title={t.title} line={t.meta} amount={t.amount} />
          ))}
        </Tiles>
      ) : (
        <div className="flex flex-col gap-3">
          {byYear(trips).map(({ year, trips: list }) => (
            <div key={year} className={hidden(places.get(list[0])!)}>
              <h3 className="text-label text-muted">{year}</h3>
              <Rows label={`Viagens de ${year}`}>
                {list.map((t) => (
                  <Row key={t.id} alike className={hidden(places.get(t)!)} href={t.href} picture={t.picture} title={<span className="font-semibold">{t.title}</span>} meta={t.meta} trail={t.amount ? <span className="font-semibold whitespace-nowrap">{t.amount}</span> : null} />
                ))}
              </Rows>
            </div>
          ))}
        </div>
      )}
      {rest(phone) > 0 ? (
        <button
          type="button"
          aria-expanded={all}
          onClick={() => {
            asked = !all;
            setAll(!all);
          }}
          className={`self-start ${button.tonal} ${rest(desk) > 0 ? "" : "desk:hidden"}`}
        >
          {all ? (
            "Ver menos"
          ) : (
            <>
              <span className="desk:hidden">{words(rest(phone))}</span>
              <span className="phone:hidden">{words(rest(desk))}</span>
            </>
          )}
        </button>
      ) : null}
    </>
  );
}
