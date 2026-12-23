import type { SupabaseClient } from "@supabase/supabase-js";
import { formatMoney } from "@/lib/finance";
import { type Purchase, type Spend, datedDay, daysBefore, eachText, paidText, purchaseCount, purchaseDay, readBreakdown, readPurchases, readSpend, readSubcategories, toCome } from "@/lib/trip-costs";
import { NO_SUBCATEGORY } from "@/lib/subcategories";
import type { Trip } from "@/lib/trips";
import { AmountRow, lineAmount } from "@/components/amount-row";
import { Badge } from "@/components/badge";
import { TwoPartBar } from "@/components/bar";
import { Block, Empty, Row, Rows } from "@/components/block";
import { fitted } from "../financas/figures";
import { AddPurchases, TakeOut } from "./add-purchases";

/** "Custos": what the trip cost and what on, its purchases, and the way to give it one that its dates do not say. */
export async function Costs({ db, t, trips }: { db: SupabaseClient; t: Trip; trips: Trip[] }) {
  const mine = readPurchases(db, t.trip_id);
  const [spent, purchases, addable, breakdown, subcategories] = await Promise.all([
    readSpend(db),
    mine,
    readPurchases(db, t.trip_id, true),
    readBreakdown(db, t.trip_id),
    mine.then((all) => readSubcategories(db, all)),
  ]);
  const largest = Math.max(...breakdown.map((r) => r.total), 0);
  const titles = new Map(trips.map((x) => [x.trip_id, x.title]));
  const cost = spent.get(t.trip_id);
  const byHand = purchases.some((p) => p.how === "linked");
  return (
    <>
      {cost ? <Figure cost={cost} /> : null}
      {breakdown.length > 0 ? (
        <Block title="Com o quê">
          <ul>
            {breakdown.map((r) => (
              <AmountRow key={r.label} name={r.label || NO_SUBCATEGORY} amount={formatMoney(r.total)} value={r.total} largest={largest} under={purchaseCount(r.items)} />
            ))}
          </ul>
        </Block>
      ) : null}
      <Block title="Compras da viagem" count={cost ? purchaseCount(cost.purchases) : undefined}>
        {purchases.length === 0 ? (
          <Empty>Nenhuma compra nesta viagem ainda.</Empty>
        ) : (
          <Rows label="Compras da viagem">
            {purchases.map((p) => (
              <Line key={p.transaction_id} p={p} t={t} subcategory={subcategories.get(p.transaction_id)} slot={byHand} />
            ))}
          </Rows>
        )}
        <AddPurchases
          trip={t.trip_id}
          before={daysBefore(t, trips)}
          purchases={addable.map((p) => ({
            id: p.transaction_id,
            on: p.first_on,
            title: p.description,
            line: [datedDay(p.first_on), eachText(p)].filter(Boolean).join(" · "),
            total: formatMoney(p.total),
            of: p.trip_id ? (titles.get(p.trip_id) ?? "Outra viagem") : null,
          }))}
        />
        <p className="text-meta text-muted">
          Compra de “Viagens” feita durante a viagem entra sozinha. As outras, como passagem e hotel, você adiciona aqui. Parcelado conta inteiro.
        </p>
      </Block>
    </>
  );
}

/** What the trip cost, and, while there are instalments to come, how much of it has come due. */
function Figure({ cost }: { cost: Spend }) {
  const rest = toCome(cost);
  const part = (value: number, words: string, side = "") => (
    <p className={`flex min-w-0 flex-col ${side}`}>
      <span className={`font-bold whitespace-nowrap ${lineAmount}`}>{formatMoney(value)}</span>
      <span className="text-meta text-muted">{words}</span>
    </p>
  );
  return (
    <Block>
      <h2 className="text-label text-muted">Custo da viagem</h2>
      <p className="@container">
        <span style={fitted(formatMoney(cost.total), 2.5)} className="font-display leading-[1.1] font-extrabold whitespace-nowrap">
          {formatMoney(cost.total)}
        </span>
      </p>
      {rest > 0 ? <TwoPartBar done={cost.paid} rest={rest} /> : null}
      <div className="flex flex-wrap justify-between gap-x-4 gap-y-1">
        {part(cost.paid, "já venceram")}
        {rest > 0 ? part(rest, "parcelas a vencer", "ml-auto text-right") : null}
      </div>
    </Block>
  );
}

/** One purchase. `slot`: some have an "x" at their end, so all keep its room and the amounts stay in one column. */
function Line({ p, t, subcategory, slot }: { p: Purchase; t: Trip; subcategory?: string; slot: boolean }) {
  const each = eachText(p);
  return (
    <Row
      roomy
      title={<span className="block min-[22.5rem]:truncate">{p.description}</span>}
      trail={
        <>
          <span className={`font-bold whitespace-nowrap ${lineAmount}`}>{formatMoney(p.total)}</span>
          {p.how === "linked" ? <TakeOut trip={t.trip_id} id={p.transaction_id} title={p.description} /> : slot ? <span className="w-8" /> : null}
        </>
      }
    >
      <span className="text-meta text-muted">
        {[purchaseDay(p.first_on, t), subcategory, each].filter(Boolean).join(" · ")}
        {each ? (
          <>
            {" · "}
            <span className="whitespace-nowrap">{paidText(p.installments_paid)}</span>
          </>
        ) : null}
      </span>
      {p.how === "dates" ? (
        <span className="pt-1">
          <Badge look="line">pelas datas</Badge>
        </span>
      ) : null}
    </Row>
  );
}
