import { Notice } from "@/components/notice";
import { Block, DayMonth, Empty, Row, Rows } from "@/components/block";
import { ButtonIcon, button } from "@/components/button";
import { MoneyTabs } from "../views";
import Link from "next/link";
import type { Metadata } from "next";
import type { SupabaseClient } from "@supabase/supabase-js";
import { requireSession } from "@/lib/session";
import { addDays, isDate, todayLocal } from "@/lib/time";
import {
  BANKS,
  MONEY_KINDS,
  MONEY_KIND_KEYS,
  PAYMENT_METHODS,
  PAYMENT_METHOD_KEYS,
  oneOf,
} from "@/lib/vocab";
import {
  RECORDS_COMPLETE_UNTIL,
  type Category,
  type Details,
  type Filters,
  type Period,
  type Transaction,
  byMonth,
  committed,
  details,
  difference,
  formatMoney,
  isPartial,
  leftOver,
  listRows,
  methodLabel,
  monthLabel,
  monthOf,
  monthRange,
  monthsOf,
  monthsWithRows,
  paidOf,
  periodParams,
  plans,
  readCategories,
  readPeriod,
  shareText,
  shortDate,
  signedMoney,
  sum,
  total,
  totals,
  withInstallments,
} from "@/lib/finance";
import { Columns, Page, PageHead } from "@/components/page";
import { ClearLink } from "@/components/clear-link";
import { ColumnChart } from "@/components/column-chart";
import { DeleteForm } from "@/components/delete-form";
import { Fold } from "@/components/disclosure";
import { LinkPending } from "@/components/link-pending";
import { LiveForm, LiveSearch, Results, SearchField } from "@/components/live-form";
import { NoticeForm } from "@/components/notice-form";
import { PeriodPicker } from "@/components/period-picker";
import { SubmitButton } from "@/components/submit-button";
import { Field, Select, inputClass, pairClass } from "@/components/fields";
import { deletePlan, deleteTransaction, setRecurringActive, updateTransaction } from "./actions";

export const metadata: Metadata = { title: "Finanças · My Brain" };

type Search = Promise<Record<string, string | string[] | undefined>>;

