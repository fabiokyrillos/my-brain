import type { SupabaseClient } from "@supabase/supabase-js";
import { formatMoney, plans } from "@/lib/finance";
import { type Purchase, type Spend, type Subcategories, chosenRow, datedDay, daysBefore, eachText, idOfRow, ofRow, ofTotal, paidText, purchaseCount, purchaseDay, readBreakdown, readPurchases, readSpend, readSubcategories, toCome } from "@/lib/trip-costs";
import { NO_SUBCATEGORY } from "@/lib/subcategories";
import type { CostFilter } from "@/lib/trip-address";
import { isByCity, ofPart, openWords, partAsked, partOf, partRows, readCitySpend, readParts, readTripCities, WHOLE } from "@/lib/trip-parts";
import type { Trip } from "@/lib/trips";
import { longDay } from "@/lib/time";
import { AmountRow, lineAmount } from "@/components/amount-row";
import { Meter } from "@/components/meter";
import { ratio, twoPieces } from "@/lib/chart";
import { Badge } from "@/components/badge";
import { Block, Empty, Row } from "@/components/block";
import { Columns } from "@/components/columns";
import { Figure } from "@/components/figure";
import { FilterChip } from "@/components/filter-chip";
import { AddPurchases, TakeOut } from "./add-purchases";
import { InOrder } from "./in-order";
import { OneFilter } from "./one-filter";
import { PartOf } from "./parts";
import { WhichCity } from "./which-city";

const LIST = "compras";
const CITIES = "por-cidade";

/** What is asked only of a trip of two different cities or more. */
async function readByCity(db: SupabaseClient, trip: string) {
  const [spend, parts, cities] = await Promise.all([readCitySpend(db, trip), readParts(db, trip), readTripCities(db, trip)]);
  return { ...partRows(spend, cities), parts: new Map(parts.map((p) => [p.transaction_id, p])), cities };
}
type ByCity = Awaited<ReturnType<typeof readByCity>>;

/**
 * "Custos": what the trip cost, in which of its cities, when it has two or more, and what on, its purchases, and the way to
 * give it one that its dates do not say. A row of "Por cidade" or of "Com o quê", pressed, leaves only its purchases in the
 * list, and nothing else changes: one of them at a time. `asked`: the subcategory and the city that the address names, of
 * which the city wins; `page`: this page, of one of them or of all.
 */
