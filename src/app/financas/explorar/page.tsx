import type { Metadata } from "next";
import { BackLink } from "@/components/back-link";
import { Block, Empty } from "@/components/block";
import { ColumnChart } from "@/components/column-chart";
import { Columns } from "@/components/columns";
import { Disclosure, Fold } from "@/components/disclosure";
import { Select, pairClass } from "@/components/fields";
import { LiveForm, LiveSearch, Results, SearchField } from "@/components/live-form";
import { Notice } from "@/components/notice";
import { Page, PageHead } from "@/components/page";
import { PeriodPicker } from "@/components/period-picker";
import { MANY, launched, thousands } from "@/lib/bulk";
import { EXPLORE, type Explored, chipsOf, countedMonths, emptyWords, everyExplored, exploredParams, monthId, readExplored } from "@/lib/explore";
import {
  type Filters,
  NO_PAYER,
  type TotalRow,
  categoriesOf,
  details,
  everyMonth,
  formatMoney,
  inPeriod,
  inactiveIn,
  isPartial,
  lastInvoice,
  lastTwelve,
  monthLabel,
  monthRange,
  payerChoices,
  payerNames,
  payerParam,
  payersLast,
  periodParams,
  readCategories,
  readCompleteUntil,
  readPeriod,
  signedMoney,
  total,
  totals,
  withInstallments,
} from "@/lib/finance";
import { requireSession } from "@/lib/session";
import { counted } from "@/lib/text";
import { addDays, todayLocal } from "@/lib/time";
import { type MoneyKind, PAYMENT_METHODS } from "@/lib/vocab";
import { AmountRow } from "../amount-row";
import { CompleteNotice } from "../complete-until";
import { Figure, Figures } from "../figures";
import { gather } from "../filters";
import { filterForm } from "../filter-form";
import { KindAndCategory } from "../kind-category";
import { PayerNames } from "../payer-field";
import { Chosen } from "./chosen";
import { MonthList } from "./list";

export const metadata: Metadata = { title: "Explorar · My Brain" };

type Search = Promise<Record<string, string | string[] | undefined>>;

const CHART_MONTHS = 24;
const FIRST = 5;
const AT_MOST = 50;

