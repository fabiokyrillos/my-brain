import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { amountSize } from "@/components/amount-row";
import { Block, Empty, Late, Row, Rows } from "@/components/block";
import { ColumnChart } from "@/components/column-chart";
import { Columns, Mixed, Thirds } from "@/components/columns";
import { Select } from "@/components/fields";
import { Figure, fitted } from "@/components/figure";
import { Fold } from "@/components/fold";
import { Icon } from "@/components/icons";
import { LinkPending } from "@/components/link-pending";
import { KeptParams, LiveForm, LiveSearch, Results } from "@/components/live-form";
import { Part, early } from "@/components/part";
import { PartShapes, RowsShape } from "@/components/shapes";
import { SegmentPanels } from "@/components/tabs";
import { Unread } from "@/components/unread";
import { type Category, type MonthTotals, changeWords, everyMonth, forecast, formatMoney, isPartial, lastInvoice, monthName, monthRange, monthsSpan, plans, readCategories, readCompleteUntil, signedMoney, spanWords, yearRange } from "@/lib/finance";
import { TABS, address, listHref } from "@/lib/money-views";
import { requireSession } from "@/lib/session";
import { todayLocal } from "@/lib/time";
import { readSpend } from "@/lib/trip-costs";
import { readTrips } from "@/lib/trips";
import {
  type Kind,
  type YearAnalysis,
  type YearCategory,
  KINDS,
  SEGMENTS,
  againstWords,
  comparedSentence,
  comparedTotals,
  comparison,
  hasAny,
  heroOf,
  monthsOfKind,
  onlyWords,
  readYear,
  readYearAnalysis,
  startOf,
  unjudged,
  yearBefore,
} from "@/lib/year-analysis";
import { type Known, type ReviewRow, WHOLE, beforeWords, beganWords, blocksOf, countsWords, nothingWords, readYearReview, tripsOf, untilWords, wayOf, wordsOf } from "@/lib/year-review";
import { CompleteMark } from "../complete-until";
import { MoneyPage } from "../money-page";
import { YearPanel } from "./hero";
import { CategoryRow, OtherCategories } from "./others";

export const metadata: Metadata = { title: "Análise · My Brain" };

type Search = Promise<Record<string, string | string[] | undefined>>;
type Review = NonNullable<ReturnType<typeof blocksOf>>;

const SAFE = "Seus lançamentos estão guardados.";
/** What the address says of other things than the two years: the period of the tab that it was opened from, which the way back has a use for, and the segments that were chosen. */
const KEPT = ["mes", "inicio", "fim", ...Object.keys(SEGMENTS)];

const value = <T,>(read: PromiseSettledResult<T>) => (read.status === "fulfilled" ? read.value : null);