export async function Costs({ db, t, trips, asked, page }: { db: SupabaseClient; t: Trip; trips: Trip[]; asked: { subcategory: string; city: string }; page: (only?: CostFilter) => string }) {
  // Read once for both lists.
  const known = plans(db, null, false);
  const mine = readPurchases(db, t.trip_id, false, known);
  const [spent, purchases, addable, breakdown, subcategories, byCity] = await Promise.all([
    readSpend(db),
    mine,
    readPurchases(db, t.trip_id, true, known),
    readBreakdown(db, t.trip_id),
    mine.then((all) => readSubcategories(db, all)),
    isByCity(t) ? readByCity(db, t.trip_id) : null,
  ]);
  const titles = new Map(trips.map((x) => [x.trip_id, x.title]));
  const cost = spent.get(t.trip_id);
  const city = byCity ? partAsked(asked.city, byCity.rows) : null;
  const row = city ? null : chosenRow(asked.subcategory, breakdown, subcategories);
  const nameOf = (r: { label: string }) => r.label || NO_SUBCATEGORY;
  const count = cost ? ofTotal(cost.purchases, city ? { items: city.purchases } : row) : undefined;
  /** The name of what the list is filtered by. */
  const only = city ? city.name : row ? nameOf(row) : null;
  const shown = city ? ofPart(purchases, city.id, byCity!.parts) : ofRow(purchases, row, subcategories);
  const parts = (
    <>
      {cost ? <Cost cost={cost} /> : null}
      {cost && byCity ? <Cities trip={t} whole={cost.total} of={byCity} chosen={city?.id ?? null} purchases={purchases} subcategories={subcategories} page={page} /> : null}
      {breakdown.length > 0 ? (
        <Block title="Com o quê">
          <ul>
            {breakdown.map((r) => (
              <AmountRow
                stay
                key={r.label}
                name={nameOf(r)}
                href={breakdown.length > 1 ? page(r === row ? undefined : { subcategory: idOfRow(r, subcategories)! }) : undefined}
                chosen={r === row}
                amount={formatMoney(r.total)}
                value={r.total}
                whole={cost?.total ?? 0}
                under={purchaseCount(r.items)}
              />
            ))}
          </ul>
          {breakdown.length > 1 && !row ? <p className="text-meta text-muted">Toque em uma linha para ver só as compras dela.</p> : null}
        </Block>
      ) : null}
    </>
  );
  const list = (
    <Block id={LIST} title="Compras da viagem" count={count}>
      {only ? (
        <p className="flex">
          <FilterChip label={only} name={`Tirar o filtro ${only}`} href={page()} />
        </p>
      ) : null}
      {purchases.length === 0 ? (
        <Empty title="Nenhuma compra nesta viagem ainda.">As compras de “Viagens” feitas nos dias da viagem entram sozinhas. As outras, você adiciona.</Empty>
      ) : (
        <InOrder
          kept={`compras ${t.trip_id}`}
          label="Compras da viagem"
          lines={shown.map((p) => ({
            id: p.transaction_id,
            on: p.first_on,
            name: p.description,
            value: p.total,
            line: <Line p={p} t={t} subcategory={row ? undefined : subcategories.get(p.transaction_id)?.name} part={byCity ? partFor(p, t, byCity) : null} />,
          }))}
        />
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
        Compra de “Viagens” feita durante a viagem entra sozinha. O “x” tira qualquer uma: a que entrou pelas datas passa a ser de nenhuma viagem, e dá para adicionar de volta.
      </p>
    </Block>
  );
  return (
    <OneFilter list={LIST} chosen={city ? `cidade ${city.id}` : (row?.label ?? null)} words={only ? `${only}, ${count}` : ""}>
      {byCity && cost ? (
        <Columns left={parts} right={list} />
      ) : (
        <>
          {parts}
          {list}
        </>
      )}
    </OneFilter>
  );
}

/** The button of a purchase that says of which city it is. */
function partFor(p: Purchase, t: Trip, { parts, cities }: ByCity) {
  const part = parts.get(p.transaction_id);
  // Given to the trip between one read and the other: the page that comes next has it.
  return part ? <PartOf trip={t.trip_id} id={p.transaction_id} title={p.description} line={`${purchaseDay(p.first_on, t)} · ${formatMoney(p.total)}`} cities={cities} {...partOf(part, cities)} /> : null;
}

/** "Por cidade": each city that has a purchase, then what is of the whole trip, and the offer to say of which city the others are. */
function Cities({ trip: t, whole, of, chosen, purchases, subcategories, page }: { trip: Trip; whole: number; of: ByCity; chosen: string | null; purchases: Purchase[]; subcategories: Subcategories; page: (only?: CostFilter) => string }) {
  const open = purchases.flatMap((p) => {
    const part = of.parts.get(p.transaction_id);
    if (part?.part !== "open") return [];
    return [{ id: p.transaction_id, on: p.first_on, day: longDay(p.first_on, t.starts_on?.slice(0, 4)), short: purchaseDay(p.first_on, t), title: p.description, line: [subcategories.get(p.transaction_id)?.name, eachText(p)].filter(Boolean).join(" · "), total: p.total, cities: part.cities }];
  });
  return (
    <Block id={CITIES} title="Por cidade">
      {of.rows.length > 0 ? (
        <ul>
          {of.rows.map((r) => {
            const row = { name: r.name, href: page(r.id === chosen ? undefined : { city: r.id }), chosen: r.id === chosen, amount: formatMoney(r.total), under: r.under, stay: true };
            return r.id === WHOLE ? <AmountRow key={r.id} {...row} bar={<Meter pieces={[{ size: ratio(r.total, whole), look: "other" }]} />} /> : <AmountRow key={r.id} {...row} value={r.total} whole={whole} />;
          })}
        </ul>
      ) : null}
      <WhichCity trip={t.trip_id} cities={of.cities} open={open} amount={of.open ? formatMoney(of.open.total) : ""} words={open.length > 0 ? openWords(open, of.cities.length) : ""} block={CITIES} />
    </Block>
  );
}

/** What the trip cost, and, while there are instalments to come, how much of it has come due. */
function Cost({ cost }: { cost: Spend }) {
  const rest = toCome(cost);
  const part = (value: number, words: string, side = "") => (
    <p className={`flex min-w-0 flex-col ${side}`}>
      <span className={`font-semibold whitespace-nowrap ${lineAmount}`}>{formatMoney(value)}</span>
      <span className="text-meta text-muted">{words}</span>
    </p>
  );
  return (
    <Block on="card">
      <Figure as="heading" label="Custo da viagem" value={formatMoney(cost.total)} />
      {rest > 0 ? <Meter pieces={twoPieces(cost.paid, rest)} /> : null}
      <div className="flex flex-wrap justify-between gap-x-4 gap-y-1">
        {part(cost.paid, "já venceram")}
        {rest > 0 ? part(rest, "parcelas a vencer", "ml-auto text-right") : null}
      </div>
    </Block>
  );
}

/** One purchase. `subcategory`: said by its line, unless the chip says it for all; `part`: of which city it is, in a trip of more than one. */
function Line({ p, t, subcategory, part }: { p: Purchase; t: Trip; subcategory?: string; part: React.ReactNode }) {
  const each = eachText(p);
  return (
    <Row
      roomy
      title={p.description}
      trail={
        <>
          <span className={`font-semibold whitespace-nowrap ${lineAmount}`}>{formatMoney(p.total)}</span>
          <TakeOut trip={t.trip_id} id={p.transaction_id} title={p.description} />
        </>
      }
    >
      <span className="text-meta text-muted">
        {part ? (
          <>
            {purchaseDay(p.first_on, t)} · {part}
            {[subcategory, each].filter(Boolean).map((words) => ` · ${words}`)}
          </>
        ) : (
          [purchaseDay(p.first_on, t), subcategory, each].filter(Boolean).join(" · ")
        )}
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