const PAGE = 40;
const CHART_MONTHS = 24;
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
      strip={
        <div className="flex flex-wrap gap-2 *:grow *:px-4">
          <Link href="/financas/importar" className={button.secondary}>
            Importar fatura
          </Link>
          <Link href="/financas/novo" className={button.primary}>
            <ButtonIcon name="plus" />
            Lançar
          </Link>
        </div>
      }
    >
      <PageHead title="Finanças">
        <div className="flex gap-3 max-lg:hidden">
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
      {view === "parcelas" ? <PlansView db={db} all={param("todas") === "1"} period={{ mes: param("mes"), inicio: param("inicio"), fim: param("fim") }} today={today} /> : null}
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
  const kind = oneOf(MONEY_KIND_KEYS, param("tipo"));
  const method = oneOf(PAYMENT_METHOD_KEYS, param("forma"));
  const category = param("categoria") || null;
  const query = param("q") || null;
  const cursor = isDate(param("ate")) && param("ate") >= period.from && param("ate") <= period.to ? param("ate") : null;
  const whole: Filters = { ...period, kind: null, category: null, method: null, query: null };
  const filters: Filters = { ...period, kind, category, method, query };
  const filtered = Boolean(kind || method || category || query);

  const touched = monthsOf(period);
  const drawn = touched.slice(-CHART_MONTHS);

  const [months, columns, categories, spent, received, byCategory, page, filteredTotals] = await Promise.all([
    monthsWithRows(db),
    touched.length > 1 ? byMonth(db, { from: drawn.length < touched.length ? monthRange(drawn[0]).from : period.from, to: period.to }) : null,
    readCategories(db),
    total(db, { ...whole, kind: "expense" }),
    total(db, { ...whole, kind: "income" }),
    totals(db, { ...whole, kind: "expense" }, "category"),
    periodPage(db, filters, cursor).then(async ({ rows, next }) => {
      const [transactions, extra] = await Promise.all([withInstallments(db, rows), details(db, rows.map((r) => r.id))]);
      return { rows: transactions, extra, next };
    }),
    filtered
      ? Promise.all((kind ? [kind] : MONEY_KIND_KEYS).map(async (k) => ({ kind: k, ...(await total(db, { ...filters, kind: k })) })))
      : Promise.resolve([]),
  ]);
  const balance = difference(received.total, spent.total);
  const largest = Math.max(...byCategory.map((c) => c.total), 0);
  const month = monthOf(period);
  const dates = periodParams(period);
  const picked = Object.fromEntries(Object.entries({ tipo: kind, forma: method, categoria: category, q: query }).filter((e): e is [string, string] => Boolean(e[1])));
  const keep = { ...dates, ...picked };
  // The last category is not worth a line that stands for it.
  const few = byCategory.length > 6 ? 5 : byCategory.length;
  const rest = byCategory.slice(few);
  const others = sum(rest.map((c) => c.total));
  const categoryLine = (c: { label: string; total: number }) => (
    <li key={c.label} className="relative py-1.5">
      <div className="flex min-h-8 flex-wrap items-center gap-x-3">
        <span className="min-w-0 flex-1 basis-24 wrap-anywhere">
          <Link href={href({ ...dates, tipo: "expense", categoria: c.label })} className="after:absolute after:inset-0">
            {c.label}
            <LinkPending />
          </Link>
          <Share part={c.total} whole={spent.total} />
        </span>
        <span className="shrink-0 font-bold">{formatMoney(c.total)}</span>
      </div>
      <div aria-hidden className="h-1.5 rounded-full bg-line">
        <div className="h-1.5 rounded-full bg-ink" style={{ width: `${largest > 0 ? Math.max((c.total / largest) * 100, 0) : 0}%` }} />
      </div>
    </li>
  );

  const active = [kind, method, category, query].filter(Boolean).length;

  return (
    <>
      <PeriodPicker path="/financas" period={period} today={today} months={months} keep={picked} />
      {isPartial(period.to) ? <Notice kind="warning">Registros completos só até {monthLabel(RECORDS_COMPLETE_UNTIL.slice(0, 7))}.</Notice> : null}

      <section aria-label="Totais do período" className="flex flex-col gap-3 rounded-block bg-surface p-4">
        <dl className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,9.5rem),1fr))] gap-3 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr]">
          <div className="max-lg:col-span-full lg:rounded-card lg:bg-white lg:p-3">
            <dt className="text-label text-muted">{month ? "Gasto no mês" : "Gasto no período"}</dt>
            <dd className="font-display text-[min(2.5rem,11vw)] leading-[1.1] font-extrabold">{formatMoney(spent.total)}</dd>
          </div>
          <Tile label="Recebido" value={signedMoney(received.total)} tone="text-positive" />
          <Tile label="Diferença" value={formatMoney(balance)} />
        </dl>
        {period.to > today ? <p className="text-meta text-muted">Os totais contam só até hoje.</p> : null}
      </section>

      {columns ? (
        <Block title="Recebido e gasto por mês">
          {drawn.length < touched.length ? <p className="text-meta text-muted">Os últimos {CHART_MONTHS} meses do período.</p> : null}
          {columns.some((c) => c.received || c.spent) ? (
            <ColumnChart
              key={`${period.from} ${period.to}`}
              start={Math.max(columns.findLastIndex((c) => c.month <= today.slice(0, 7)), 0)}
              months={columns.map(({ month: m }) => ({
                month: m,
                name: monthLabel(m),
                open: { month: m, href: href({ mes: m, ...picked }) },
                partial: isPartial(monthRange(m).to),
              }))}
              views={[
                {
                  label: "Recebido e gasto",
                  series: ["Recebido", "Gasto"],
                  columns: columns.map((c) => ({ values: [c.received, c.spent], result: leftOver(c.received, c.spent) })),
                  totals: [sum(columns.map((c) => c.received)), sum(columns.map((c) => c.spent))],
                },
              ]}
            />
          ) : (
            <Empty>Nada recebido nem gasto neste período, até hoje.</Empty>
          )}
        </Block>
      ) : null}

      <Columns
        wide="right"
        left={
          <Block title="Por categoria">
            {byCategory.length === 0 ? <Empty>Nenhuma despesa neste período. O que você lançar aparece aqui, somado por categoria.</Empty> : null}
            <ul className="flex flex-col">{byCategory.slice(0, few).map(categoryLine)}</ul>
            {rest.length > 0 ? (
              <div className="group">
                <p className="flex min-h-11 flex-wrap items-center gap-x-3 text-muted group-has-open:hidden">
                  <span className="flex-1 basis-24">
                    Outras {rest.length} categorias
                    <Share part={others} whole={spent.total} />
                  </span>
                  <span className="shrink-0">{formatMoney(others)}</span>
                </p>
                <Fold label={`Ver as ${byCategory.length} categorias`}>
                  <ul className="flex flex-col">{rest.map(categoryLine)}</ul>
                </Fold>
              </div>
            ) : null}
          </Block>
        }
        right={
          <LiveSearch>
            <Block
              key={`${period.from} ${period.to}`}
              title="Lançamentos"
              opens={{
                label: active > 0 ? `Filtrar (${active})` : "Filtrar",
                wide: true,
                form: (
                  <LiveForm path="/financas" submit="Filtrar" className="flex flex-col gap-3">
                    {Object.entries(dates).map(([name, value]) => (
                      <input key={name} type="hidden" name={name} value={value} />
                    ))}
                    <SearchField name="q" value={query ?? ""} label="Buscar na descrição" />
                    <div className={pairClass}>
                      <Select live name="tipo" label="Tipo" options={MONEY_KINDS} value={kind} empty="Despesas e receitas" />
                      <Select live name="forma" label="Forma de pagamento" options={PAYMENT_METHODS} value={method} empty="Todas as formas" />
                    </div>
                    <select name="categoria" defaultValue={category ?? ""} aria-label="Categoria" className={inputClass}>
                      <option value="">Todas as categorias</option>
                      {[...new Set(categories.map((c) => c.name))].map((name) => (
                        <option key={name} value={name}>
                          {name}
                        </option>
                      ))}
                    </select>
                    <div>
                      <ClearLink href={href(dates)} />
                    </div>
                  </LiveForm>
                ),
              }}
            >
              <Results>
                {filteredTotals.map((t) => (
                  <p key={t.kind} className="text-meta">
                    {t.kind === "expense" ? "Despesas" : "Receitas"} com estes filtros: <span className="font-bold">{formatMoney(t.total)}</span>{" "}
                    <span className="text-muted">
                      ({t.items} {t.items === 1 ? "lançamento" : "lançamentos"})
                    </span>
                  </p>
                ))}
                {page.rows.length === 0 ? (
                  <Empty>{filtered ? "Nenhum lançamento com estes filtros. Mude ou limpe os filtros." : "Nenhum lançamento neste período. Comece em “Lançar”."}</Empty>
                ) : null}
                <Rows>
                  {page.rows.map((t) => (
                    <Row
                      key={t.id}
                      lead={<DayMonth date={t.occurred_on} />}
                      title={t.description}
                      meta={[t.category, methodLabel(t.payment_method), t.installment].filter(Boolean).join(" · ")}
                      trail={
                        <span className={`font-bold whitespace-nowrap ${t.kind === "income" ? "text-positive" : ""}`}>
                          {t.kind === "income" ? signedMoney(t.amount) : formatMoney(t.amount)}
                        </span>
                      }
                      opens={{ look: "line", form: <EditTransaction t={t} categories={categories} extra={page.extra.get(t.id)} /> }}
                    />
                  ))}
                </Rows>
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
        }
      />
    </>
  );
}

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