/** "Análise": a year in money, in one place. Every figure is one that `year_analysis` or `year_review` gave, each read once; what they say is put in words by `src/lib/year-analysis.ts` and `src/lib/year-review.ts`. */
export default async function AnalysisPage({ searchParams }: { searchParams: Search }) {
  const { supabase: db, timezone: tz } = await requireSession();
  const sp = await searchParams;
  const today = todayLocal(tz);
  const year = readYear(sp.ano) ?? Number(today.slice(0, 4));
  const other = readYear(sp.com) ?? yearBefore(year);
  // A year says nothing beside itself: the address, and the fields that follow it, go to the year before.
  if (other === year) {
    const kept = Object.fromEntries(KEPT.flatMap((k) => (typeof sp[k] === "string" && sp[k] ? [[k, sp[k]]] : [])));
    redirect(address(TABS.analise, { ano: String(year), com: String(yearBefore(year)), ...kept }));
  }

  const analysisRead = early(readYearAnalysis(db, year, other));
  const reviewRead = early(readYearReview(db, year).then(blocksOf));
  const everyRead = early(everyMonth(db));
  const categoriesRead = early(readCategories(db));
  // What only the addresses of two blocks need, when they have such rows.
  const planned = early(reviewRead.then((of) => (of?.purchases.some((r) => r.items > 1) ? plans(db, null, false) : [])));
  const went = early(reviewRead.then(async (of) => (of && of.trips.length > 0 ? tripsOf(of.trips, ...(await Promise.all([readTrips(db), readSpend(db)]))) : new Map<number, string>())));
  // Nothing on the page moves when a part that may be nothing comes: it waits for the two reads that say which there are.
  const [analysis, review, every, complete, invoice] = await Promise.allSettled([analysisRead, reviewRead, everyRead, readCompleteUntil(db), lastInvoice(db)]);

  const until = value(complete);
  const read = value(analysis);
  // Without the day until when the records are complete nothing is compared: the notice says so.
  const a = read && (until === null ? unjudged(read) : read);
  const of = value(review);
  const judged = a && until !== null ? comparison(a, until) : null;
  const known = (more: Partial<Known> = {}): Known => ({ year, categories: [], plans: [], trips: new Map(), ...more });

  const has = (value(every) ?? []).map((m) => Number(m.month.slice(0, 4)));
  const years = [...new Set([...has, year, other])].sort();
  const mark = until === null ? null : <CompleteMark until={until} today={today} invoice={value(invoice)} />;

  return (
    <LiveSearch>
      <MoneyPage period={<Years years={years} year={year} other={other} bar />}>
        <Years years={years} year={year} other={other} />
        <Results className="flex flex-col gap-section">
          {until === null ? <Unread>Não consegui ler até que mês os registros estão completos, então não comparo os anos nem faço previsão.</Unread> : null}
          <Mixed>
            <Columns
              wide="right"
              among
              left={
                <>
                  <div className="narrow:order-1">
                    <Part what="Não consegui comparar os anos agora." safe={SAFE} read={analysisRead}>
                      {() => (a ? <Hero a={a} judged={judged} mark={mark} /> : null)}
                    </Part>
                  </div>
                  {until === null ? null : (
                    <div className="narrow:order-8">
                      <Part what="Não consegui fazer a previsão agora." safe={SAFE} read={everyRead}>
                        {(all) => <Forecast every={all} today={today} complete={until} />}
                      </Part>
                    </div>
                  )}
                </>
              }
              right={
                a ? (
                  <div className="narrow:order-2">
                    <Block on="card" title="Mês a mês">
                      {a.months.some((m) => m.items > 0 || m.other_items > 0) ? <Months a={a} until={until} review={of} /> : <Empty>Nenhum lançamento nestes meses.</Empty>}
                    </Block>
                  </div>
                ) : (
                  <></>
                )
              }
            />
            {review.status === "fulfilled" && !of ? null : (
              <Thirds>
                <>
                  <div className="narrow:order-3">
                    <Block title="Para onde foi">
                      <SegmentPanels
                        label="Para onde foi"
                        name="foi"
                        panels={[
                          {
                            label: "No ano",
                            value: "",
                            content: (
                              <Part what="Não consegui somar o ano agora." safe={SAFE} waiting={<Waiting />} read={Promise.all([reviewRead, categoriesRead])}>
                                {([blocks, categories]) => (blocks ? <InYear blocks={blocks} year={year} categories={categories} /> : null)}
                              </Part>
                            ),
                          },
                          {
                            label: `Contra ${other}`,
                            value: SEGMENTS.foi,
                            content: (
                              <Part what="Não consegui comparar as categorias agora." safe={SAFE} waiting={<Waiting />} read={Promise.all([analysisRead, categoriesRead])}>
                                {([, categories]) => (a ? <Against a={a} missing={judged?.missing ?? NOT_COMPARED} categories={categories} /> : null)}
                              </Part>
                            ),
                          },
                        ]}
                      />
                    </Block>
                  </div>
                  {of && of.months.length > 0 ? (
                    <div className="narrow:order-7">
                      <Lines title="Os extremos" rows={of.months} ways={known()} />
                    </div>
                  ) : null}
                </>
                {of === null || of.places.length + of.purchases.length > 0 ? (
                  <div className="narrow:order-4">
                    <Block title="O que vocês compraram">
                      <Part what="Não consegui ler o que vocês compraram agora." safe={SAFE} waiting={<Waiting />} read={Promise.all([reviewRead, planned])}>
                        {([blocks, bought]) => (blocks ? <Bought blocks={blocks} ways={known({ plans: bought })} /> : null)}
                      </Part>
                    </Block>
                  </div>
                ) : null}
                <>
                  {of && of.payers.length > 0 ? (
                    <div className="narrow:order-5">
                      <Lines title="De quem veio" rows={of.payers} ways={known()} tone="text-positive" />
                    </div>
                  ) : null}
                  {of?.began ? (
                    <div className="narrow:order-6">
                      <Part what="Não consegui ler as viagens agora." safe="Elas estão guardadas." waiting={<PartShapes><RowsShape rows={3} amount /></PartShapes>} read={went}>
                        {(trips) => <Lines title="As viagens" count={of.began ? beganWords(of.began, of.trips) : undefined} rows={of.trips} ways={known({ trips })} />}
                      </Part>
                    </div>
                  ) : null}
                </>
              </Thirds>
            )}
          </Mixed>
        </Results>
      </MoneyPage>
    </LiveSearch>
  );
}

