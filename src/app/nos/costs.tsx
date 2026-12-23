import type { SupabaseClient } from "@supabase/supabase-js";
import { formatMoney } from "@/lib/finance";
import { type Purchase, type Spend, datedDay, daysBefore, eachText, paidText, purchaseCount, purchaseDay, readPurchases, readSpend, toCome } from "@/lib/trip-costs";
import type { Trip } from "@/lib/trips";
import { Badge } from "@/components/badge";
import { TwoPartBar } from "@/components/bar";
import { Block, Empty, Row, Rows } from "@/components/block";
import { AddPurchases, TakeOut } from "./add-purchases";

/** "Custos": what the trip cost, its purchases, and the way to give it one that its dates do not say. */
export async function Costs({ db, t, trips }: { db: SupabaseClient; t: Trip; trips: Trip[] }) {
  const [spent, purchases, addable] = await Promise.all([readSpend(db), readPurchases(db, t.trip_id), readPurchases(db, t.trip_id, true)]);
  const titles = new Map(trips.map((x) => [x.trip_id, x.title]));
  const cost = spent.get(t.trip_id);
  const byHand = purchases.some((p) => p.how === "linked");
  return (
    <>
      {cost ? <Figure cost={cost} /> : null}
      <Block title="Compras da viagem" count={cost ? purchaseCount(cost.purchases) : undefined}>
        {purchases.length === 0 ? (
          <Empty>Nenhuma compra nesta viagem ainda.</Empty>
        ) : (
          <Rows label="Compras da viagem">
            {purchases.map((p) => (
              <Line key={p.transaction_id} p={p} t={t} slot={byHand} />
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
      <span className="font-bold">{formatMoney(value)}</span>
      <span className="text-meta text-muted">{words}</span>
    </p>
  );
  return (
    <Block>
      <h2 className="text-label text-muted">Custo da viagem</h2>
      <p className="font-display text-[min(2.5rem,11vw)] leading-[1.1] font-extrabold">{formatMoney(cost.total)}</p>
      {rest > 0 ? <TwoPartBar done={cost.paid} rest={rest} /> : null}
      <div className="flex flex-wrap justify-between gap-x-4 gap-y-1">
        {part(cost.paid, "já venceram")}
        {rest > 0 ? part(rest, "parcelas a vencer", "ml-auto text-right") : null}
      </div>
    </Block>
  );
}

/** One purchase. `slot`: some have an "x" at their end, so all keep its room and the amounts stay in one column. */
function Line({ p, t, slot }: { p: Purchase; t: Trip; slot: boolean }) {
  const each = eachText(p);
  return (
    <Row
      roomy
      title={<span className="block min-[22.5rem]:truncate">{p.description}</span>}
      trail={
        <>
          <span className="font-bold">{formatMoney(p.total)}</span>
          {p.how === "linked" ? <TakeOut trip={t.trip_id} id={p.transaction_id} title={p.description} /> : slot ? <span className="w-8" /> : null}
        </>
      }
    >
      <span className="text-meta text-muted">
        {[purchaseDay(p.first_on, t), each].filter(Boolean).join(" · ")}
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
