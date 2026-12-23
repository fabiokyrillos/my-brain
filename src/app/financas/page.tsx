import { Notice } from "@/components/notice";
import { Block, Empty, Row, Rows } from "@/components/block";
import { ButtonIcon, button } from "@/components/button";
import { MoneyTabs } from "../views";
import Link from "next/link";
import type { Metadata } from "next";
import type { SupabaseClient } from "@supabase/supabase-js";
import { requireSession } from "@/lib/session";
import { counted } from "@/lib/text";
import { addDays, isDate, todayLocal } from "@/lib/time";
import {
  BANKS,
  type MoneyKind,
  PAYMENT_METHODS,
  oneOf,
} from "@/lib/vocab";
import {
  type Category,
  type Details,
  type Filters,
  type MonthTotals,
  PLAN_ORDERS,
  type Period,
  type PlanOrder,
  type TotalRow,
  type Transaction,
  aheadWords,
  allRows,
  byMonth,
  categoriesOf,
  comparedWords,
  comparisons,
  details,
  difference,
  everyMonth,
  formatMoney,
  inPeriod,
  inactiveIn,
  isPartial,
  lastInvoice,
  leftOver,
  listRows,
  methodLabel,
  monthLabel,
  monthOf,
  monthRange,
  monthsAhead,
  monthsOf,
  orderPlans,
  paidOf,
  payerChoices,
  payerNames,
  payerParam,
  payers,
  periodParams,
  plans,
  readCategories,
  readCompleteUntil,
  readPeriod,
  shareText,
  shortDate,
  signedMoney,
  sum,
  total,
  totals,
  withInstallments,
} from "@/lib/finance";
import { Page, PageHead } from "@/components/page";
import { ClearLink } from "@/components/clear-link";
import { ColumnChart } from "@/components/column-chart";
import { Columns } from "@/components/columns";
import { DeleteForm } from "@/components/delete-form";
import { Fold } from "@/components/disclosure";
import type { Edit } from "@/components/edit-dialog";
import { Icon } from "@/components/icons";
import { LinkPending } from "@/components/link-pending";
import { LiveForm, LiveSearch, Results, SearchField } from "@/components/live-form";
import { NoticeForm } from "@/components/notice-form";
import { PeriodPicker } from "@/components/period-picker";
import { Segments } from "@/components/tabs";
import { Field, Select, inputClass, lineClass, pairClass, sideClass } from "@/components/fields";
import { MANY, launched, thousands } from "@/lib/bulk";
import { eachKind, gather, readFilters } from "./filters";
import { KindAndCategory } from "./kind-category";
import { CompleteNotice } from "./complete-until";
import { PayerField, PayerNames } from "./payer-field";
import { Selection } from "./selection";
import { type Line, SELECT, Transactions } from "./transactions";
import { deletePlan, deleteTransaction, setRecurringActive, updateTransaction } from "./actions";

export const metadata: Metadata = { title: "Finanças · My Brain" };

type Search = Promise<Record<string, string | string[] | undefined>>;

const PAGE = 40;
const CHART_MONTHS = 24;
/** The months ahead that Parcelamentos draws; the ones after them are in its table. */
const CHART_AHEAD = 12;
/** Of the address: the list of Período is there to choose from. */
const CHOOSING = "selecao";
const VIEWS = { periodo: "Período", parcelas: "Parcelamentos", recorrencias: "Recorrências" } as const;

/** Builds a link to this page, keeping the given parameters and dropping empty ones. */
function href(params: Record<string, string | null | undefined>) {
  const q = new URLSearchParams(Object.entries(params).filter((e): e is [string, string] => Boolean(e[1])));
  const s = q.toString();
  return s ? `/financas?${s}` : "/financas";
}