const NOT_COMPARED = "Sem saber até que mês os registros estão completos, não comparo as categorias.";
const Waiting = () => (
  <PartShapes>
    <RowsShape head={false} rows={5} amount />
  </PartShapes>
);

/** The two years, in one row: on a phone the first of the page, and in the bar of a computer. */
function Years({ years, year, other, bar = false }: { years: number[]; year: number; other: number; bar?: boolean }) {
  const options = (list: number[]) => Object.fromEntries(list.map((y) => [y, String(y)]));
  const look = "w-auto! shrink-0 rounded-full! font-semibold";
  return (
    <LiveForm path={TABS.analise} submit="Comparar" className={bar ? "flex shrink-0 items-center gap-2" : "flex flex-wrap items-center gap-x-3 gap-y-2 desk:hidden"}>
      <KeptParams names={KEPT} />
      <Select live label="Ano" name="ano" options={options(years)} value={String(year)} className={look} />
      <span className="text-meta text-muted">comparado com</span>
      <Select live label="Comparar com" name="com" options={options(years.filter((y) => y !== year))} value={String(other)} className={look} />
    </LiveForm>
  );
}

type Judged = ReturnType<typeof comparison> | null;

/** What was left of the year until today, with what came in and what went out, each the way to its list; and, in one sentence, how it is beside the other year. */
function Hero({ a, judged, mark }: { a: YearAnalysis; judged: Judged; mark: React.ReactNode }) {
  const missing = judged?.missing ?? null;
  if (!hasAny(a))
    return (
      <div className="flex flex-col items-start gap-1">
        <Empty title={nothingWords(a.year)}>O resumo do ano aparece aqui, com o que for lançado em Finanças.</Empty>
        {missing ? <p className="text-meta text-muted">{missing}</p> : null}
        {judged?.mark ? mark : null}
      </div>
    );
  const hero = heroOf(a);
  const compared = comparedSentence(a);
  const [received, spent] = [a.so_far.received, a.so_far.spent].map(formatMoney);
  const like = received.length > spent.length ? received : spent;
  return (
    <YearPanel
      under={missing && judged?.mark ? mark : null}
      why={
        judged && judged.why.length > 0 ? (
          <>
            {judged.mark ? mark : null}
            {judged.why.map((line) => (
              <p key={line}>{line}</p>
            ))}
          </>
        ) : null
      }
    >
      <Figure as="heading" asOne size="xl" label={hero.label} value={hero.value} mark={hero.missing ? <Icon name="danger" size={28} stroke={2.4} /> : null} />
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,7rem),1fr))] gap-x-4">
        {([["Recebido", received, "income"], ["Gasto", spent, "expense"]] as const).map(([name, amount, kind]) => (
          <Link key={name} href={listHref(yearRange(a.year), { kind })} className="press @container relative flex min-h-control min-w-0 flex-col justify-center gap-0.5 rounded-field">
            <span className="flex items-center gap-1 text-overline text-muted uppercase">
              {name}
              <Icon name="right" size={14} />
              <LinkPending />
            </span>
            <span style={fitted(like, "var(--figure-m)")} className="font-display leading-[1.125] font-bold whitespace-nowrap">
              {amount}
            </span>
          </Link>
        ))}
      </div>
      {compared || missing ? (
        <p className="border-t border-on-night/20 pt-3 fit-label/7 leading-snug wrap-anywhere">
          {compared ? (
            <>
              <strong>{compared.amount}</strong>
              {compared.rest}
            </>
          ) : (
            missing
          )}
        </p>
      ) : null}
    </YearPanel>
  );
}