function Tile({ label, value, tone = "" }: { label: string; value: string; tone?: string }) {
  return (
    <div className="min-w-0 rounded-card bg-white p-3 lg:flex lg:flex-col lg:justify-between">
      <dt className="text-label text-muted">{label}</dt>
      {/* Six figures do not fit half a phone at the size of five; and large text stays inside the tile. */}
      <dd className={`font-display text-heading whitespace-nowrap ${value.length > 13 ? "max-lg:text-[min(1rem,6.5vw)]" : "max-lg:text-[min(1.25rem,8vw)]"} ${tone}`}>{value}</dd>
    </div>
  );
}

function EditTransaction({
  t,
  categories,
  extra,
}: {
  t: Transaction;
  categories: Category[];
  extra: Details | undefined;
}) {
  const options = Object.fromEntries(
    categories.filter((c) => c.kind === t.kind).map((c) => [c.id, c.is_active ? c.name : `${c.name} (inativa)`]),
  );
  const current = categories.find((c) => c.kind === t.kind && c.name === t.category)?.id ?? null;
  const bank = extra?.bank ?? null;
  const banks = Object.fromEntries([...BANKS, ...(bank && !(BANKS as readonly string[]).includes(bank) ? [bank] : [])].map((b) => [b, b]));
  const imported = extra?.statement_imports;
  return (
    <div className="flex flex-col gap-4">
      {t.counterparty ? <p className="text-meta text-muted">De: {t.counterparty}</p> : null}
      {extra?.statement_text || imported ? (
        <div className="flex flex-col gap-0.5 text-meta text-muted">
          {extra?.statement_text ? <p className="break-words">Na fatura: {extra.statement_text}</p> : null}
          {imported ? (
            <p>
              Importado da fatura {imported.bank} com vencimento em {shortDate(imported.invoice_due_on)} de{" "}
              {imported.invoice_due_on.slice(0, 4)}
              {imported.file_name ? ` (${imported.file_name})` : ""}
            </p>
          ) : null}
        </div>
      ) : null}
      <NoticeForm action={updateTransaction} submit={<SubmitButton className="self-end">Salvar</SubmitButton>}>
        <input type="hidden" name="id" value={t.id} />
        <Field label="Descrição">
          <input name="description" defaultValue={t.description} required className={inputClass} />
        </Field>
        <div className={pairClass}>
          <Field label="Data">
            <input type="date" name="occurred_on" defaultValue={t.occurred_on} required className={inputClass} />
          </Field>
          <Field label="Valor (R$)">
            <input
              name="amount"
              inputMode="decimal"
              defaultValue={t.amount.toFixed(2).replace(".", ",")}
              required
              className={inputClass}
            />
          </Field>
          <Field label="Categoria">
            <Select name="category_id" options={options} value={current} />
          </Field>
          <Field label="Forma de pagamento">
            <Select
              name="payment_method"
              options={PAYMENT_METHODS}
              value={t.payment_method}
              empty={t.kind === "income" ? "—" : undefined}
            />
          </Field>
          {t.kind === "expense" && t.payment_method === "credit_card" ? (
            <Field label="Banco do cartão">
              <Select name="bank" options={banks} value={bank} empty="—" />
            </Field>
          ) : null}
        </div>
        {t.installment ? <p className="text-meta text-muted">Muda só esta parcela.</p> : null}
      </NoticeForm>
      <DeleteForm action={deleteTransaction} id={t.id} />
    </div>
  );
}