export default async function FinancePage({ searchParams }: { searchParams: Search }) {
  const { supabase: db, timezone: tz } = await requireSession();
  const sp = await searchParams;
  const param = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string).trim() : "");
  const today = todayLocal(tz);
  const view = oneOf(Object.keys(VIEWS) as (keyof typeof VIEWS)[], param("ver")) ?? "periodo";

  return (
    <Page
      // The selection has a bar of its own there.
      strip={view === "periodo" && param(CHOOSING) === "1" ? undefined : (
        <div className="flex flex-wrap gap-2 *:grow *:px-4">
          <Link href="/financas/importar" className={button.secondary}>
            Importar fatura
          </Link>
          <Link href="/financas/novo" className={button.primary}>
            <ButtonIcon name="plus" />
            Lançar
          </Link>
        </div>
      )}
    >
      <PageHead title="Finanças" root>
        <div className="flex flex-wrap gap-3 max-lg:hidden">
          <Link href="/financas/analise" className={button.secondary}>
            <Icon name="chart" size={20} />
            Análise
          </Link>
          <Link href="/financas/importar" className={button.secondary}>
            Importar fatura
          </Link>
          <Link href="/financas/novo" className={button.primary}>
            <ButtonIcon name="plus" />
            Lançar
          </Link>
        </div>
      </PageHead>
      <MoneyTabs />

      {view === "periodo" ? <PeriodView db={db} period={readPeriod(param, today)} today={today} param={param} /> : null}
      {view === "parcelas" ? <PlansView db={db} all={param("todas") === "1"} order={oneOf(Object.keys(PLAN_ORDERS) as PlanOrder[], param("ordem")) ?? "termina"} period={{ mes: param("mes"), inicio: param("inicio"), fim: param("fim") }} today={today} /> : null}
      {view === "recorrencias" ? <RecurringView db={db} /> : null}
    </Page>
  );
}