/** The twelve months of the year, its columns, against the same months of the other, a line, and what is usual for one. */
function Months({ a, until, review }: { a: YearAnalysis; until: string | null; review: Review | null }) {
  const { year, other, compared } = a;
  /** What the table does not say of the year, and of the months compared. */
  const foot = (kind: Kind) => {
    const words = compared && kind !== "left" ? changeWords(compared[`other_${kind}`], compared[kind]) : null;
    const lines = [
      words && compared ? `${KINDS[kind]}, ${monthsSpan(compared.months)}: ${words}.` : null,
      review?.before ? beforeWords(review.before, year) : null,
      review ? countsWords(review.figures, year) : null,
      review ? untilWords(year, a.today) : null,
    ].filter((line) => line !== null);
    return lines.length > 0 ? (
      <div className="flex flex-col gap-1 pt-2 text-meta text-muted">
        {lines.map((line) => (
          <p key={line}>{line}</p>
        ))}
      </div>
    ) : null;
  };
  return (
    <ColumnChart
      key={`${year} ${other}`}
      start={startOf(a)}
      months={a.months.map(({ month: day, state }) => {
        const month = day.slice(0, 7);
        return {
          month,
          name: monthName(month),
          going: state === "current",
          partial: state === "past" && until !== null && isPartial(monthRange(month).to, until),
          open: { month, href: `${TABS.resumo}?mes=${month}` },
        };
      })}
      views={(Object.keys(KINDS) as Kind[]).map((kind) => ({
        label: KINDS[kind],
        signed: kind === "left",
        line: true,
        usual: a.usual?.[kind] ?? null,
        series: [String(other), String(year)],
        columns: monthsOfKind(a, kind, until),
        totals: comparedTotals(a, kind),
        foot: foot(kind),
      }))}
    />
  );
}

/** The five categories in which most was spent, parts of all that was, and the way to the others. */
function InYear({ blocks, year, categories }: { blocks: Review; year: number; categories: Category[] }) {
  const spent = blocks.figures.find((r) => r.part === "spent")?.amount ?? 0;
  if (blocks.categories.length === 0) return <Empty>Nenhuma despesa em {String(year)}.</Empty>;
  const names = blocks.categories.map((r) => r.label ?? "");
  return (
    <>
      <ul aria-label={`Para onde foi em ${year}`}>
        {blocks.categories.map((r) => (
          <CategoryRow key={r.place} name={wordsOf(r).name} total={r.amount} items={r.items} spent={spent} year={year} category={categories.find((c) => c.kind === "expense" && c.name === r.label)} />
        ))}
      </ul>
      {names.length >= 5 ? <OtherCategories key={year} year={year} spent={spent} seen={names} categories={categories} /> : null}
    </>
  );
}

/** An amount at the end of a row, beside an arrow, and those of the line under its name: with large text they stop growing where they would pass the edge. */
const trailing = "fit-body/5.2 font-semibold whitespace-nowrap";
const under = (text: string) => <span className="fit-meta/5.5">{text}</span>;

