import Link from "next/link";
import { formatMoney } from "@/lib/finance";
import type { Spend } from "@/lib/trip-costs";
import { COST_ORDERS, COST_ORDER_KEYS, type CostOrder, costMade, costMark, costRows, costWhen, looseWords, tripsHref, withoutCostWords } from "@/lib/trip-views";
import type { Trip } from "@/lib/trips";
import { AmountRow } from "@/components/amount-row";
import { Badge } from "@/components/badge";
import { Block, Empty } from "@/components/block";
import { button } from "@/components/button";
import { Fold } from "@/components/disclosure";
import { Segments } from "@/components/tabs";

/** The trips that stand before the fold. */
const FIRST = 8;

/**
 * "Custos" of "Viagens": what each trip cost, side by side, in two orders. The amounts are those of `trip_spend`, one by
 * one: they are never added up. `loose`: how many purchases of the category are of no trip; `page`: a trip on its "Custos".
 */
export function AllCosts({ trips, spent, loose, order, page }: { trips: Trip[]; spent: Map<string, Spend>; loose: number; order: CostOrder; page: (id: string) => string }) {
  const rows = costRows(trips, spent, order);
  const without = trips.filter((t) => !spent.has(t.trip_id));
  const largest = Math.max(...rows.map((r) => r.cost.total), 0);
  const line = ({ trip: t, cost }: (typeof rows)[number]) => {
    const mark = costMark(t);
    return (
      <AmountRow
        away
        key={t.trip_id}
        name={t.title}
        href={page(t.trip_id)}
        amount={formatMoney(cost.total)}
        value={cost.total}
        largest={largest}
        beside={mark ? <> <Badge look="line">{mark}</Badge></> : null}
        meta={costWhen(t)}
        under={costMade(cost)}
      />
    );
  };
  return (
    <div className="flex flex-col gap-4">
      <Block title="Quanto custou cada viagem">
        {rows.length === 0 ? <Empty>Nenhuma viagem tem compras ligadas ainda. Abra uma viagem e, em “Custos”, use “Adicionar compras”.</Empty> : null}
        {rows.length > 1 ? <Segments stay label="Ordem das viagens" tabs={COST_ORDER_KEYS.map((o) => ({ href: tripsHref("custos", o), label: COST_ORDERS[o], active: o === order }))} /> : null}
        <ul>{rows.slice(0, FIRST).map(line)}</ul>
        {rows.length > FIRST ? (
          <Fold list rest label={`Ver as ${rows.length} viagens`}>
            <ul>{rows.slice(FIRST).map(line)}</ul>
          </Fold>
        ) : null}
      </Block>
      {without.length > 0 ? (
        <div className="text-meta text-muted">
          <p>{withoutCostWords(without.length)}</p>
          <Fold list label="Ver quais" less="Esconder">
            <ul aria-label="Viagens sem compras">
              {without.map((t) => (
                <li key={t.trip_id}>
                  <Link href={page(t.trip_id)} className={`${button.text} text-ink wrap-anywhere`}>
                    {t.title}
                  </Link>
                </li>
              ))}
            </ul>
          </Fold>
        </div>
      ) : null}
      {loose > 0 ? <p className="text-meta text-muted">{looseWords(loose)}</p> : null}
    </div>
  );
}