async function PeriodView({
  db,
  period,
  today,
  param,
}: {
  db: SupabaseClient;
  period: Period;
  today: string;
  param: (k: string) => string;
}) {
  /** The list is there to choose from: whole, with no pages and no dialogs. */
  const choosing = param(CHOOSING) === "1";
  const cursor = isDate(param("ate")) && param("ate") >= period.from && param("ate") <= period.to && !choosing ? param("ate") : null;

  const [categories, kept, complete, invoice] = await Promise.all([readCategories(db), inactiveIn(db, period), readCompleteUntil(db), lastInvoice(db)]);
  const { state, asked, payer, method, query, category, kind, whole, filters, later } = readFilters(param, today, categories);
  const ahead = state === "ahead";
  const options = (k: MoneyKind) =>
    categoriesOf(categories, k, (c) => kept.has(c.id) || c.id === category?.id).map((c) => ({ id: c.id, name: c.is_active ? c.name : `${c.name} (inativa)` }));

  const filtered = Boolean(kind || payer !== null || method || query);

  const month = monthOf(period);
  /** What a whole month is compared with. */
  const others = month ? comparisons(month, today, complete) : [];
  const touched = monthsOf(period);
  const drawn = touched.slice(-CHART_MONTHS);
  const full = async (rows: Awaited<ReturnType<typeof listRows>>): Promise<Line[]> => {
    if (choosing) return withInstallments(db, rows);
    const [transactions, extra] = await Promise.all([withInstallments(db, rows), details(db, rows.map((r) => r.id))]);
    return transactions.map((t) => ({ ...t, edit: editTransaction(t, categories, extra.get(t.id)) }));
  };

  const [months, columns, spent, received, byCategory, byPayer, names, page, filteredTotals, laterTotals, laterRows, otherTotals] = await Promise.all([
    everyMonth(db),
    touched.length > 1 ? byMonth(db, { from: drawn.length < touched.length ? monthRange(drawn[0]).from : period.from, to: period.to }, today) : null,
    total(db, { ...whole, kind: "expense" }),
    total(db, { ...whole, kind: "income" }),
    totals(db, { ...whole, kind: "expense" }, "category"),
    ahead ? Promise.resolve([]) : payers(db, period),
    payerNames(db),
    choosing
      ? gather(db, { ...filters, to: period.to }).then(async ({ rows, short }) => ({ rows: await full(rows.slice(0, MANY)), next: null, short }))
      : periodPage(db, filters, cursor).then(async ({ rows, next }) => ({ rows: await full(rows), next, short: false })),
    filtered ? eachKind(db, filters) : Promise.resolve([]),
    later ? eachKind(db, { ...whole, ...later }) : Promise.resolve([]),
    later && !cursor ? allRows(db, { ...filters, ...later }).then(full) : Promise.resolve([]),
    Promise.all(others.map((o) => (o.known ? Promise.all((["expense", "income"] as const).map((k) => total(db, { ...whole, ...o.period, kind: k }))) : null))),
  ]);
  const largest = Math.max(...byCategory.map((c) => c.total), 0);
  const dates = periodParams(period);
  const picked = Object.fromEntries(Object.entries({ tipo: asked, de: payerParam(payer), forma: method, categoria: category?.id, q: query }).filter((e): e is [string, string] => Boolean(e[1])));
  const keep = { ...dates, ...picked };
  const choose: Record<string, string> = choosing ? { [CHOOSING]: "1" } : {};
  const count = filtered ? filteredTotals.reduce((n, t) => n + t.items, 0) : spent.items + received.items;
  const year = period.from.slice(0, 4) === period.to.slice(0, 4) ? undefined : today.slice(0, 4);
  // The last category is not worth a line that stands for it.
  const few = byCategory.length > 6 ? 5 : byCategory.length;
  const rest = byCategory.slice(few);
  const restTotal = sum(rest.map((c) => c.total));
  const categoryLine = (c: { label: string; total: number }) => (
    <li key={c.label} className="relative py-1.5">
      <div className="flex min-h-8 flex-wrap items-center gap-x-3">
        <span className="min-w-0 flex-1 basis-24 wrap-anywhere">
          <Link href={href({ ...dates, tipo: "expense", categoria: categories.find((o) => o.kind === "expense" && o.name === c.label)?.id })} className="after:absolute after:inset-0">
            {c.label}
            <LinkPending />
          </Link>
          <Share part={c.total} whole={spent.total} />
        </span>
        <span className={`shrink-0 font-bold ${lineAmount}`}>{formatMoney(c.total)}</span>
      </div>
      <Length value={c.total} largest={largest} />
    </li>
  );
  // The first four who paid, then all the others behind a control; the incomes with no payer are not one of them.
  const named = byPayer.filter((p) => p.label).length;
  const firstPayers = named > 4 ? 4 : byPayer.length;
  const mostPaid = Math.max(...byPayer.map((p) => p.total), 0);
  const payerLine = (p: TotalRow) => (
    <li key={p.label} className="relative py-1.5">
      <div className="flex min-h-8 flex-wrap items-center gap-x-3">
        <span className="min-w-0 flex-1 basis-24 wrap-anywhere">
          {p.label ? (
            <Link href={href({ ...dates, tipo: "income", q: p.label })} className="after:absolute after:inset-0">
              {p.label}
              <LinkPending />
            </Link>
          ) : (
            "Sem pagador"
          )}
        </span>
        <span className={`ml-auto shrink-0 font-bold text-positive ${lineAmount}`}>{signedMoney(p.total)}</span>
      </div>
      <Length value={p.total} largest={mostPaid} />
      <p className="pt-1 text-meta text-muted">{counted(p.items, "recebimento", "recebimentos")}</p>
    </li>
  );

  // Received first, as in the totals of the period; a kind that has nothing has no figure.
  const found = filteredTotals.filter((t) => t.items > 0).sort((a, b) => (a.kind < b.kind ? 1 : -1));
  const active = [asked, payerParam(payer), method, category, query].filter(Boolean).length;
  const among = query && active === 1 ? "com esta busca" : "com estes filtros";
  const isAhead = (m: string) => m > today.slice(0, 7);
  const chartTotals = (label: string, of: MonthTotals[]) => ({ label, values: [sum(of.map((c) => c.received)), sum(of.map((c) => c.spent))] as [number, number] });
  const [until, after] = [(columns ?? []).filter((c) => !isAhead(c.month)), (columns ?? []).filter((c) => isAhead(c.month))];

  // Of the selection: whether every one is there to be chosen, and the line that says how many they are.
  const gathered = !page.short && (count > MANY ? page.rows.length === MANY : page.rows.length === count);
  const about = !gathered
    ? "Não consegui reunir todos os lançamentos. Diminua o período ou busque algo."
    : count > MANY
      ? `Mostrando os ${MANY} mais recentes de ${thousands(count)}. Busque ou filtre para chegar aos outros.`
      : `${count === 0 ? "Nenhum lançamento" : launched(count)} ${active > 0 ? among : "neste período"}`;
  const activeOf = (k: MoneyKind) => Object.fromEntries(categoriesOf(categories, k).map((c) => [c.id, c.name]));
  const nothing = (
    <Empty>
      {filtered
        ? `Nenhum lançamento com estes filtros${laterRows.length > 0 ? " até hoje" : ""}. Mude ou limpe os filtros.`
        : laterRows.length > 0
          ? "Nenhum lançamento até hoje neste período."
          : "Nenhum lançamento neste período. Comece em “Lançar”."}
    </Empty>
  );

  const list = month ? "flex flex-col wide:grid wide:grid-cols-2 wide:gap-x-8" : "flex flex-col";
  const compared = (kind: "expense" | "income", after: number) =>
    others.map((o, i) => <Compared key={o.words} kind={kind} other={o} before={otherTotals[i]?.[kind === "expense" ? 0 : 1] ?? null} after={after} />);
  const totalsBlock = (
    <section aria-label="Totais do período" className="flex flex-col gap-3 rounded-block bg-surface p-4">
      {/* The two figures of a month stand side by side, never three in a row, where each has room for what it is compared with. */}
      <dl className={`grid gap-3 ${month ? "grid-cols-[repeat(auto-fit,minmax(min(100%,max(16rem,50%-1rem)),1fr))] gap-x-8" : "grid-cols-[repeat(auto-fit,minmax(min(100%,9.5rem),1fr))] sm:grid-cols-2"}`}>
        <div className={`@container min-w-0 ${month ? "" : "col-span-full"}`}>
          <dt className="text-label text-muted">{`${ahead ? "Gasto já lançado para o" : "Gasto no"} ${month ? "mês" : "período"}`}</dt>
          <dd style={fitted(formatMoney(spent.total), 2.5)} className={figure}>{formatMoney(spent.total)}</dd>
          {compared("expense", spent.total)}
        </div>
        {month ? (
          <div className="@container min-w-0">
            <dt className="text-label text-muted">{ahead ? "Recebido já lançado" : "Recebido"}</dt>
            <dd style={fitted(signedMoney(received.total), 2.5)} className={`${figure} text-positive`}>{signedMoney(received.total)}</dd>
            {compared("income", received.total)}
          </div>
        ) : (
          <Tile label={ahead ? "Recebido já lançado" : "Recebido"} value={signedMoney(received.total)} tone="text-positive" />
        )}
        <Tile
          label={ahead ? "Lançamentos" : "Diferença"}
          value={ahead ? String(spent.items + received.items) : formatMoney(difference(received.total, spent.total))}
          className={month ? "col-span-full" : ""}
        />
      </dl>
      {later ? (
        <div className="flex flex-col gap-1 text-meta text-muted">
          <p>Os totais contam só até hoje.</p>
          {laterTotals
            .filter((t) => t.items > 0)
            .map((t) => (
              <p key={t.kind}>
                {t.kind === "expense" ? "Ainda por vir neste período: " : "Ainda por receber neste período: "}
                <span className="font-bold whitespace-nowrap text-ink">{formatMoney(t.total)}</span> em {launched(t.items)}.
              </p>
            ))}
        </div>
      ) : null}
      <Link href="/financas/analise" className={`self-start lg:hidden ${button.text}`}>
        <Icon name="chart" size={18} />
        Análise
      </Link>
    </section>
  );
  const byCategoryBlock = (
    <Block title="Por categoria">
      {byCategory.length === 0 ? <Empty>Nenhuma despesa neste período. O que você lançar aparece aqui, somado por categoria.</Empty> : null}
      <ul className={list}>{byCategory.slice(0, few).map(categoryLine)}</ul>
      {rest.length > 0 ? (
        <div className="group">
          <p className="flex min-h-11 flex-wrap items-center gap-x-3 text-muted group-has-open:hidden">
            <span className="flex-1 basis-24">
              Outras {rest.length} categorias
              <Share part={restTotal} whole={spent.total} />
            </span>
            <span className={`shrink-0 ${lineAmount}`}>{formatMoney(restTotal)}</span>
          </p>
          <Fold label={`Ver as ${byCategory.length} categorias`}>
            <ul className={list}>{rest.map(categoryLine)}</ul>
          </Fold>
        </div>
      ) : null}
    </Block>
  );

  const byPayerBlock =
    byPayer.length > 0 ? (
      <Block title="De quem veio" count={<span className="text-[min(0.875rem,5.25vw)] whitespace-nowrap">{signedMoney(received.total)}</span>}>
        <ul className={list}>{byPayer.slice(0, firstPayers).map(payerLine)}</ul>
        {byPayer.length > firstPayers ? (
          <Fold list label={`Ver os ${named} pagadores`}>
            <ul className={list}>{byPayer.slice(firstPayers).map(payerLine)}</ul>
          </Fold>
        ) : null}
      </Block>
    ) : null;

  return (
    <>
      <PayerNames names={names} />
      <PeriodPicker path="/financas" period={period} today={today} months={months.map((m) => m.month)} keep={{ ...picked, ...choose }} />
      {ahead ? (
        <Notice kind="warning">
          {month ? "Este mês ainda não chegou. Aqui está o que já foi lançado para ele, como as parcelas." : "Este período ainda não chegou. Aqui está o que já foi lançado para ele, como as parcelas."}
        </Notice>
      ) : isPartial(period.to, complete) ? (
        <CompleteNotice until={complete} today={today} invoice={invoice} />
      ) : null}

      {month ? (
        <>
          {totalsBlock}
          {byCategoryBlock}
          {byPayerBlock}
        </>
      ) : (
        <Columns
          left={
            <>
              {totalsBlock}
              {columns ? (
                <Block title="Recebido e gasto por mês">
                  {drawn.length < touched.length ? <p className="text-meta text-muted">Os últimos {CHART_MONTHS} meses do período.</p> : null}
                  {columns.some((c) => c.received || c.spent) ? (
                    <ColumnChart
                      key={`${period.from} ${period.to}`}
                      start={Math.max(columns.findLastIndex((c) => !isAhead(c.month)), 0)}
                      months={columns.map(({ month: m }) => ({
                        month: m,
                        name: monthLabel(m),
                        open: { month: m, href: href({ mes: m, ...picked }) },
                        partial: !isAhead(m) && isPartial(monthRange(m).to, complete),
                        ahead: isAhead(m),
                      }))}
                      views={[
                        {
                          label: "Recebido e gasto",
                          series: ["Recebido", "Gasto"],
                          columns: columns.map((c) => ({ values: [c.received, c.spent], result: isAhead(c.month) ? undefined : leftOver(c.received, c.spent) })),
                          totals: [
                            ...(until.length > 0 ? [chartTotals(after.length > 0 ? "Total até hoje" : "Total", until)] : []),
                            ...(after.length > 0 ? [chartTotals("Já lançado, por vir", after)] : []),
                          ],
                        },
                      ]}
                    />
                  ) : (
                    <Empty>{ahead ? "Nada lançado para este período." : "Nada recebido nem gasto neste período, até hoje."}</Empty>
                  )}
                </Block>
              ) : null}
            </>
          }
          right={
            <>
              {byCategoryBlock}
              {byPayerBlock}
            </>
          }
        />
      )}

      <LiveSearch>
        <Block
          key={`${period.from} ${period.to}`}
          title="Lançamentos"
          opens={{
            label: active > 0 ? `Filtrar (${active})` : "Filtrar",
            wide: true,
            form: (
              <LiveForm path="/financas" submit="Filtrar" className="flex flex-col gap-3 wide:max-w-none! wide:flex-row wide:flex-wrap wide:items-center wide:[&_select]:w-auto wide:[&_select]:flex-[1_1_12.5rem]">
                {Object.entries({ ...dates, ...choose }).map(([name, value]) => (
                  <input key={name} type="hidden" name={name} value={value} />
                ))}
                <SearchField name="q" value={query ?? ""} label="Buscar na descrição ou em quem pagou" className="wide:basis-full" />
                <div className={`${pairClass} wide:contents`}>
                  <KindAndCategory kind={asked} category={category?.id ?? null} payer={payerParam(payer)} options={{ expense: options("expense"), income: options("income") }} payers={payerChoices(names, payer)} />
                </div>
                <Select live name="forma" label="Forma de pagamento" options={PAYMENT_METHODS} value={method} empty="Todas as formas" />
                <div>
                  <ClearLink href={href({ ...dates, ...choose })} />
                </div>
              </LiveForm>
            ),
          }}
        >
          <Results>
            {found.length > 0 ? (
              <Figures>
                {found.map((t) => (
                  <Figure
                    key={t.kind}
                    label={`${t.kind === "expense" ? "Gasto" : "Recebido"} ${among}, ${inPeriod(period)}${laterRows.length > 0 ? ", até hoje" : ""}`}
                    value={t.kind === "expense" ? formatMoney(t.total) : signedMoney(t.total)}
                    tone={t.kind === "expense" ? "" : "text-positive"}
                    beside={`em ${launched(t.items)}`}
                  />
                ))}
              </Figures>
            ) : null}
            {choosing || count > 0 || laterRows.length > 0 ? (
              <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-4">
                <p className="min-w-0 flex-1 basis-24 text-label text-muted">{choosing ? "Escolha os que quer mudar." : launched(count)}</p>
                <Link id={SELECT} href={href(choosing ? keep : { ...keep, [CHOOSING]: "1" })} replace={choosing} scroll={false} className={`ml-auto ${button.text}`}>
                  {choosing ? "Sair da seleção" : "Selecionar"}
                  <LinkPending />
                </Link>
              </div>
            ) : null}
            {choosing ? (
              <Selection
                key={JSON.stringify(keep)}
                at={new URLSearchParams(keep).toString()}
                rows={page.rows}
                later={laterRows}
                year={year}
                about={about}
                offer={gathered && page.rows.length > 0 ? page.rows.length : null}
                categories={{ expense: activeOf("expense"), income: activeOf("income") }}
                empty={nothing}
              />
            ) : (
              <>
                {laterRows.length > 0 ? (
                  <Fold list label={laterRows.length === 1 ? "Ver o lançamento por vir" : `Ver os ${laterRows.length} lançamentos por vir`}>
                    <Transactions rows={laterRows} year={year} later />
                  </Fold>
                ) : null}
                {page.rows.length === 0 ? nothing : <Transactions rows={page.rows} year={year} />}
              </>
            )}
            {cursor || page.next ? (
              <div className="flex justify-between">
                {cursor ? (
                  <Link href={href(keep)} className={button.text}>
                    Mais recentes
                  </Link>
                ) : (
                  <span />
                )}
                {page.next ? (
                  <Link href={href({ ...keep, ate: page.next })} className={button.text}>
                    Mais antigos
                  </Link>
                ) : null}
              </div>
            ) : null}
          </Results>
        </Block>
      </LiveSearch>
    </>
  );
}

