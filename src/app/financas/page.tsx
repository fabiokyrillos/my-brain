import type { Metadata } from "next";
import Link from "next/link";
import { Block, Empty } from "@/components/block";
import { Columns } from "@/components/columns";
import { Fold } from "@/components/disclosure";
import { Icon } from "@/components/icons";
import { LinkPending } from "@/components/link-pending";
import { PeriodPicker } from "@/components/period-picker";
import { launched, thousands } from "@/lib/bulk";
import {
  type Filters,
  NO_PAYER,
  type TotalRow,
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
  periodState,
  readCategories,
  readCompleteUntil,
  readPeriod,
  shareText,
  signedMoney,
  sum,
  total,
  totals,
} from "@/lib/finance";
import { readAccount } from "@/lib/account";
import { TABS, listHref } from "@/lib/money-views";
import { limitsOverview } from "@/lib/limits";
import { isMember, requireSession } from "@/lib/session";
import { counted } from "@/lib/text";
import { addDays, todayLocal } from "@/lib/time";
import { AmountRow, lineAmount } from "@/components/amount-row";
import { AccountBlock } from "./account";
import { Tile, figure, fitted } from "./figures";
import { eachKind } from "./filters";
import { LimitsBlock } from "./limits";
import { MoneyPage } from "./money-page";
import { PeriodNotice } from "./period-notice";

export const metadata: Metadata = { title: "Finanças · My Brain" };

type Search = Promise<Record<string, string | string[] | undefined>>;

