import type { Metadata } from "next";
import { Block, Empty, Row } from "@/components/block";
import { Columns } from "@/components/columns";
import { LineFold, RowFold } from "@/components/fold";
import { Figure, cameIn } from "@/components/figure";
import { Icon } from "@/components/icons";
import { PeriodPicker } from "@/components/period-picker";
import { Uncompared } from "@/components/uncompared";
import { Part, early } from "@/components/part";
import { MonthsShape, PartShapes, RowsShape } from "@/components/shapes";
import { launched } from "@/lib/bulk";
import {
  type Filters,
  NO_PAYER,
  type Period,
  type TotalRow,
  comparedWith,
  comparedWords,
  comparisons,
  difference,
  everyMonth,
  formatMoney,
  lastInvoice,
  monthOf,
  monthRange,
  namedMonth,
  payers,
  payersWords,
  periodState,
  readCategories,
  readCompleteUntil,
  readMonthToDate,
  readPeriod,
  sameDays,
  sharedWhy,
  shiftMonth,
  signedMoney,
  total,
  totals,
  uncomparedWords,
  untilTodayWords,
} from "@/lib/finance";
import { readAccount, readSeries, readVerdict } from "@/lib/account";
import { attentionRows, readAttention } from "@/lib/attention";
import { COMMITMENTS, TABS, address, listHref } from "@/lib/money-views";
import { categoryUsual, limitsOverview } from "@/lib/limits";
import { isMember, requireSession } from "@/lib/session";
import { counted } from "@/lib/text";
import { addDays, todayLocal } from "@/lib/time";
import { AmountRow } from "@/components/amount-row";
import { AccountHero, InvoicesBlock } from "./account";
import { AttentionBlock } from "./attention";
import { eachKind } from "./filters";
import { MoneyPage } from "./money-page";
import { MonthsOut } from "./months-around";
import { FirstLaunch } from "./nothing";
import { PeriodNotice, periodMark } from "./period-notice";
import { WhereBlock } from "./where";

export const metadata: Metadata = { title: "Finanças · My Brain" };

type Search = Promise<Record<string, string | string[] | undefined>>;

const SAFE = "Seus lançamentos estão guardados.";
/** The months around the one that is shown: so many before it, and how many there are with it. */
const [BEFORE, AROUND] = [2, 8];