/** The bar under a line of a list of amounts: its length against the largest of them. */
const Length = ({ value, largest }: { value: number; largest: number }) => (
  <div aria-hidden className="h-1.5 rounded-full bg-line">
    <div className="h-1.5 rounded-full bg-ink" style={{ width: `${largest > 0 ? Math.max((value / largest) * 100, 0) : 0}%` }} />
  </div>
);

/** How much of the period's spending a category is. */
function Share({ part, whole }: { part: number; whole: number }) {
  const text = shareText(part, whole);
  return text ? <span className="text-meta text-muted"> {text}</span> : null;
}

/**
 * One page of the period's transactions, newest first. `finance_list` has a limit and no offset, so a page
 * ends before its oldest day, which may be cut, and the next page starts on that day (`ate`).
 */
async function periodPage(db: SupabaseClient, f: Filters, cursor: string | null) {
  const rows = await listRows(db, { ...f, to: cursor ?? f.to }, PAGE);
  if (rows.length < PAGE) return { rows, next: null };
  const oldest = rows[rows.length - 1].occurred_on;
  const newer = rows.filter((r) => r.occurred_on > oldest);
  if (newer.length > 0) return { rows: newer, next: oldest };
  // A single day fills the page: show that day whole (up to the function's cap) and go on from the day before.
  const before = addDays(oldest, -1);
  return { rows: await listRows(db, { ...f, from: oldest, to: oldest }, 100), next: f.from && before >= f.from ? before : null };
}

