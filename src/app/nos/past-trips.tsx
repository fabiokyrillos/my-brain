"use client";

import { useState } from "react";
import { byYear } from "@/lib/trip-days";
import { Row, Rows } from "@/components/block";
import { button } from "@/components/button";

export type PastTrip = { id: string; href: string; starts_on: string | null; title: string; meta: string; amount: string | null; picture: React.ReactNode };

/** Whether all of them were asked for, for as long as the app is open: the way back from a trip finds the page as it was. */
let asked = false;

/**
 * The trips that are over, by year, the latest first. All of them are on the page from the start, and those after the first
 * `phone`, or `desk` on a computer, are seen once they are asked for.
 */
export function PastTrips({ trips, phone, desk }: { trips: PastTrip[]; phone: number; desk: number }) {
  const [all, setAll] = useState(asked);
  const hidden = (i: number) => (all ? "" : `${i >= phone ? "phone:hidden" : ""} ${i >= desk ? "desk:hidden" : ""}`);
  const rest = (shown: number) => trips.length - shown;
  const words = (n: number) => (n === 1 ? "Ver a outra" : `Ver as outras ${n}`);
  const places = new Map(trips.map((t, i) => [t, i]));

  return (
    <>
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