/** "Resumo": how one month is going, and first what is left in the account; then the months around it. It has no filter and no list: each of its rows opens "Lançamentos" on what it says. */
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
  const [categories, complete, invoice, months, spent, received, laterTotals, days, beside, [settled]] = await Promise.all([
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
          const [expense, income] = other.known ? await Promise.all((["expense", "income"] as const).map((k) => total(db, { ...whole, ...other.period, kind: k }))) : [];
          return { ...other, upTo: null, before: expense && income ? { expense: expense.total, income: income.total } : null };
        }),
      );
    }),
    // What asks for attention is often nothing, so no place can be kept for it: it and the panel over it come with the page, in one wait, and nothing under them moves.
    Promise.allSettled([account, asks]),
  ]);

  /** What was waited for above is drawn with the page, not as a part that comes after it. */
  const held = settled.status === "fulfilled" ? settled.value : null;
  const count = spent.items + received.items;
  /** Three zeros say nothing: neither until today nor for the rest of the month. */
  const nothing = count === 0 && laterTotals.every((t) => t.items === 0);
  const named = namedMonth(month, today);
  const longest = [formatMoney(spent.total), signedMoney(received.total)].reduce((a, b) => (b.length > a.length ? b : a));

  /** Two reads of one month that do not agree (something was saved between them) are compared with nothing. */
  const others = days && (difference(days.spent, spent.total) !== 0 || difference(days.received, received.total) !== 0) ? [] : beside;
  /** How a figure stands to the same one of other months, and why not to some of them. */
  const compared = (kind: "expense" | "income", after: number) => {
    const each = others.map((other) => ({ ...other, before: other.before?.[kind] ?? 0, said: other.before && comparedWords(other.before[kind], after, other.name) }));
    return {
      why: uncomparedWords(each.filter((e) => !e.said)),
      compared: each.some((e) => e.said),
      lines: each.map(({ before, said, ...other }) => said && <Compared key={other.words} kind={kind} said={said} other={comparedWith(other, before)} />),
    };
  };
  const [spentBeside, receivedBeside] = [compared("expense", spent.total), compared("income", received.total)];
  const anyCompared = spentBeside.compared || receivedBeside.compared;
  /** Said once in the head of the block, when it is the same of both; else by one chip beside each figure. */
  const neither = sharedWhy([spentBeside, receivedBeside]);
  const untilToday = state === "current" ? untilTodayWords(today, anyCompared) : null;
  const under = ({ why, lines }: ReturnType<typeof compared>) => ({ beside: why && !neither ? <Uncompared why={why} /> : null, inline: anyCompared, children: lines });

  /** What the month shows of its purchases alone, never of the account: today's day is the end of both. */
  const made = ahead || nothing ? null : difference(received.total, spent.total);
  const picker = { only: "month", path: TABS.resumo, period, today, months: months.map((m) => m.month), mark: periodMark({ period, until: complete, today, invoice }) } as const;
  const commitments = address(COMMITMENTS, { mes: month === today.slice(0, 7) ? "" : month });

  return (
    <MoneyPage period={<PeriodPicker bar {...picker} />}>
      <PeriodPicker {...picker} />
      <PeriodNotice period={period} until={complete} today={today} invoice={invoice} />
      <Columns
        side
        mixed
        left={
          <>
            {!member ? null : (
              <div className="narrow:order-1">
                {held ? (
                  <AccountHero account={held[0]} verdict={held[1]} month={month} made={made} />
                ) : (
                  <Part what="Não consegui ler o que sai da conta agora." safe={SAFE} read={account}>
                    {() => null}
                  </Part>
                )}
              </div>
            )}
            <div className="@container/pair narrow:order-3">
              {/* Side by side where the table of the categories has room beside the chart: from the same line, each as high as what it holds. */}
              <div className="grid items-start gap-x-6 gap-y-section desk:@min-[48rem]/pair:grid-cols-2">
                <Block on="card" title="O que sai da conta" count={member ? `${AROUND} meses` : undefined}>
                  {!member ? null : (
                    <Part what="Não consegui ler os meses em volta agora." safe={SAFE} waiting={<PartShapes><MonthsShape /></PartShapes>} read={around}>
                      {(series) => <MonthsOut series={series} shown={month} nothing="Nada sai da conta nestes meses, pelo que está lançado." />}
                    </Part>
                  )}
                  {/* On a phone it is the only way there: it stands whatever became of the chart. */}
                  <ul className="border-t border-line font-semibold">
                    <Row title="Compromissos: parcelas e contas de todo mês" href={commitments} />
                  </ul>
                </Block>
                {nothing && !member ? null : (
                  <div className="min-w-0">
                    <Part what="Não consegui somar as categorias agora." safe={SAFE} waiting={<PartShapes><RowsShape rows={5} bars amount control /></PartShapes>} read={where}>
                      {([byCategory, all, its]) => <WhereBlock byCategory={byCategory} limits={all} usual={its} month={month} categories={categories} spent={spent.total} member={member} nothing={nothing} />}
                    </Part>
                  </div>
                )}
              </div>
            </div>
          </>
        }
        right={
          <>
            {asks && paidIn ? (
              <AttentionBlock read={asks} account={paidIn} className="narrow:order-1" />
            ) : null}
            {held ? (
              // When it could not be read, the panel says so.
              <div className="narrow:hidden empty:hidden">
                <InvoicesBlock account={held[0]} verdict={held[1]} month={month} made={made} />
              </div>
            ) : null}
            <div className="narrow:order-2">
              {nothing ? (
                <Empty whole title={`Nada lançado em ${named}.`} action={<FirstLaunch />}>
                  Aqui você vê quanto entrou, quanto saiu e para onde foi.
                </Empty>
              ) : (
                <Block on="card" title="Compras do mês" action={neither ? <Uncompared why={neither} /> : null}>
                  {/* A comparison stays in one line: the figures are side by side only where each has the room of the longest. */}
                  <dl className={`grid gap-x-4 gap-y-3 ${anyCompared ? "grid-cols-[repeat(auto-fit,minmax(min(100%,17rem),1fr))]" : "grid-cols-[repeat(auto-fit,minmax(min(100%,8.5rem),1fr))]"}`}>
                    <Figure size="m" like={longest} label={ahead ? "Gasto já lançado para o mês" : "Gasto no mês"} value={formatMoney(spent.total)} {...under(spentBeside)} />
                    <Figure size="m" like={longest} label={ahead ? "Recebido já lançado" : "Recebido"} value={signedMoney(received.total)} tone={cameIn(received.total)} {...under(receivedBeside)} />
                    {ahead ? <Figure size="m" label="Lançamentos" value={String(count)} /> : null}
                    {made === null || member ? null : <Figure size="m" label="Diferença" value={formatMoney(made)} inline={anyCompared} />}
                  </dl>
                  {later || untilToday ? (
                    <div className="flex flex-col gap-1 text-meta text-muted">
                      {untilToday ? <p>{untilToday}</p> : null}
                      {laterTotals
                        .filter((t) => t.items > 0)
                        .map((t) => (
                          <p key={t.kind}>
                            {t.kind === "expense" ? "Ainda por vir neste mês: " : "Ainda por receber neste mês: "}
                            <span className="font-semibold whitespace-nowrap text-ink">{formatMoney(t.total)}</span> em {launched(t.items)}.
                          </p>
                        ))}
                    </div>
                  ) : null}
                </Block>
              )}
            </div>
            {nothing ? null : (
              <div className="narrow:order-4 empty:hidden">
                <Part what="Não consegui somar quem pagou agora." safe={SAFE} read={paid}>
                  {(byPayer) => byPayer.length > 0 && <PayersBlock byPayer={byPayer} period={period} received={received.total} />}
                </Part>
              </div>
            )}
          </>
        }
      />
    </MoneyPage>
  );
}