/**
 * The size of a figure that stays in one line inside the `@container` it is in, whatever its length and the size of the
 * text: `most`, in rem, or as large as its room lets it be. A character of these figures takes 0.56 of their size, counted here as 0.58.
 */
const fitted = (value: string, most: number) => ({ fontSize: `min(${most}rem, ${Math.floor(1000 / (value.length * 0.58)) / 10}cqw)` });

function Tile({ label, value, tone = "", className = "" }: { label: string; value: string; tone?: string; className?: string }) {
  return (
    <div className={`@container min-w-0 rounded-card bg-white p-3 ${className}`}>
      <dt className="text-label text-muted">{label}</dt>
      <dd style={fitted(value, 1.25)} className={`font-display text-heading whitespace-nowrap ${tone}`}>
        {value}
      </dd>
    </div>
  );
}

/** The figures that a list or a chart opens with; two stand side by side where both fit. */
const Figures = ({ children }: { children: React.ReactNode }) => (
  <dl className="@container grid grid-cols-[repeat(auto-fit,minmax(min(100%,18rem),1fr))] gap-x-8 gap-y-3 pb-1">{children}</dl>
);

/** What an amount is, the amount, and `beside` it what it is made of. It is never cut: a long one is smaller where there is little room. */
function Figure({ label, value, tone = "", beside }: { label: string; value: string; tone?: string; beside: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-label text-muted">{label}</dt>
      <dd className="flex flex-wrap items-baseline gap-x-3">
        <span className={`font-display leading-[1.1] font-extrabold whitespace-nowrap ${value.length > 12 ? "text-[min(2.5rem,9.5cqw)]" : "text-[min(2.5rem,13cqw)]"} ${tone}`}>{value}</span>
        <span className="text-label text-muted">{beside}</span>
      </dd>
    </div>
  );
}

