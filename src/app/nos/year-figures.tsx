import { plans, readCategories } from "@/lib/finance";
import { houseToday } from "@/lib/house";
import type { Session } from "@/lib/session";
import { readSpend } from "@/lib/trip-costs";
import { readTrips } from "@/lib/trips";
import { type Known, type ReviewRow, WHOLE, beforeWords, beganWords, blocksOf, nothingWords, readYearReview, tripsOf, untilWords, wayOf, wordsOf } from "@/lib/year-review";
import { AmountRow, amountSize } from "@/components/amount-row";
import { Block, Empty, Row, Rows } from "@/components/block";
import { Columns } from "@/components/columns";
import { Icon } from "@/components/icons";
import { Totals } from "../financas/figures";
import { YearChoice, offeredYears } from "./year";

/** "Em números": the year in money and trips. Every figure is a row of `year_review`, and each row leads to what it is made of. */
export async function YearInFigures({ session, year }: { session: Session; year: number }) {
  const db = session.supabase;
  const [years, rows] = await Promise.all([offeredYears(db), readYearReview(db, year)]);
  const blocks = blocksOf(rows);
  if (!blocks)
    return (
      <>
        <YearChoice years={years} year={year} part="numeros" />
        <h2 className="sr-only">{year} em números</h2>
        <Empty>{nothingWords(year)}</Empty>
      </>
    );

  const { figures, before, months, categories, places, purchases, payers, trips, began } = blocks;
  const [known, bought, went, spend] = await Promise.all([
    categories.length > 0 ? readCategories(db) : [],
    purchases.some((r) => r.items > 1) ? plans(db, null, false) : [],
    trips.length > 0 ? readTrips(db) : [],
    trips.length > 0 ? readSpend(db) : new Map(),
  ]);
  const ways: Known = { year, categories: known, plans: bought, trips: tripsOf(trips, went, spend) };
  const until = untilWords(year, houseToday());
  return (
    <>
      <YearChoice years={years} year={year} part="numeros" />
      <h2 className="sr-only">{year} em números</h2>
      <Columns
        left={
          <>
            <div className="flex flex-col gap-2">
              <Totals
                label="Totais do ano"
                figures={figures.map((r) => {
                  const { name, made, amount } = wordsOf(r);
                  return { label: name, value: amount, tone: r.part === "received" ? "text-positive" : "", beside: made };
                })}
              />
              {before ? <p className="text-meta text-muted">{beforeWords(before, year)}</p> : null}
            </div>
            <Lines title="Os meses" rows={months} ways={ways} />
            {categories.length > 0 ? (
              <Block title="Para onde foi">
                <ul aria-label="Para onde foi">
                  {categories.map((r) => {
                    const { name, made, amount } = wordsOf(r);
                    return <AmountRow away key={r.place} name={name} href={wayOf(r, ways)} amount={amount} value={r.amount} largest={categories[0].amount} under={made} />;
                  })}
                </ul>
              </Block>
            ) : null}
            <Lines title="Onde vocês mais compraram" rows={places} ways={ways} />
          </>
        }
        right={
          purchases.length + payers.length > 0 || began ? (
            <>
              <Lines title="As maiores compras" rows={purchases} ways={ways} under={WHOLE} />
              <Lines title="De quem veio" rows={payers} ways={ways} tone="text-positive" />
              {began ? <Lines title="As viagens" count={beganWords(began, trips)} rows={trips} ways={ways} /> : null}
            </>
          ) : null
        }
      />
      {until ? <p className="text-meta text-muted">{until}</p> : null}
    </>
  );
}

/** A block of rows, each with its amount and the arrow of what opens another page. `under`: a word about them all. It is not there without a row, but for one with a `count`. */
function Lines({ title, count, rows, ways, tone = "", under }: { title: string; count?: string; rows: ReviewRow[]; ways: Known; tone?: string; under?: string }) {
  if (rows.length === 0 && !count) return null;
  return (
    <Block title={title} count={count ? <span className="text-[min(0.875rem,5.6vw)]">{count}</span> : undefined}>
      {rows.length > 0 ? (
        <Rows label={title}>
          {rows.map((r) => {
            const { name, made, amount } = wordsOf(r);
            return (
              <Row
                key={`${r.part} ${r.place}`}
                title={name}
                meta={made}
                href={wayOf(r, ways)}
                trail={
                  <span className={`flex items-center gap-1 font-bold whitespace-nowrap ${amountSize(amount)}`}>
                    <span className={tone}>{amount}</span>
                    <Icon name="right" size={18} className="text-muted" />
                  </span>
                }
              />
            );
          })}
        </Rows>
      ) : null}
      {under ? <p className="text-meta text-muted">{under}</p> : null}
    </Block>
  );
}
