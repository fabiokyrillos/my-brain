import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Block, Empty, Late, Row, Rows } from "@/components/block";
import { ColumnChart, type ChartView } from "@/components/column-chart";
import { Columns } from "@/components/columns";
import { Fold } from "@/components/disclosure";
import { Field, Select } from "@/components/fields";
import { Icon } from "@/components/icons";
import { LiveForm, LiveSearch, Results } from "@/components/live-form";
import { Unread } from "@/components/unread";
import {
  type MonthTotals,
  type Moved,
  type Category,
  type TotalRow,
  changeWords,
  comparedMonths,
  difference,
  everyMonth,
  firstMonths,
  forecast,
  formatMoney,
  isPartial,
  lastInvoice,
  leftOver,
  listOf,
  monthName,
  monthRange,
  monthSpan,
  monthsSpan,
  moreOrLess,
  percentText,
  readCategories,
  readCompleteUntil,
  sharedMonths,
  signedMoney,
  spanWords,
  sum,
  totals,
  whatMoved,
  yearRange,
} from "@/lib/finance";
import { TABS, address, listHref } from "@/lib/money-views";
import { requireSession } from "@/lib/session";
import { todayLocal } from "@/lib/time";
import { CompleteNotice } from "../complete-until";
import { figure } from "../figures";
import { MoneyPage } from "../money-page";

export const metadata: Metadata = { title: "Análise · My Brain" };

type Search = Promise<Record<string, string | string[] | undefined>>;

const readYear = (value: unknown) => (typeof value === "string" && /^(19|20|21)\d\d$/.test(value) ? Number(value) : null);
/** An amount in a sentence, never cut after "R$". */
const uncut = (text: string) => text.replaceAll("R$ ", "R$\u00a0");

export default async function AnalysisPage({ searchParams }: { searchParams: Search }) {
  const { supabase: db, timezone: tz } = await requireSession();
  const sp = await searchParams;
  const today = todayLocal(tz);
  const year = readYear(sp.ano) ?? Number(today.slice(0, 4));
  const other = readYear(sp.com) ?? year - 1;
  /** The period of the tab it was opened from: this page has no use for it, and the way back does. */
  const period = Object.fromEntries(["mes", "inicio", "fim"].flatMap((k) => (typeof sp[k] === "string" && sp[k] ? [[k, sp[k]]] : [])));
  // A year says nothing beside itself: the address, and the fields that follow it, go to the year before.
  if (other === year) redirect(address(TABS.analise, { ano: String(year), com: String(year - 1), ...period }));

  const [complete, every, categories, invoice] = await Promise.all([readCompleteUntil(db), everyMonth(db), readCategories(db), lastInvoice(db)]);
  const { count, cut } = complete === null ? { count: 0, cut: false } : comparedMonths(year, other, today, complete);
  const shared = sharedMonths(every, year, other, count);
  const monthIn = (y: number, m: number) => monthRange(`${y}-${String(m).padStart(2, "0")}`);
  // The database adds up a range: with a month missing between those compared, "Onde mudou" has no figure to show.
  const byCategory = (y: number): Promise<TotalRow[]> =>
    !shared.inARow
      ? Promise.resolve([])
      : totals(db, { from: monthIn(y, shared.months[0]).from, to: monthIn(y, shared.months[shared.months.length - 1]).to, kind: "expense", category: null, method: null, query: null }, "category");
  const [before, after] = await Promise.all([byCategory(other), byCategory(year)]);

  const years = [...new Set([...every.map((m) => Number(m.month.slice(0, 4))), year, other])].sort();
  const options = (list: number[]) => Object.fromEntries(list.map((y) => [y, String(y)]));

  return (
    <MoneyPage>
      <LiveSearch>
        <LiveForm path={TABS.analise} submit="Comparar" className="max-w-2xl">
          {Object.entries(period).map(([name, value]) => (
            <input key={name} type="hidden" name={name} value={value} />
          ))}
          <div className="grid grid-cols-2 gap-3">
            <Field label="Ano">
              <Select live name="ano" options={options(years)} value={String(year)} />
            </Field>
            <Field label="Comparar com">
              <Select live name="com" options={options(years.filter((y) => y !== year))} value={String(other)} />
            </Field>
          </div>
        </LiveForm>
        <Results className="flex flex-col gap-6">
          {complete !== null && (cut || (count === 0 && isPartial(yearRange(year).to, complete))) ? (
            <CompleteNotice until={complete} today={today} invoice={invoice}>
              {shared.months.length > 0 ? ` A comparação usa os mesmos meses dos dois anos: ${shared.months.length === 1 ? "só " : ""}${monthsSpan(shared.months).slice(3)}.` : null}
            </CompleteNotice>
          ) : null}
          {complete === null ? (
            <Unread>Não consegui ler até que mês os registros estão completos, então não comparo os anos nem faço previsão. Tente de novo.</Unread>
          ) : count === 0 ? (
            <Empty>
              Ainda não há um mês completo para comparar {year} com {other}. Escolha outro ano.
            </Empty>
          ) : (
            <Comparison every={every} year={year} other={other} count={count} shared={shared} moved={shared.inARow ? whatMoved(before, after) : null} categories={categories} today={today} complete={complete} />
          )}
        </Results>
      </LiveSearch>
    </MoneyPage>
  );
}