const figure = "font-display leading-[1.1] font-extrabold whitespace-nowrap";
/** An amount at the end of a line of a list: with large text it stops growing where seven figures would pass the edge. */
const lineAmount = "text-[min(1rem,6vw)]";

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

/** The dialog of one transaction; for an instalment, of that row only. */
function editTransaction(t: Transaction, categories: Category[], extra: Details | undefined): Edit & { name: string; look: "line" } {
  const options = Object.fromEntries(categoriesOf(categories, t.kind, (c) => c.name === t.category).map((c) => [c.id, c.is_active ? c.name : `${c.name} (inativa)`]));
  const current = categories.find((c) => c.kind === t.kind && c.name === t.category)?.id ?? null;
  const bank = extra?.bank ?? null;
  const banks = Object.fromEntries([...BANKS, ...(bank && !(BANKS as readonly string[]).includes(bank) ? [bank] : [])].map((b) => [b, b]));
  const imported = extra?.statement_imports;
  const about = [
    extra?.statement_text && `Na fatura: ${extra.statement_text}`,
    imported &&
      `Importado da fatura ${imported.bank} com vencimento em ${shortDate(imported.invoice_due_on)} de ${imported.invoice_due_on.slice(0, 4)}${imported.file_name ? ` (${imported.file_name})` : ""}`,
  ].filter(Boolean);
  return {
    look: "line",
    name: `Editar: ${t.description}, ${formatMoney(t.amount)}`,
    title: "Editar lançamento",
    action: updateTransaction,
    remove: { action: deleteTransaction, id: t.id },
    // A purchase in instalments is not copied by one of them, nor is a refund: the form launches only what is above zero.
    copy: t.installment_plan_id || t.installment_number || t.amount <= 0 ? undefined : `/financas/novo?copia=${t.id}`,
    about:
      about.length > 0 ? (
        <div className="flex flex-col gap-0.5 text-meta wrap-anywhere text-muted">
          {about.map((line) => (
            <p key={line}>{line}</p>
          ))}
        </div>
      ) : null,
    note: t.installment ? <p className="text-meta text-muted">Muda só esta parcela.</p> : null,
    fields: (
      <>
        <input type="hidden" name="id" value={t.id} />
        <Field label="Descrição">
          <input name="description" defaultValue={t.description} required className={inputClass} />
        </Field>
        <div className={sideClass}>
          <Field label="Valor (R$)">
            <input name="amount" inputMode="decimal" defaultValue={t.amount.toFixed(2).replace(".", ",")} required className={inputClass} />
          </Field>
          <Field label="Data">
            <input type="date" name="occurred_on" defaultValue={t.occurred_on} required className={lineClass} />
          </Field>
        </div>
        <div className={sideClass}>
          <Field label="Categoria">
            <Select name="category_id" options={options} value={current} />
          </Field>
          <Field label="Forma de pagamento">
            <Select name="payment_method" options={PAYMENT_METHODS} value={t.payment_method} empty={t.kind === "income" ? "—" : undefined} />
          </Field>
        </div>
        {t.kind === "expense" && t.payment_method === "credit_card" ? (
          <Field label="Banco do cartão">
            <Select name="bank" options={banks} value={bank} empty="—" />
          </Field>
        ) : null}
        {t.kind === "income" ? <PayerField value={t.counterparty ?? ""} /> : null}
      </>
    ),
  };
}