/** "De quem veio": all that was received in one line, which opens in place who paid it. */
function PayersBlock({ byPayer, period, received }: { byPayer: TotalRow[]; period: Period; received: number }) {
  return (
    <Block on="side" title="De quem veio">
      <RowFold title="Recebido" of={payersWords(byPayer)} amount={signedMoney(received)} tone={cameIn(received)}>
        <ul>
          {byPayer.map((p) => (
            <AmountRow
              key={p.label}
              name={p.label || NO_PAYER}
              href={listHref(period, { kind: "income", payer: p.label })}
              amount={signedMoney(p.total)}
              tone={cameIn(p.total)}
              value={p.total}
              whole={received}
              under={counted(p.items, "recebimento", "recebimentos")}
            />
          ))}
        </ul>
      </RowFold>
    </Block>
  );
}

/** One line under a figure of a month: how it stands to the same figure of another; pressed, it opens the amount of that one, `other`, and closes the one that was open. */
function Compared({ kind, said, other }: { kind: "expense" | "income"; said: NonNullable<ReturnType<typeof comparedWords>>; other: string }) {
  // Spending less and receiving more are good; the arrow and the words say it too.
  const tone = said.way === "same" ? "" : (said.way === "less") === (kind === "expense") ? "text-positive" : "text-warning";
  return (
    <dd className="w-full">
      <LineFold
        one="compras-do-mes"
        line={
          <>
            <Icon name="up" size={16} stroke={2.6} className={`${tone} ${{ more: "", less: "rotate-180", same: "rotate-90" }[said.way]}`} />
            <span className="min-w-0">
              <span className={`font-semibold ${tone}`}>{said.text}</span>
              {/* The space is between the two and in neither: at the edge of one it is sometimes lost in the name that a screen reader is given. */}
              {said.than ? " " : null}
              <span className="text-muted">{said.than}</span>
            </span>
          </>
        }
      >
        {other}
      </LineFold>
    </dd>
  );
}
