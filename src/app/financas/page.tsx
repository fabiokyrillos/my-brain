import type { Metadata } from "next";
import { cookies } from "next/headers";
import { Block, Empty, Row } from "@/components/block";
import { Columns } from "@/components/columns";
import { PeriodPicker } from "@/components/period-picker";
import { Uncompared } from "@/components/uncompared";
import { Unread } from "@/components/unread";
import { Part, early } from "@/components/part";
import { BarsShape, MapShape, PartShapes } from "@/components/shapes";
import { launched } from "@/lib/bulk";
import {
  type Filters,
  comparedLabel,
  comparedWith,
  comparisons,
  difference,
  everyMonth,
  isPartial,
  lastInvoice,
  monthOf,
  monthRange,
  namedMonth,
  payers,
  periodState,
  readCategories,
  readCompleteUntil,
  readMonthToDate,
  readPeriod,
  sameDays,
  shiftMonth,
  total,
  totals,
  uncomparedWords,
  uncut,
  untilTodayWords,
} from "@/lib/finance";
import { monthOut, readAccount, readSeries, readVerdict } from "@/lib/account";
import { attentionRows, readAttention } from "@/lib/attention";
import { COMMITMENTS, TABS, address } from "@/lib/money-views";
import { categoryUsual, limitsOverview } from "@/lib/limits";
import { isMember, requireSession } from "@/lib/session";
import { addDays, todayLocal } from "@/lib/time";
import { LIST_COOKIE } from "@/lib/where-map";
import { AccountHero } from "./account";
import { AttentionLine } from "./attention";
import { CompleteMark } from "./complete-until";
import { eachKind } from "./filters";
import { MoneyPage } from "./money-page";
import { MonthsBars } from "./months-bars";
import { FirstLaunch } from "./nothing";
import { periodMark } from "./period-notice";
import { WhereBlock } from "./where";
import { ComparedLabel } from "./where-look";

export const metadata: Metadata = { title: "Finanças · My Brain" };

type Search = Promise<Record<string, string | string[] | undefined>>;

const SAFE = "Seus lançamentos estão guardados.";
/** The months around the one that is shown: so many before it, and how many there are with it. */
const [BEFORE, AROUND] = [2, 8];