async function PlansView({ db, all, order, period, today }: { db: SupabaseClient; all: boolean; order: PlanOrder; period: Record<string, string>; today: string }) {
  const [rows, ahead] = await Promise.all([plans(db, null, !all), monthsAhead(db, today)]);
  const shown = orderPlans(rows, order);
  const { months } = ahead;
  const drawn = months.slice(0, CHART_AHEAD);
  const address = (of: PlanOrder, finished: boolean) => href({ ver: "parcelas", ...period, todas: finished ? "1" : null, ordem: of === "termina" ? null : of });
  return (
    <>
      <Block title="Já comprometido nos próximos meses">
        {months.length === 0 ? (
          <Empty>Nada lançado para os próximos meses. As parcelas de uma compra parcelada aparecem aqui.</Empty>
        ) : (
          <>
            <Figures>
              <Figure label="Ao todo" value={formatMoney(ahead.total)} beside={`até ${monthLabel(months[months.length - 1].month)}`} />
            </Figures>
            <ColumnChart
              key={drawn.map((m) => m.month).join()}
              start={0}
              months={drawn.map(({ month }) => ({ month, name: monthLabel(month), open: { month, href: href({ mes: month }) } }))}
              views={[
                {
                  label: "Comprometido",
                  series: ["Comprometido"],
                  columns: drawn.map((m) => ({ values: [m.total], note: aheadWords(m) })),
                  more: months.slice(CHART_AHEAD).map((m) => ({ month: m.month, name: monthLabel(m.month), values: [m.total] })),
                  totals: [{ label: "Total", values: [ahead.total] }],
                },
              ]}
            />
          </>
        )}
      </Block>
      <Block
        title="Compras parceladas"
        action={
          <Link href={address(order, !all)} className={button.text}>
            {all ? "Só em aberto" : "Ver encerradas"}
          </Link>
        }
      >
        {shown.length > 1 ? (
          <Segments stay whole label="Ordem das compras parceladas" tabs={(Object.keys(PLAN_ORDERS) as PlanOrder[]).map((o) => ({ href: address(o, all), label: PLAN_ORDERS[o], active: o === order }))} />
        ) : null}
        {shown.length === 0 ? <Empty>Nenhum parcelamento em aberto. Para criar um, lance uma compra no cartão e marque “Parcelado”.</Empty> : null}
        <Rows>
          {shown.map((p) => (
            <Row
              key={p.plan_id}
              quiet={p.remaining === 0}
              title={p.description}
              meta={
                <>
                  {paidOf(p)}
                  {p.remaining > 0 ? (
                    <>
                      {` · faltam ${p.remaining} `}
                      <span className="whitespace-nowrap">({formatMoney(p.remaining_amount)})</span>
                    </>
                  ) : (
                    " · encerrado"
                  )}
                  {` · última em ${monthLabel(p.last_on.slice(0, 7))}`}
                </>
              }
              trail={<span className="font-bold narrow:hidden">{formatMoney(p.installment_amount)}/mês</span>}
              opens={{
                look: "more",
                label: `Mais opções: ${p.description}`,
                form: (
                  <DeleteForm
                    action={deletePlan}
                    id={p.plan_id}
                    label="Apagar parcelamento"
                    also={`Apaga ${p.paid + p.remaining} ${p.paid + p.remaining === 1 ? "parcela" : "parcelas"}.`}
                    said="Parcelamento apagado."
                  />
                ),
              }}
            >
              <span className="font-bold wide:hidden">{formatMoney(p.installment_amount)}/mês</span>
            </Row>
          ))}
        </Rows>
      </Block>
    </>
  );
}

