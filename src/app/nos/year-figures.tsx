import { houseToday } from "@/lib/house";
import type { Session } from "@/lib/session";
import { type ReviewRow, beforeWords, blocksOf, nothingWords, readYearReview, untilWords, wayOf, wordsOf } from "@/lib/year-review";
import { lineAmount } from "@/components/amount-row";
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
  const until = untilWords(year, houseToday());
  return (
    <>
      <YearChoice years={years} year={year} part="numeros" />
      <h2 className="sr-only">{year} em números</h2>
      {blocks ? (
        <>
          <Columns
            left={
              <div className="flex flex-col gap-2">
                <Totals
                  label="Totais do ano"
                  figures={blocks.figures.map((r) => {
                    const { name, made, amount } = wordsOf(r);
                    return { label: name, value: amount, tone: r.part === "received" ? "text-positive" : "", beside: made };
                  })}
                />
                {blocks.before ? <p className="text-meta text-muted">{beforeWords(blocks.before, year)}</p> : null}
              </div>
            }
            right={blocks.months.length > 0 ? <Lines title="Os meses" rows={blocks.months} /> : null}
          />
          {until ? <p className="text-meta text-muted">{until}</p> : null}
        </>
      ) : (
        <Empty>{nothingWords(year)}</Empty>
      )}
    </>
  );
}

/** A block of rows, each with its amount and the arrow of what opens another page. */
function Lines({ title, rows }: { title: string; rows: ReviewRow[] }) {
  return (
    <Block title={title}>
      <Rows label={title}>
        {rows.map((r) => {
          const { name, made, amount } = wordsOf(r);
          return (
            <Row
              key={`${r.part} ${r.place}`}
              title={name}
              meta={made}
              href={wayOf(r)}
              trail={
                <span className={`flex items-center gap-1 font-bold whitespace-nowrap ${lineAmount}`}>
                  {amount}
                  <Icon name="right" size={18} className="text-muted" />
                </span>
              }
            />
          );
        })}
      </Rows>
    </Block>
  );
}
