import type { Metadata } from "next";
import Link from "next/link";
import { Block, Empty } from "@/components/block";
import { Columns } from "@/components/columns";
import { Fold } from "@/components/fold";
import { Figure } from "@/components/figure";
import { Icon } from "@/components/icons";
import { LinkPending } from "@/components/link-pending";
import { PeriodPicker } from "@/components/period-picker";
import { Surface } from "@/components/surface";
import { Uncompared } from "@/components/uncompared";
import { Part, early } from "@/components/part";
import { PartShapes, RowsShape } from "@/components/shapes";
import { launched, thousands } from "@/lib/bulk";
import {
  type Category,
  type Filters,
  NO_PAYER,
  type Period,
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
  uncomparedWords,
} from "@/lib/finance";
import { readAccount } from "@/lib/account";
import { TABS, listHref } from "@/lib/money-views";
import { limitsOverview } from "@/lib/limits";
import { isMember, requireSession } from "@/lib/session";
import { counted } from "@/lib/text";
import { addDays, todayLocal } from "@/lib/time";
import { AmountRow, lineAmount } from "@/components/amount-row";
import { AccountBlock } from "./account";
import { eachKind } from "./filters";
import { LimitsBlock } from "./limits";
import { MoneyPage } from "./money-page";
import { FirstLaunch } from "./nothing";
import { PeriodNotice, periodMark } from "./period-notice";

export const metadata: Metadata = { title: "Finanças · My Brain" };

type Search = Promise<Record<string, string | string[] | undefined>>;

const SAFE = "Seus lançamentos estão guardados.";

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
  const account = early(member ? readAccount(db, month) : Promise.resolve(null));
  const limits = early(limitsOverview(db, month));
  const made = early(Promise.all([totals(db, { ...whole, kind: "expense" }, "category"), ahead ? [] : payers(db, period)]));
  const completeUntil = readCompleteUntil(db);
  const [categories, complete, invoice, months, spent, received, laterTotals, others] = await Promise.all([
    readCategories(db),
    completeUntil,
    lastInvoice(db),
    everyMonth(db),
    total(db, { ...whole, kind: "expense" }),
    total(db, { ...whole, kind: "income" }),
    later ? eachKind(db, { ...whole, from: addDays(today, 1), includeFuture: true }) : [],
    // On a value that was not read nothing is compared: the notice above says so.
    completeUntil.then((until) =>
      Promise.all(
        (until === null ? [] : comparisons(month, today, until)).map(async (other) => ({
          other,
          before: other.known ? await Promise.all((["expense", "income"] as const).map((k) => total(db, { ...whole, ...other.period, kind: k }))) : null,
        })),
      ),
    ),
  ]);

  const count = spent.items + received.items;
  /** Three zeros say nothing: neither until today nor for the rest of the month. */
  const nothing = count === 0 && laterTotals.every((t) => t.items === 0);
  const named = namedMonth(month, today);

  /** Under a figure, how it stands to the same one of other months; beside it, one chip for all that it could not be compared with. */
  const compared = (kind: "expense" | "income", after: number) => {
    const each = others.map(({ other, before: of }) => {
      const before = of?.[kind === "expense" ? 0 : 1];
      return { other, before, said: before && before.items > 0 ? comparedWords(before.total, after, other.name) : null };
    });
    const why = uncomparedWords(each.filter((e) => !e.said).map((e) => e.other));
    return {
      beside: why ? <Uncompared why={why} /> : null,
      children: each.map(({ other, before, said }) => (said && before ? <Compared key={other.words} kind={kind} said={said} against={`${other.words} · ${formatMoney(before.total)}`} /> : null)),
    };
  };

  return (
    <MoneyPage>
      <PeriodPicker only="month" path={TABS.mes} period={period} today={today} months={months.map((m) => m.month)} mark={periodMark({ period, until: complete, today, invoice })} />
      <PeriodNotice period={period} until={complete} today={today} invoice={invoice} />
      <Columns
        left={
          <>
            {nothing ? (
              <Empty whole title={`Nada lançado em ${named}.`} action={<FirstLaunch />}>
                Aqui você vê quanto entrou, quanto saiu e para onde foi.
              </Empty>
            ) : (
              <Surface as="section" aria-label="Totais do mês" className="flex flex-col gap-3">
                {/* The two figures stand side by side, never three in a row, where each has room for what it is compared with. */}
                <dl className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,max(16rem,50%-1rem)),1fr))] gap-3 gap-x-8">
                  <Figure label={ahead ? "Gasto já lançado para o mês" : "Gasto no mês"} value={formatMoney(spent.total)} {...compared("expense", spent.total)} />
                  <Figure label={ahead ? "Recebido já lançado" : "Recebido"} value={signedMoney(received.total)} tone="text-positive" {...compared("income", received.total)} />
                  <Figure on="well" size="m" label={ahead ? "Lançamentos" : "Diferença"} value={ahead ? String(count) : formatMoney(difference(received.total, spent.total))} className="col-span-full" />
                </dl>
                {later ? (
                  <div className="flex flex-col gap-1 text-meta text-muted">
                    <p>Os totais contam só até hoje.</p>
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
              </Surface>
            )}
            {!member ? null : (
              <Part what="Não consegui ler o que sai da conta agora." safe={SAFE} waiting={<PartShapes><RowsShape on="card" rows={3} amount /></PartShapes>} read={account}>
                {(of) => of && <AccountBlock account={of} month={month} />}
              </Part>
            )}
          </>
        }
        right={
          <>
            {!member ? null : (
              <Part what="Não consegui ler os tetos agora." safe="Eles estão guardados." waiting={<PartShapes><RowsShape rows={3} bars amount control /></PartShapes>} read={limits}>
                {(all) => <LimitsBlock limits={all} month={month} categories={categories} />}
              </Part>
            )}
            {nothing ? null : (
              <Part what="Não consegui somar as categorias agora." safe={SAFE} waiting={<PartShapes><RowsShape rows={5} bars amount /></PartShapes>} read={made}>
                {([byCategory, byPayer]) => <MadeOf byCategory={byCategory} byPayer={byPayer} period={period} categories={categories} spent={spent.total} received={received.total} />}
              </Part>
            )}
          </>
        }
      />
      {nothing ? null : (
        <Surface as={Link} room="px-4 py-2" href={listHref(period)} className="press relative flex min-h-13 items-center gap-x-3 font-semibold">
          <span className="min-w-0 flex-1 wrap-anywhere">
            {count === 0 ? `Ver os lançamentos de ${named}` : count === 1 ? `Ver o lançamento de ${named}` : `Ver os ${thousands(count)} lançamentos de ${named}`}
          </span>
          <Icon name="right" size={18} className="shrink-0 text-muted" />
          <LinkPending />
        </Surface>
      )}
    </MoneyPage>
  );
}