/** "Mês": how one month is going. It has no filter, no list and no chart: each of its rows opens "Lançamentos" on what it says. */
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
  const [categories, limits, complete, invoice, months, account] = await Promise.all([
    readCategories(db),
    limitsOverview(db, month),
    readCompleteUntil(db),
    lastInvoice(db),
    everyMonth(db),
    // Its block says when it could not be read, and the rest of the page stands.
    !member
      ? null
      : readAccount(db, month).catch((error) => {
          console.error(error);
          return null;
        }),
  ]);
  // On a value that was not read nothing is compared: the notice above says so.
  const others = complete === null ? [] : comparisons(month, today, complete);
  const [spent, received, byCategory, byPayer, laterTotals, otherTotals] = await Promise.all([
    total(db, { ...whole, kind: "expense" }),
    total(db, { ...whole, kind: "income" }),
    totals(db, { ...whole, kind: "expense" }, "category"),
    ahead ? Promise.resolve([]) : payers(db, period),
    later ? eachKind(db, { ...whole, from: addDays(today, 1), includeFuture: true }) : Promise.resolve([]),
    Promise.all(others.map((o) => (o.known ? Promise.all((["expense", "income"] as const).map((k) => total(db, { ...whole, ...o.period, kind: k }))) : null))),
  ]);

  const count = spent.items + received.items;
  const named = namedMonth(month, today);

  const largest = Math.max(...byCategory.map((c) => c.total), 0);
  // The last category is not worth a line that stands for it.
  const few = byCategory.length > 6 ? 5 : byCategory.length;
  const rest = byCategory.slice(few);
  const restTotal = sum(rest.map((c) => c.total));
  const categoryLine = (c: TotalRow) => (
    <AmountRow
      away
      key={c.label}
      name={c.label}
      href={listHref(period, { kind: "expense", category: categories.find((o) => o.kind === "expense" && o.name === c.label) })}
      amount={formatMoney(c.total)}
      value={c.total}
      largest={largest}
      beside={<Share part={c.total} whole={spent.total} />}
    />
  );
  // The first four who paid, then all the others behind a control; the incomes with no payer are not one of them.
  const payersNamed = byPayer.filter((p) => p.label).length;
  const firstPayers = payersNamed > 4 ? 4 : byPayer.length;
  const mostPaid = Math.max(...byPayer.map((p) => p.total), 0);
  const payerLine = (p: TotalRow) => (
    <AmountRow
      away
      key={p.label}
      name={p.label || NO_PAYER}
      href={listHref(period, { kind: "income", payer: p.label })}
      amount={signedMoney(p.total)}
      tone="text-positive"
      value={p.total}
      largest={mostPaid}
      under={counted(p.items, "recebimento", "recebimentos")}
    />
  );
  const compared = (kind: "expense" | "income", after: number) =>
    others.map((o, i) => <Compared key={o.words} kind={kind} other={o} before={otherTotals[i]?.[kind === "expense" ? 0 : 1] ?? null} after={after} />);

  return (
    <MoneyPage>
      <PeriodPicker only="month" path={TABS.mes} period={period} today={today} months={months.map((m) => m.month)} />
      <PeriodNotice period={period} until={complete} today={today} invoice={invoice} />
      <Columns
        left={
          <>
            <section aria-label="Totais do mês" className="flex flex-col gap-3 rounded-block bg-surface p-4">
              {/* The two figures stand side by side, never three in a row, where each has room for what it is compared with. */}
              <dl className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,max(16rem,50%-1rem)),1fr))] gap-3 gap-x-8">
                <div className="@container min-w-0">
                  <dt className="text-label text-muted">{ahead ? "Gasto já lançado para o mês" : "Gasto no mês"}</dt>
                  <dd style={fitted(formatMoney(spent.total), 2.5)} className={figure}>{formatMoney(spent.total)}</dd>
                  {compared("expense", spent.total)}
                </div>
                <div className="@container min-w-0">
                  <dt className="text-label text-muted">{ahead ? "Recebido já lançado" : "Recebido"}</dt>
                  <dd style={fitted(signedMoney(received.total), 2.5)} className={`${figure} text-positive`}>{signedMoney(received.total)}</dd>
                  {compared("income", received.total)}
                </div>
                <Tile label={ahead ? "Lançamentos" : "Diferença"} value={ahead ? String(count) : formatMoney(difference(received.total, spent.total))} className="col-span-full" />
              </dl>
              {later ? (
                <div className="flex flex-col gap-1 text-meta text-muted">
                  <p>Os totais contam só até hoje.</p>
                  {laterTotals
                    .filter((t) => t.items > 0)
                    .map((t) => (
                      <p key={t.kind}>
                        {t.kind === "expense" ? "Ainda por vir neste mês: " : "Ainda por receber neste mês: "}
                        <span className="font-bold whitespace-nowrap text-ink">{formatMoney(t.total)}</span> em {launched(t.items)}.
                      </p>
                    ))}
                </div>
              ) : null}
            </section>
            {!member ? null : <AccountBlock account={account} month={month} />}
          </>
        }
        right={
          <>
            {!member ? null : <LimitsBlock limits={limits} month={month} categories={categories} />}
            <Block title="Por categoria">
              {byCategory.length === 0 ? <Empty>Nenhuma despesa neste mês. O que você lançar aparece aqui, somado por categoria.</Empty> : null}
              <ul>{byCategory.slice(0, few).map(categoryLine)}</ul>
              {rest.length > 0 ? (
                <div className="group">
                  <p className="flex min-h-11 flex-wrap items-center gap-x-3 text-muted group-has-open:hidden">
                    <span className="flex-1 basis-24">
                      Outras {rest.length} categorias
                      <Share part={restTotal} whole={spent.total} />
                    </span>
                    <span className={`shrink-0 ${lineAmount}`}>{formatMoney(restTotal)}</span>
                  </p>
                  <Fold list rest label={`Ver as ${byCategory.length} categorias`}>
                    <ul>{rest.map(categoryLine)}</ul>
                  </Fold>
                </div>
              ) : null}
            </Block>
            {byPayer.length > 0 ? (
              <Block title="De quem veio" count={<span className="text-[min(0.875rem,5.25vw)] whitespace-nowrap">{signedMoney(received.total)}</span>}>
                <ul>{byPayer.slice(0, firstPayers).map(payerLine)}</ul>
                {byPayer.length > firstPayers ? (
                  <Fold list rest label={`Ver os ${payersNamed} pagadores`}>
                    <ul>{byPayer.slice(firstPayers).map(payerLine)}</ul>
                  </Fold>
                ) : null}
              </Block>
            ) : null}
          </>
        }
      />
      <Link href={listHref(period)} className="relative flex min-h-13 items-center gap-x-3 rounded-block bg-surface px-4 py-2 font-bold">
        <span className="min-w-0 flex-1 wrap-anywhere">
          {count === 0 ? `Ver os lançamentos de ${named}` : count === 1 ? `Ver o lançamento de ${named}` : `Ver os ${thousands(count)} lançamentos de ${named}`}
        </span>
        <Icon name="right" size={18} className="shrink-0 text-muted" />
        <LinkPending />
      </Link>
    </MoneyPage>
  );
}

/** How much of the month's spending a category is. */
function Share({ part, whole }: { part: number; whole: number }) {
  const text = shareText(part, whole);
  return text ? <span className="text-meta text-muted"> {text}</span> : null;
}

/** One line under a figure of a month: how it stands to the same figure of another period. `before`: null when it was not read. */
function Compared({ kind, other, before, after }: { kind: "expense" | "income"; other: ReturnType<typeof comparisons>[number]; before: TotalRow | null; after: number }) {
  const said = before && before.items > 0 ? comparedWords(before.total, after, other.name) : null;
  // Spending less and receiving more are good; the arrow and the words say it too.
  const tone = !said || said.way === "same" ? "" : (said.way === "less") === (kind === "expense") ? "text-positive" : "text-warning";
  return (
    <dd className="mt-1.5 flex flex-wrap items-center justify-between gap-x-3 text-meta">
      {said ? (
        <span className={`flex items-center gap-1 font-bold ${tone}`}>
          <Icon name="up" size={16} stroke={2.6} className={{ more: "", less: "rotate-180", same: "rotate-90" }[said.way]} />
          {said.text}
        </span>
      ) : (
        <span className="text-muted">sem comparação · {other.known ? "sem registros" : "registros incompletos"}</span>
      )}
      <span className="text-muted">
        {other.words}
        {said && before ? ` · ${formatMoney(before.total)}` : ""}
      </span>
    </dd>
  );
}
