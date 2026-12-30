"use client";

import { formatMoney } from "@/lib/finance";
import { type Order, putInOrder } from "@/lib/list-order";
import { type CostRow, costMade, costMark, costUnder, costWhen, looseWords, withoutCostWords } from "@/lib/trip-views";
import { AmountRow } from "@/components/amount-row";
import { Badge } from "@/components/badge";
import { Block, Empty, Row, Rows } from "@/components/block";
import { PhotoTile, Tiles } from "@/components/card";
import { Fold } from "@/components/fold";
import { useKeptChoice } from "@/components/kept-choice";
import { OrderHeads } from "@/components/sort-head";
import { SegmentButtons } from "@/components/tabs";
import { ListOrCards, useFirstOnes } from "./trip-looks";

/** The trips that are seen before the others are asked for. */
const FIRST = 8;
const [TOTAL, BY_DAY] = ["Total", "Por dia"];

/** A trip that has purchases, with the way to them and its picture, which is that of the look in use. */
export type CostLine = CostRow & { href: string; picture: React.ReactNode };

/**
 * "Quanto custou cada uma": what each trip cost, side by side, whole or for each of its days, in the order of the heads, in
 * a list with bars or in `cards`. The amounts are those of `trip_spend`, one by one, and that of a day comes with them: they
 * are never added up. `without`: the trips that have no purchase; `loose`: how many purchases of the category are of no
 * trip; `first`: the order that it opens in.
 */
export function AllCosts({ rows, without, loose, cards, first }: { rows: CostLine[]; without: { id: string; title: string; href: string }[]; loose: number; cards: boolean; first: Order }) {
  const [order, put] = useKeptChoice<Order>("custos", first);
  const [byDay, setByDay] = useKeptChoice("custos, por dia", false);
  const amountOf = (r: CostLine) => (byDay ? r.each : r.cost.total);
  const inOrder = putInOrder(rows, order, (r) => ({ on: r.trip.starts_on, name: r.trip.title, value: amountOf(r) }));
  const largest = Math.max(...rows.map((r) => amountOf(r) ?? 0), 0);
  const { hidden, more } = useFirstOnes("custos", rows.length, FIRST, FIRST);
  const markOf = (r: CostLine) => {
    const mark = costMark(r.trip);
    return mark ? <Badge look="line">{mark}</Badge> : null;
  };

  const line = (r: CostLine, i: number) => {
    const [amount, mark] = [amountOf(r), markOf(r)];
    return (
      <AmountRow
        key={r.trip.trip_id}
        className={hidden(i)}
        picture={r.picture}
        name={r.trip.title}
        href={r.href}
        amount={amount === null ? "" : formatMoney(amount)}
        {...(amount === null ? { bar: false } : { value: amount, largest })}
        beside={mark ? <> {mark}</> : null}
        under={
          <>
            <span className="block">{costUnder(r, byDay)}</span>
            <span className="block">{costMade(r.cost)}</span>
          </>
        }
      />
    );
  };
  const heads = rows.length > 1 ? <OrderHeads order={order} put={put} /> : null;
  // On a computer a name and its amount are read together; the cards take the page.
  const width = cards ? "" : "desk:max-w-3xl";

  return (
    <div className="flex flex-col gap-4">
      <Block>
        <h2 className="sr-only">Viagens com compras</h2>
        {rows.length === 0 ? (
          <Empty title="Nenhuma viagem tem compras ligadas ainda.">Quanto cada viagem custou aparece aqui, lado a lado. Abra uma viagem e, em “Custos”, use “Adicionar compras”.</Empty>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
              <div className="min-w-0 flex-1 basis-40 wide:max-w-60">
                <SegmentButtons
                  label="Como dizer quanto custou"
                  options={[
                    { label: TOTAL, active: !byDay },
                    { label: BY_DAY, active: byDay },
                  ]}
                  choose={(label) => setByDay(label === BY_DAY)}
                />
              </div>
              <ListOrCards of="custos" cards={cards} />
            </div>
            {cards ? (
              <div className="flex flex-col gap-3">
                {heads}
                <Tiles close>
                  {inOrder.map((r, i) => {
                    const amount = amountOf(r);
                    return <PhotoTile key={r.trip.trip_id} className={hidden(i)} href={r.href} picture={r.picture} title={r.trip.title} line={costWhen(r.trip)} amount={amount === null ? null : formatMoney(amount)} badge={markOf(r)} />;
                  })}
                </Tiles>
              </div>
            ) : (
              <div className={`flex flex-col ${width}`}>
                {heads}
                <ul aria-label="Quanto custou cada uma" className="divide-y divide-line">
                  {inOrder.map(line)}
                </ul>
              </div>
            )}
            {more}
          </>
        )}
      </Block>
      {without.length > 0 ? (
        <div className={`text-meta text-muted ${width}`}>
          <p>{withoutCostWords(without.length)}</p>
          <Fold list label="Ver quais" less="Esconder">
            <div className="text-body text-ink">
              <Rows label="Viagens sem compras">
                {without.map((t) => (
                  <Row key={t.id} href={t.href} title={t.title} />
                ))}
              </Rows>
            </div>
          </Fold>
        </div>
      ) : null}
      {loose > 0 ? <p className="text-meta text-muted">{looseWords(loose)}</p> : null}
    </div>
  );
}