/** What the spending of a month was on, and who paid what was received. */
function MadeOf({ byCategory, byPayer, period, categories, spent, received }: { byCategory: TotalRow[]; byPayer: TotalRow[]; period: Period; categories: Category[]; spent: number; received: number }) {
  const largest = Math.max(...byCategory.map((c) => c.total), 0);
  // The last category is not worth a line that stands for it.
  const few = byCategory.length > 6 ? 5 : byCategory.length;
  const rest = byCategory.slice(few);
  const restTotal = sum(rest.map((c) => c.total));
  const categoryLine = (c: TotalRow) => (
    <AmountRow
      key={c.label}
      name={c.label}
      href={listHref(period, { kind: "expense", category: categories.find((o) => o.kind === "expense" && o.name === c.label) })}
      amount={formatMoney(c.total)}
      value={c.total}
      largest={largest}
      beside={<Share part={c.total} whole={spent} />}
    />
  );
  // The first four who paid, then all the others behind a control; the incomes with no payer are not one of them.
  const payersNamed = byPayer.filter((p) => p.label).length;
  const firstPayers = payersNamed > 4 ? 4 : byPayer.length;
  const mostPaid = Math.max(...byPayer.map((p) => p.total), 0);
  const payerLine = (p: TotalRow) => (
    <AmountRow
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
  return (
    <>
      <Block title="Por categoria">
        {byCategory.length === 0 ? <Empty>Nenhuma despesa neste mês. O que você lançar aparece aqui, somado por categoria.</Empty> : null}
        <ul>{byCategory.slice(0, few).map(categoryLine)}</ul>
        {rest.length > 0 ? (
          <div className="group">
            <p className="flex min-h-11 flex-wrap items-center gap-x-3 text-muted group-has-open:hidden">
              <span className="flex-1 basis-24">
                Outras {rest.length} categorias
                <Share part={restTotal} whole={spent} />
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
        <Block title="De quem veio" count={<span className="fit-label/5.25 whitespace-nowrap">{signedMoney(received)}</span>}>
          <ul>{byPayer.slice(0, firstPayers).map(payerLine)}</ul>
          {byPayer.length > firstPayers ? (
            <Fold list rest label={`Ver os ${payersNamed} pagadores`}>
              <ul>{byPayer.slice(firstPayers).map(payerLine)}</ul>
            </Fold>
          ) : null}
        </Block>
      ) : null}
    </>
  );
}

/** How much of the month's spending a category is. */
function Share({ part, whole }: { part: number; whole: number }) {
  const text = shareText(part, whole);
  return text ? <span className="text-meta text-muted"> {text}</span> : null;
}

/** One line under a figure of a month: how it stands to the same figure `against` another period, which it names. */
function Compared({ kind, said, against }: { kind: "expense" | "income"; said: NonNullable<ReturnType<typeof comparedWords>>; against: string }) {
  // Spending less and receiving more are good; the arrow and the words say it too.
  const tone = said.way === "same" ? "" : (said.way === "less") === (kind === "expense") ? "text-positive" : "text-warning";
  return (
    <dd className="mt-1.5 flex flex-wrap items-center justify-between gap-x-3 text-meta">
      <span className={`flex items-center gap-1 font-semibold ${tone}`}>
        <Icon name="up" size={16} stroke={2.6} className={{ more: "", less: "rotate-180", same: "rotate-90" }[said.way]} />
        {said.text}
      </span>
      <span className="text-muted">{against}</span>
    </dd>
  );
}