async function PlansView({ db, all, period, today }: { db: SupabaseClient; all: boolean; period: Record<string, string>; today: string }) {
  const [rows, ahead] = await Promise.all([plans(db, null, !all), committed(db, today)]);
  // Open plans end soonest first; with the finished ones, the latest to end come first.
  const shown = all ? [...rows].reverse() : rows;
  return (
    <Columns
      wide="right"
      left={
        <Block title="Já comprometido nos próximos meses">
          {ahead.length === 0 ? <Empty>Nada lançado para os próximos meses. As parcelas de uma compra parcelada aparecem aqui.</Empty> : null}
          <Rows>
            {ahead.map((m) => (
              <li key={m.label} className="flex min-h-11 items-center justify-between gap-3">
                <span className="first-letter:uppercase">{monthLabel(m.label)}</span>
                <span className="font-bold whitespace-nowrap">{formatMoney(m.total)}</span>
              </li>
            ))}
          </Rows>
        </Block>
      }
      right={
        <Block
          title="Compras parceladas"
          action={
            <Link href={href({ ver: "parcelas", ...period, todas: all ? null : "1" })} className={button.text}>
              {all ? "Só em aberto" : "Ver encerradas"}
            </Link>
          }
        >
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
                opens={{
                  look: "more",
                  label: `Mais opções: ${p.description}`,
                  form: (
                    <DeleteForm
                      action={deletePlan}
                      id={p.plan_id}
                      label="Apagar parcelamento"
                      confirmLabel={`Toque de novo: apaga ${p.paid + p.remaining} ${p.paid + p.remaining === 1 ? "parcela" : "parcelas"}`}
                      said="Parcelamento apagado."
                    />
                  ),
                }}
              >
                <span className="font-bold">{formatMoney(p.installment_amount)}/mês</span>
              </Row>
            ))}
          </Rows>
        </Block>
      }
    />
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