type Recurring = {
  id: string;
  name: string;
  category_id: string;
  due_day: number | null;
  amount_kind: string;
  payment_method: string;
  is_active: boolean;
  categories: { name: string } | null;
};

async function RecurringView({ db }: { db: SupabaseClient }) {
  const { data } = await db
    .from("recurring_costs")
    .select("id, name, category_id, due_day, amount_kind, payment_method, is_active, categories(name)")
    .order("is_active", { ascending: false })
    .order("due_day", { nullsFirst: false })
    .order("name");
  const rows = (data ?? []) as unknown as Recurring[];
  return (
    <Block title="Todo mês">
      {rows.length === 0 ? <Empty>Nenhuma recorrência cadastrada. Os custos que se repetem todo mês aparecem aqui.</Empty> : null}
      <Rows>
        {rows.map((r) => (
          <li key={r.id} className="flex flex-col gap-1 py-2">
            <div className={`flex justify-between gap-3 ${r.is_active ? "" : "text-muted"}`}>
              <span className="min-w-0 wrap-anywhere">
                {r.name}
                <span className="block text-meta text-muted">
                  {r.categories?.name ?? "—"} · {r.amount_kind === "fixed" ? "Valor fixo" : "Valor variável"} · {methodLabel(r.payment_method)}
                </span>
              </span>
              <span className="shrink-0 font-bold">{r.due_day ? `dia ${r.due_day}` : "no cartão"}</span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <NoticeForm
                action={setRecurringActive}
                submit={
                  <button type="submit" role="switch" aria-checked={r.is_active} aria-label={`${r.name}: ativa`} className="flex min-h-11 items-center gap-2 text-label text-muted">
                    <span className={`relative inline-block h-6 w-11 rounded-full border-2 transition-colors ${r.is_active ? "border-ink bg-ink" : "border-control bg-white"}`}>
                      <span className={`absolute top-0.5 size-4 rounded-full ${r.is_active ? "right-0.5 bg-accent" : "left-0.5 bg-control"}`} />
                    </span>
                    {r.is_active ? "Ativa" : "Inativa"}
                  </button>
                }
              >
                <input type="hidden" name="id" value={r.id} />
                <input type="hidden" name="active" value={r.is_active ? "0" : "1"} />
              </NoticeForm>
              {r.is_active ? (
                <Link href={`/financas/novo?${new URLSearchParams({ descricao: r.name, categoria: r.category_id, forma: r.payment_method })}`} className={button.text}>
                  Lançar agora
                </Link>
              ) : null}
            </div>
          </li>
        ))}
      </Rows>
    </Block>
  );
}