/** `count`: the months that could be compared; `shared`: those of them that have records in both years, which are the ones that are. `moved`: null when there is no figure of them by category. */
function Comparison({ every, year, other, count, shared, moved, categories, today, complete }: {
  every: MonthTotals[];
  year: number;
  other: number;
  count: number;
  shared: ReturnType<typeof sharedMonths>;
  moved: Moved[] | null;
  categories: Category[];
  today: string;
  complete: string;
}) {
  const whole = [firstMonths(every, year, count), firstMonths(every, other, count)];
  // With no month in both, each year stands by itself, and nothing is compared.
  const any = shared.months.length > 0;
  const [now, then] = any ? whole.map((months) => shared.months.map((m) => months[m - 1])) : whole;
  const of = (months: MonthTotals[]) => ({
    received: sum(months.map((m) => m.received)),
    spent: sum(months.map((m) => m.spent)),
    any: months.some((m) => every.includes(m)),
  });
  const [a, b] = [of(now), of(then)];
  const span = any ? monthsSpan(shared.months) : monthSpan(count);
  // Months without a row are not months in which nothing was spent.
  const nothing = !a.any ? year : !b.any ? other : null;
  const empty = ([[other, whole[1]], [year, whole[0]]] as const).flatMap(([y, months]) => {
    const names = months.filter((m) => !every.includes(m)).map((m) => monthName(m.month));
    return names.length > 0 ? [`Sem lançamentos em ${y}: ${listOf(names)}.`] : [];
  });
  if (any && empty.length > 0) empty.push("Esses meses ficam fora da comparação.");
  const missing = nothing
    ? `Nenhum lançamento em ${nothing}, ${span}: não há o que comparar.`
    : any
      ? null
      : `Nenhum mês tem lançamentos em ${other} e em ${year}, ${span}: não há o que comparar.`;

  return (
    <Columns
      wide="right"
      mixed
      left={
        <>
          <div className="narrow:order-1">
            <Answer year={year} other={other} span={span} now={a} then={b} missing={missing} empty={empty} any={a.any} />
          </div>
          <div className="narrow:order-4">
            <Forecast every={every} today={today} complete={complete} />
          </div>
        </>
      }
      right={
        <>
          <div className="narrow:order-2">
            <Block title={`Mês a mês, ${span}`}>
              {a.any || b.any ? <Months every={every} now={now} then={then} year={year} other={other} /> : <Empty>Nenhum lançamento nestes meses.</Empty>}
            </Block>
          </div>
          <div className="narrow:order-3">
            <Block title={`Onde mudou, ${span}`}>{missing ? <Empty>{missing}</Empty> : moved === null ? <Empty>Os meses comparados não são seguidos, e ainda não sei somar as categorias só deles.</Empty> : <Changes moved={moved} year={year} categories={categories} />}</Block>
          </div>
        </>
      }
    />
  );
}

