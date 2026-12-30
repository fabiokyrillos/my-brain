"use client";

import { type Order, isByDate, putInOrder } from "@/lib/list-order";
import { byYear, shownOf } from "@/lib/trip-days";
import { Row, Rows } from "@/components/block";
import { PhotoTile, Tiles } from "@/components/card";
import { useKeptChoice } from "@/components/kept-choice";
import { OrderHeads } from "@/components/sort-head";
import { useFirstOnes } from "./trip-looks";

/** `meta`: its days, and in the list its cities too, under the heading of its year; `dated`: the same where no year stands over it; the picture is that of the look in use. */
export type PastTrip = { id: string; href: string; starts_on: string | null; title: string; meta: string; dated: string; cost: number | null; amount: string | null; picture: React.ReactNode };

/**
 * The trips that are over, in the order of its heads, the latest first to begin with: a list, by year while it is in the
 * order of the days, or `cards` in one grid, which years would leave holes in. The first ones of that order are seen, and the others once they are asked for.
 */
export function PastTrips({ trips, cards }: { trips: PastTrip[]; cards: boolean }) {
  const [order, put] = useKeptChoice<Order>("feitas", "recente");
  const inOrder = putInOrder(trips, order, (t) => ({ on: t.starts_on, name: t.title, value: t.cost }));
  const byDate = isByDate(order);
  const first = (least: number) => (cards || !byDate ? Math.min(trips.length, least) : shownOf(inOrder, least));
  const { hidden, more } = useFirstOnes("feitas", trips.length, first(6), first(cards ? 8 : 9));
  const places = new Map(inOrder.map((t, i) => [t, i]));
  const line = (t: PastTrip) => (
    <Row key={t.id} alike className={hidden(places.get(t)!)} href={t.href} picture={t.picture} title={<span className="font-semibold">{t.title}</span>} meta={byDate ? t.meta : t.dated} trail={t.amount ? <span className="font-semibold whitespace-nowrap">{t.amount}</span> : null} />
  );
  const heads = trips.length > 1 ? <OrderHeads order={order} put={put} /> : null;

  return (
    <>
      {cards ? (
        <div className="flex flex-col gap-3">
          {heads}
          <Tiles close>
            {inOrder.map((t, i) => (
              <PhotoTile key={t.id} className={hidden(i)} href={t.href} picture={t.picture} title={t.title} line={t.dated} amount={t.amount} />
            ))}
          </Tiles>
        </div>
      ) : byDate ? (
        <div className="flex flex-col gap-3">
          {heads}
          {byYear(inOrder).map(({ year, trips: list }) => (
            <div key={year} className={hidden(places.get(list[0])!)}>
              <h3 className="text-label text-muted">{year}</h3>
              <Rows label={`Viagens de ${year}`}>{list.map(line)}</Rows>
            </div>
          ))}
        </div>
      ) : (
        <div className="flex flex-col">
          {heads}
          <Rows label="Viagens que já fizemos">{inOrder.map(line)}</Rows>
        </div>
      )}
      {more}
    </>
  );
}