/** "Resumo": how one month is, in four things: what is left in the account, what asks for attention, where the money went and the months around it. All else that is known of the month is in the sheet that the first opens. It has no filter and no list. */
export default async function MonthPage({ searchParams }: { searchParams: Search }) {
  const { supabase: db, timezone: tz } = await requireSession();
  const sp = await searchParams;
  const today = todayLocal(tz);
  const month = monthOf(readPeriod((k) => (typeof sp[k] === "string" ? sp[k].trim() : ""), today)) ?? today.slice(0, 7);
  const period = monthRange(month);
  const state = periodState(period, today);
  const ahead = state === "ahead";
  // A month still to come is read with what is already launched for it; any other stops at today.
  const whole: Filters = { ...period, kind: null, category: null, method: null, query: null, includeFuture: ahead };
  const later = state === "current" && period.to > today;

  const member = await isMember();
  // Each may fail alone: the account is there without its verdict, and the categories without their limits or what is usual.
  const verdict = member ? readVerdict(db, month).catch((error) => (console.error(error), null)) : null;
  const paidIn = member ? early(readAccount(db, month)) : null;
  const account = early(paidIn ? Promise.all([paidIn, verdict]) : Promise.resolve(null));
  // Its own read says which banks lack a statement; that of the account, how many each has.
  const asks = paidIn && early(Promise.all([readAttention(db, month), paidIn.catch(() => null)]).then(([of, its]) => attentionRows(of, its?.missing)));
  const around = early(member ? readSeries(db, shiftMonth(month, -BEFORE), AROUND) : Promise.resolve([]));
  const limits = member ? limitsOverview(db, month).catch((error) => (console.error(error), null)) : [];
  const usual = member ? categoryUsual(db, month).catch((error) => (console.error(error), null)) : null;
  const where = early(Promise.all([totals(db, { ...whole, kind: "expense" }, "category"), limits, usual]));
  const paid = early(ahead ? Promise.resolve([]) : payers(db, period));
  const completeUntil = readCompleteUntil(db);
  // The month under way is compared day for day; when that cannot be read, as before there was such a read.
  const toDate = member && state === "current" ? readMonthToDate(db, month).catch((error) => (console.error(error), null)) : null;
  const [categories, complete, invoice, months, spent, received, laterTotals, days, beside, kept, [settled]] = await Promise.all([
    readCategories(db),
    completeUntil,
    lastInvoice(db),
    everyMonth(db),
    total(db, { ...whole, kind: "expense" }),
    total(db, { ...whole, kind: "income" }),
    later ? eachKind(db, { ...whole, from: addDays(today, 1), includeFuture: true }) : [],
    toDate,
    // On a value that was not read nothing is compared: the notice above says so.
    completeUntil.then(async (until) => {
      if (until === null) return [];
      const same = await toDate;
      if (same) return sameDays(same, until);
      return Promise.all(
        comparisons(month, today, until).map(async (other) => {
          const spent = other.known ? await total(db, { ...whole, ...other.period, kind: "expense" }) : null;
          return { ...other, upTo: null, before: spent && { expense: spent.total } };
        }),
      );
    }),
    cookies(),
    // What asks for attention is often nothing, so no place can be kept for it: it and the panel over it come with the page, in one wait, and nothing under them moves.
    Promise.allSettled([account, asks]),
  ]);

  /** What was waited for above is drawn with the page, not as a part that comes after it. */
  const held = settled.status === "fulfilled" ? settled.value : null;
  /** Two zeros say nothing: neither until today nor for the rest of the month. */
  const nothing = spent.items + received.items === 0 && laterTotals.every((t) => t.items === 0);
  const named = namedMonth(month, today);

  /** How what was spent stands to the same of other months, and why not to some of them. Two reads of one month that do not agree (something was saved between them) are compared with nothing. */
  const others = (days && (difference(days.spent, spent.total) !== 0 || difference(days.received, received.total) !== 0) ? [] : beside).map((other) => ({
    ...other,
    said: other.before && comparedLabel(other.before.expense, spent.total, other.name),
  }));
  const compared = others.flatMap((o) => (o.said ? [o.said] : []));
  const why = uncomparedWords(others.filter((o) => !o.said));
  /** What the sheet says of the purchases of the month: until when they count, what is still to come, and the amounts that the label compares them with. */
  const lines = [
    state === "current" && !nothing ? untilTodayWords(today, compared.length > 0) : null,
    ...laterTotals.filter((t) => t.items > 0).map((t) => `${t.kind === "expense" ? "Ainda por vir neste mês" : "Ainda por receber neste mês"}: ${uncut(t.total)} em ${launched(t.items)}.`),
    ...others.flatMap((o) => (o.said && o.before ? [`Gasto. ${comparedWith(o, o.before.expense)}.`] : [])),
    compared.length > 0 && why ? why : null,
  ].filter((line) => line !== null);
  const known = complete === null ? null : { until: complete, today, invoice };
  const picker = { only: "month", path: TABS.resumo, period, today, months: months.map((m) => m.month) } as const;

  return (
    <MoneyPage period={<PeriodPicker bar {...picker} mark={periodMark({ period, until: complete, today, invoice })} />}>
      {/* That a month under way is not whole is known; one that is over looks whole. A computer says it in its bar. */}
      {known && state === "past" && isPartial(period.to, known.until) ? (
        <div className="-my-2 flex justify-center desk:hidden">
          <CompleteMark {...known} />
        </div>
      ) : null}
      {complete === null && !ahead ? <Unread>Não consegui ler até que mês os registros estão completos, então nada aqui é comparado.</Unread> : null}
      <Columns
        mixed
        left={
          <>
            <div className="flex flex-col gap-3 narrow:order-1">
              {held ? (
                <div className="relative">
                  <div className="absolute inset-x-2 top-2 z-over desk:hidden">
                    <PeriodPicker {...picker} />
                  </div>
                  <AccountHero account={held[0]} verdict={held[1]} month={month} beside={{ paid, made: ahead || nothing ? null : difference(received.total, spent.total), lines, complete: known }} />
                </div>
              ) : (
                <>
                  <PeriodPicker {...picker} />
                  {!member ? null : (
                    <Part what="Não consegui ler o que sai da conta agora." safe={SAFE} read={account}>
                      {() => null}
                    </Part>
                  )}
                </>
              )}
              {asks && paidIn ? <AttentionLine read={asks} account={paidIn} /> : null}
            </div>
            <div className="flex flex-col gap-2 narrow:order-3">
              {!member ? null : (
                <Part
                  what="Não consegui ler os meses em volta agora."
                  failed={
                    <Block title="Mês a mês">
                      <Unread safe={SAFE}>Não consegui ler os meses em volta agora.</Unread>
                    </Block>
                  }
                  waiting={<PartShapes><BarsShape /></PartShapes>}
                  read={around}
                >
                  {(series) => <MonthsBars key={month} months={series.map((v) => monthOut(v, month))} shown={month} />}
                </Part>
              )}
              {/* On a phone it is the only way there: it stands whatever became of the bars. */}
              <ul className="border-t border-line font-semibold">
                <Row title="Compromissos" href={address(COMMITMENTS, { mes: month === today.slice(0, 7) ? "" : month })} />
              </ul>
            </div>
          </>
        }
        right={
          <div className="flex flex-col gap-section narrow:order-2">
            {nothing ? (
              <Empty whole title={`Nada lançado em ${named}.`} action={<FirstLaunch />}>
                Aqui você vê quanto entrou, quanto saiu e para onde foi.
              </Empty>
            ) : null}
            {nothing && !member ? null : (
              <Part what="Não consegui somar as categorias agora." safe={SAFE} waiting={nothing ? null : <PartShapes><MapShape /></PartShapes>} read={where}>
                {([byCategory, all, its]) => (
                  <WhereBlock
                    byCategory={byCategory}
                    limits={all}
                    usual={its}
                    month={month}
                    categories={categories}
                    spent={spent.total}
                    member={member}
                    nothing={nothing}
                    inList={kept.get(LIST_COOKIE)?.value === "1"}
                    label={compared.length > 0 ? <ComparedLabel key={month} said={compared} /> : why ? <Uncompared why={why} /> : null}
                  />
                )}
              </Part>
            )}
          </div>
        }
      />
    </MoneyPage>
  );
}