/** What changed in each category from the other year, by the compared months alone. Each row opens its category in "Lançamentos", month by month in this year. */
function Against({ a, missing, categories }: { a: YearAnalysis; missing: string; categories: Category[] }) {
  const { compared, categories: all, year } = a;
  if (!compared) return <Empty>{missing}</Empty>;
  if (all.length === 0) return <Empty>Nenhuma despesa nestes meses, nos dois anos.</Empty>;
  const few = all.length > 6 ? 5 : all.length;
  const row = (c: YearCategory) => {
    const words = againstWords(c, year);
    return (
      <Row
        key={c.category_id}
        title={c.category}
        href={listHref(yearRange(year), { kind: "expense", category: categories.find((of) => of.id === c.category_id) }, "meses")}
        meta={under(words.under)}
        trail={
          <span className="flex flex-col items-end text-right">
            <span className="font-semibold">{words.amount}</span>
            {words.part ? (
              <span className={`flex items-center gap-1 text-meta ${words.more ? "text-warning" : "text-positive"}`}>
                <Icon name="up" size={14} stroke={2.4} className={words.more ? "" : "rotate-180"} />
                <span className="sr-only">{words.more ? "subiu " : "caiu "}</span>
                {words.part}
              </span>
            ) : null}
          </span>
        }
      />
    );
  };
  return (
    <>
      <Rows label={`Para onde foi, contra ${a.other}`}>{all.slice(0, few).map(row)}</Rows>
      <p className="text-meta text-muted">{onlyWords(compared)}</p>
      {all.length > few ? (
        <Fold list rest label={`Ver as ${all.length} categorias`}>
          <Rows>{all.slice(few).map(row)}</Rows>
        </Fold>
      ) : null}
    </>
  );
}

/** Where they bought most often, and what cost most at once. */
function Bought({ blocks, ways }: { blocks: Review; ways: Known }) {
  return (
    <SegmentPanels
      label="O que vocês compraram"
      name="compras"
      panels={[
        { label: "Mais vezes", value: "", content: <LineRows label="Onde vocês mais compraram" rows={blocks.places} ways={ways} /> },
        {
          label: "Maiores compras",
          value: SEGMENTS.compras,
          content: (
            <>
              <LineRows label="As maiores compras" rows={blocks.purchases} ways={ways} />
              <p className="text-meta text-muted">{WHOLE}</p>
            </>
          ),
        },
      ]}
    />
  );
}

/** A block of rows of the review of the year. It is not there without a row, but for one with a `count`. */
function Lines({ title, count, ...rows }: { title: string; count?: string; rows: ReviewRow[]; ways: Known; tone?: string }) {
  return (
    <Block title={title} count={count ? <span className="fit-label/5.6">{count}</span> : undefined}>
      {rows.rows.length > 0 ? <LineRows label={title} {...rows} /> : null}
    </Block>
  );
}

/** Rows of the review of the year, each with its amount and the arrow of what opens another page. */
const LineRows = ({ label, rows, ways, tone = "" }: { label: string; rows: ReviewRow[]; ways: Known; tone?: string }) => (
  <Rows label={label}>
    {rows.map((r) => {
      const { name, made, amount } = wordsOf(r);
      return <Row key={`${r.part} ${r.place}`} title={name} meta={made} href={wayOf(r, ways)} trail={<span className={`font-semibold whitespace-nowrap ${tone} ${amountSize(amount)}`}>{amount}</span>} />;
    })}
  </Rows>
);

/** An estimate from the past, and written as one: never what will happen, nor when. */
function Forecast({ every, today, complete }: { every: MonthTotals[]; today: string; complete: string }) {
  const f = forecast(every, today, complete);
  const amount = (n: number) => <span className={`${trailing} text-forecast`}>{formatMoney(n)}</span>;
  const signed = (n: number) =>
    n < 0 ? (
      <span className={trailing}>
        <Late>{formatMoney(n)}</Late>
      </span>
    ) : (
      <span className={`${trailing} text-forecast`}>{signedMoney(n)}</span>
    );
  return (
    <Block title="Se seguir no costume" on={f ? "forecast" : "ground"}>
      {f ? (
        <>
          <Rows>
            <Row title="Recebido por mês" trail={amount(f.received)} />
            <Row title="Gasto por mês" meta={under(`Entre ${formatMoney(f.lowest)} e ${formatMoney(f.highest)}`.replaceAll("R$ ", "R$\u00a0"))} trail={amount(f.spent)} />
            <Row title="Sobra por mês" trail={signed(f.left)} />
            <Row title="Em 12 meses" meta={f.year < 0 ? "Falta, nesse ritmo" : "Sobra, nesse ritmo"} trail={signed(f.year)} />
          </Rows>
          <p className="text-meta text-muted">Pela mediana de {spanWords(f.months)}: um mês fora da curva pesa menos.</p>
        </>
      ) : (
        <Empty>Ainda não há meses completos suficientes para uma estimativa. São precisos três.</Empty>
      )}
    </Block>
  );
}