/** An amount at the end of a row, beside a mark or an arrow, and those of the line under its name: with large text they stop growing where they would pass the edge. */
const trailing = "fit-body/5.2 font-semibold whitespace-nowrap";
const under = (text: string) => <span className="fit-meta/5.5">{uncut(text)}</span>;

type Sums = { received: number; spent: number };

function Answer({ year, other, span, now, then, missing, empty, any }: { year: number; other: number; span: string; now: Sums; then: Sums; missing: string | null; empty: string[]; any: boolean }) {
  const [left, before] = [leftOver(now.received, now.spent), leftOver(then.received, then.spent)];
  const inThat = `(${left.missing || before.missing ? `${before.label.toLowerCase()} ` : ""}${before.text})`;
  const compared = moreOrLess(before.value, left.value);
  return (
    <section aria-label="Quanto sobrou" className="@container flex flex-col gap-2 rounded-card raised p-4">
      {any ? (
        <>
          <h2 className="text-label text-muted">
            {left.label} em {year}, {span}
          </h2>
          {/* As large as its line lets it be, beside the mark. */}
          <p style={{ fontSize: `min(2rem, (100cqw - 2.25rem) / ${left.text.length * 0.58 + 0.6})` }} className={`flex items-center gap-2 ${figure} ${left.missing ? "text-danger" : left.value > 0 ? "text-positive" : ""}`}>
            {left.missing ? <Icon name="danger" size={28} stroke={2.4} /> : null}
            {left.missing ? left.text : signedMoney(left.value)}
          </p>
        </>
      ) : null}
      <p className="fit-in-body/10">{missing ?? uncut(compared === "igual" ? `O mesmo que em ${other} ${inThat}.` : `${compared} que em ${other} ${inThat}.`)}</p>
      {missing ? null : empty.map((line) => <p key={line} className="text-meta text-muted">{line}</p>)}
      {any ? (
        <Rows>
          {([["Recebido", then.received, now.received], ["Gasto", then.spent, now.spent]] as const).map(([name, from, to]) => (
            <Row
              key={name}
              title={name}
              meta={missing ? undefined : under([`${other}: ${formatMoney(from)}`, changeWords(from, to)].filter(Boolean).join(" · "))}
              trail={<span className={trailing}>{formatMoney(to)}</span>}
            />
          ))}
        </Rows>
      ) : null}
    </section>
  );
}

function Months({ every, now, then, year, other }: { every: MonthTotals[]; now: MonthTotals[]; then: MonthTotals[]; year: number; other: number }) {
  const without = (i: number) => ([[then[i], other], [now[i], year]] as const).filter(([m]) => !every.includes(m)).map(([, y]) => String(y));
  const told = (i: number, of: (m: MonthTotals) => number) => (without(i).length > 0 ? `sem lançamentos em ${listOf(without(i))}` : moreOrLess(of(then[i]), of(now[i])));
  const view = (label: string, of: (m: MonthTotals) => number, signed = false): ChartView => ({
    label,
    signed,
    series: [String(other), String(year)],
    columns: now.map((m, i) => ({ values: [of(then[i]), of(m)], result: { label: "Diferença", text: told(i, of) } })),
    totals: [{ label: "Total", values: [sum(then.map(of)), sum(now.map(of))] }],
  });
  return (
    <ColumnChart
      key={`${year} ${other}`}
      months={now.map(({ month }) => ({ month, name: monthName(month), open: { month, href: `${TABS.mes}?mes=${month}` } }))}
      views={[view("Gasto", (m) => m.spent), view("Recebido", (m) => m.received), view("Sobra", (m) => difference(m.received, m.spent), true)]}
    />
  );
}