export default async function ExplorePage({ searchParams }: { searchParams: Search }) {
  const { supabase: db, timezone: tz } = await requireSession();
  const sp = await searchParams;
  // A description is looked for as it is written, its spaces too.
  const param = (k: string) => (typeof sp[k] === "string" ? (k === "descricao" ? sp[k] : sp[k].trim()) : "");
  const today = todayLocal(tz);
  const period = readPeriod(param, today, lastTwelve(today));
  /** The page tells what was launched until today, never what is still to come. */
  const until = period.to < today ? period.to : today;

  const [categories, kept, complete, invoice, every, names] = await Promise.all([readCategories(db), inactiveIn(db, period), readCompleteUntil(db), lastInvoice(db), everyMonth(db), payerNames(db)]);
  const explored = readExplored(param, categories);
  const { kind, payer, description, category, method, query } = explored;
  const income = kind === "income";
  const filters: Filters & { to: string } = { from: period.from, to: until, kind, category: category?.name ?? null, method, query, payer, description };
  const none: TotalRow[] = [];

  const [all, later, byMonth, byPayer, byCategory, byDescription, list] = await Promise.all([
    total(db, filters),
    period.from <= today && period.to > today ? total(db, { ...filters, from: addDays(today, 1), to: period.to, includeFuture: true }) : null,
    totals(db, filters, "month"),
    income && payer === null ? totals(db, filters, "counterparty") : none,
    !income && !category ? totals(db, filters, "category") : none,
    description === null ? totals(db, filters, "description") : none,
    gather(db, filters).then(async ({ rows, short }) => {
      const some = rows.slice(0, MANY);
      const [transactions, extra] = await Promise.all([withInstallments(db, some), details(db, some.map((r) => r.id))]);
      return { rows: transactions, extra: Object.fromEntries(extra), short };
    }),
  ]);

  const dates = periodParams(period);
  const address = (params: Record<string, string>, of = dates) => `${EXPLORE}?${new URLSearchParams({ ...params, ...of })}`;
  const to = (more: Partial<Explored>) => address(exploredParams({ ...explored, ...more }));
  const chips = chipsOf(explored);
  const options = (k: MoneyKind) =>
    categoriesOf(categories, k, (c) => kept.has(c.id) || c.id === category?.id).map((c) => ({ id: c.id, name: c.is_active ? c.name : `${c.name} (inativa)` }));

  const money = income ? signedMoney : formatMoney;
  const tone = income ? "text-positive" : "";
  const done = income ? "Recebido" : "Gasto";
  const among = chips.length === 0 ? "" : query && chips.length === 1 ? " com esta busca," : " com estes filtros,";
  const months = countedMonths(byMonth, until);
  const nothing = emptyWords(months, today.slice(0, 7));

  // Every month of the period up to today: the last ones in the chart, the ones before them only in its table.
  const table = everyExplored(byMonth, { from: period.from, to: until });
  const drawn = table.slice(-CHART_MONTHS);
  const listed = new Set(list.rows.map((t) => t.occurred_on.slice(0, 7)));
  const inTable = (m: (typeof table)[number]) => ({ month: m.month, name: m.name, values: [m.total], items: m.items });
  const start = drawn.findLastIndex((m) => m.items > 0);

  /** One way to narrow what is shown: a row for each payer, description or category, which adds it to the filters. */
  const narrowing = (title: string, rows: TotalRow[], ofAll: string, line: (label: string) => Partial<Explored>) => {
    // The incomes with no payer stay last, however many payers there are.
    const [named, nobody] = [rows.filter((r) => r.label), rows.filter((r) => !r.label)];
    const shown = [...named.slice(0, AT_MOST), ...nobody];
    const largest = Math.max(...rows.map((r) => r.total), 0);
    const row = (r: TotalRow) => (
      <AmountRow key={r.label} name={r.label || NO_PAYER} href={to(line(r.label))} amount={money(r.total)} tone={tone} value={r.total} largest={largest} under={launched(r.items)} />
    );
    return rows.length < 2 ? null : (
      <Block key={title} title={title}>
        <ul>{shown.slice(0, FIRST).map(row)}</ul>
        {shown.length > FIRST ? (
          <Fold list label={`Ver ${ofAll.replace("N", thousands(named.length))}`}>
            <ul>{shown.slice(FIRST).map(row)}</ul>
            {named.length > AT_MOST ? <p className="pt-2 text-meta text-muted">e mais {thousands(named.length - AT_MOST)}</p> : null}
          </Fold>
        ) : null}
      </Block>
    );
  };
  const blocks = [
    narrowing("De quem veio", payersLast(byPayer), "os N pagadores", (label) => ({ payer: label })),
    narrowing("Por categoria", byCategory, "as N categorias", (label) => ({ category: categories.find((c) => c.kind === kind && c.name === label) ?? null })),
    narrowing("Por descrição", byDescription, "as N descrições", (label) => ({ description: label })),
  ].filter(Boolean);

  return (
    <Page>
      <PageHead title="Explorar" back={<BackLink href="/financas">Finanças</BackLink>} />
      <PayerNames names={names} />
      <LiveSearch>
        <Disclosure head={<Chosen kind={income ? "Receitas" : "Despesas"} chips={chips.map((c) => ({ label: c.label, href: address(c.without) }))} />} label="Mudar" look="text">
          <LiveForm path={EXPLORE} submit="Filtrar" className={filterForm}>
            {Object.entries({ ...dates, ...(description ? { descricao: description } : {}) }).map(([name, value]) => (
              <input key={name} type="hidden" name={name} value={value} />
            ))}
            <div className={`${pairClass} wide:contents`}>
              <KindAndCategory one kind={kind} category={category?.id ?? null} payer={payerParam(payer)} options={{ expense: options("expense"), income: options("income") }} payers={payerChoices(names, payer)} />
            </div>
            <Select live name="forma" label="Forma de pagamento" options={PAYMENT_METHODS} value={method} empty="Todas as formas" />
            <SearchField name="q" value={query ?? ""} label="Buscar na descrição ou em quem pagou" className="wide:basis-full" />
          </LiveForm>
        </Disclosure>
        <PeriodPicker path={EXPLORE} period={period} today={today} months={every.map((m) => m.month)} keep={exploredParams(explored)} />
        <Results className="flex flex-col gap-6">
          {isPartial(period.to, complete) ? <CompleteNotice until={complete} today={today} invoice={invoice} /> : null}
          {all.items === 0 ? (
            <Empty>Nada com estes filtros neste período. Mude os filtros ou o período.</Empty>
          ) : (
            <>
              <Columns
                left={
                  <>
                    <section aria-label="Total" className="flex flex-col gap-3 rounded-block bg-surface p-4">
                      <Figures>
                        <Figure
                          label={`${done}${among} ${inPeriod(period)}${later?.items ? ", até hoje" : ""}`}
                          value={money(all.total)}
                          tone={tone}
                          beside={`em ${launched(all.items)} · ${months.months.length - months.empty.length} de ${counted(months.months.length, "mês", "meses")}`}
                        />
                      </Figures>
                      {nothing ? <Notice kind="warning">{nothing}</Notice> : null}
                    </section>
                    <Block title="Mês a mês">
                      {drawn.length < table.length ? <p className="text-meta text-muted">Os últimos {CHART_MONTHS} meses do período.</p> : null}
                      <ColumnChart
                        key={to({})}
                        start={start < 0 ? undefined : start}
                        months={drawn.map((m) => ({
                          month: m.month,
                          name: m.name,
                          empty: m.items === 0,
                          partial: isPartial(monthRange(m.month).to, complete),
                          open: m.items === 0 ? undefined : { month: m.month, label: `Ver ${m.name} na lista`, href: listed.has(m.month) ? `#${monthId(m.month)}` : address(exploredParams(explored), { mes: m.month }) },
                        }))}
                        views={[
                          {
                            label: done,
                            series: [done],
                            columns: drawn.map((m) => ({ values: [m.total], items: m.items, note: m.items > 0 ? `em ${launched(m.items)}` : undefined })),
                            before: table.slice(0, -CHART_MONTHS).map(inTable),
                            totals: [{ label: "Total", values: [all.total], items: all.items }],
                          },
                        ]}
                      />
                    </Block>
                  </>
                }
                right={blocks.length > 0 ? blocks : null}
              />
              <Block title="Lançamentos" count={launched(all.items)}>
                {list.short ? <p className="text-label text-muted">Não consegui reunir todos os lançamentos. Diminua o período ou busque algo.</p> : null}
                {!list.short && all.items > MANY ? (
                  <p className="text-label text-muted">
                    Mostrando os {MANY} mais recentes de {thousands(all.items)}. Escolha um período menor ou outro filtro.
                  </p>
                ) : null}
                <MonthList
                  months={[...table]
                    .reverse()
                    .filter((m) => listed.has(m.month))
                    .map((m) => ({ month: m.month, title: `${monthLabel(m.month)} · ${thousands(m.items)}`, rows: list.rows.filter((t) => t.occurred_on.startsWith(m.month)) }))}
                  extra={list.extra}
                  categories={categories}
                  payer={payer === null}
                />
              </Block>
            </>
          )}
        </Results>
      </LiveSearch>
    </Page>
  );
}