/** Each row opens its category in "Lançamentos", month by month in that year. */
function Changes({ moved, year, categories }: { moved: Moved[]; year: number; categories: Category[] }) {
  if (moved.length === 0) return <Empty>Nenhuma despesa nestes meses, nos dois anos.</Empty>;
  const few = moved.length > 6 ? 5 : moved.length;
  const row = (m: Moved) => (
    <Row
      key={m.label}
      title={m.label}
      href={listHref(yearRange(year), { kind: "expense", category: categories.find((c) => c.kind === "expense" && c.name === m.label) }, "meses")}
      meta={under(`${formatMoney(m.before ?? 0)} → ${formatMoney(m.after ?? 0)}`)}
      trail={
        <span className="flex flex-col items-end">
          <span className={`flex items-center gap-1 ${trailing}`}>
            {signedMoney(m.value)}
            <Icon name="right" size={18} className="text-muted" />
          </span>
          <span className="flex items-center gap-1 text-meta text-muted">
            {m.value === 0 || (m.percent === null && m.before !== null) ? null : <Icon name="up" size={14} stroke={2.4} className={m.value < 0 ? "rotate-180" : ""} />}
            {m.before === null ? (
              "novo"
            ) : m.after === null ? (
              `sem gasto em ${year}`
            ) : m.value === 0 ? (
              "igual"
            ) : m.percent !== null ? (
              <>
                <span className="sr-only">{m.value > 0 ? "subiu " : "caiu "}</span>
                {percentText(m.percent)}
              </>
            ) : null}
          </span>
        </span>
      }
    />
  );
  return (
    <>
      <Rows>{moved.slice(0, few).map(row)}</Rows>
      {moved.length > few ? (
        <Fold list rest label={`Ver as ${moved.length} categorias`}>
          <Rows>{moved.slice(few).map(row)}</Rows>
        </Fold>
      ) : null}
    </>
  );
}

const COUNTS = ["", "", "", "três", "quatro", "cinco", "seis"];

/** An estimate from the past, and written as one: never what will happen, nor when. */
function Forecast({ every, today, complete }: { every: MonthTotals[]; today: string; complete: string }) {
  const f = forecast(every, today, complete);
  const amount = (value: number) => <span className={`${trailing} text-forecast`}>{formatMoney(value)}</span>;
  const signed = (value: number) =>
    value < 0 ? (
      <span className={trailing}>
        <Late>{formatMoney(value)}</Late>
      </span>
    ) : (
      <span className={`${trailing} text-forecast`}>{signedMoney(value)}</span>
    );
  return (
    <Block title="Previsão" foreseen={f !== null}>
      {f ? (
        <>
          <p>
            Se os próximos meses repetirem os {f.months.length} últimos meses completos ({spanWords(f.months)}).
          </p>
          <Rows>
            <Row title="Recebido por mês" trail={amount(f.received)} />
            <Row title="Gasto por mês" meta={under(`Entre ${formatMoney(f.lowest)} e ${formatMoney(f.highest)}`)} trail={amount(f.spent)} />
            <Row title="Sobra por mês" trail={signed(f.left)} />
            <Row title="Em 12 meses" meta={f.year < 0 ? "Falta, nesse ritmo" : "Sobra, nesse ritmo"} trail={signed(f.year)} />
          </Rows>
          <p className="text-meta text-muted">
            Valor do meio dos {COUNTS[f.months.length]} meses, não a média: um mês fora da curva pesa menos. Fica mais fiel com os meses seguintes lançados.
          </p>
        </>
      ) : (
        <Empty>Ainda não há meses completos suficientes para uma estimativa. São precisos três.</Empty>
      )}
    </Block>
  );
}
