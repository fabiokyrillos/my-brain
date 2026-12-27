import type { Metadata } from "next";
import { Select, pairClass } from "@/components/fields";
import { Figures, cameIn } from "@/components/figure";
import { LiveForm, LiveSearch, Results, SearchBar } from "@/components/live-form";
import { Part, early } from "@/components/part";
import { PeriodPicker } from "@/components/period-picker";
import { ChartShape, DaysShape, PartShapes, RowsShape, TableShape } from "@/components/shapes";
import { Segments } from "@/components/tabs";
import { launched, thousands } from "@/lib/bulk";
import {
  categoriesOf,
  everyMonth,
  formatMoney,
  inPeriod,
  inactiveIn,
  lastInvoice,
  payerChoices,
  payerNames,
  payerParam,
  periodParams,
  readCategories,
  readCompleteUntil,
  signedMoney,
  totals as totalsBy,
} from "@/lib/finance";
import { FILTERS, LIST, VIEWS, type View, address, askedParams, chipsOf, countedMonths, groupsOf, listHref, orderParams, passedWords } from "@/lib/money-views";
import { requireSession } from "@/lib/session";
import { counted } from "@/lib/text";
import { todayLocal } from "@/lib/time";
import { LIST_ORDERS, type MoneyKind, PAYMENT_METHODS } from "@/lib/vocab";
import { eachKind, readFilters } from "../filters";
import { KindAndCategory } from "../kind-category";
import { MoneyPage } from "../money-page";
import { PayerNames } from "../payer-field";
import { PeriodNotice, periodMark } from "../period-notice";
import { Chosen } from "./chosen";
import { GroupsView } from "./groups";
import { ListView } from "./list";
import { MonthsView } from "./months";
import { OrderField } from "./order-field";
import { TotalsLine } from "./totals-line";

export const metadata: Metadata = { title: "Lançamentos · My Brain" };

const WAITING: Record<View, React.ReactNode> = {
  lista: (
    <>
      <TableShape rows={14} />
      <DaysShape rows={6} />
    </>
  ),
  meses: <ChartShape />,
  grupos: <RowsShape rows={6} bars amount />,
};

type Search = Promise<Record<string, string | string[] | undefined>>;

/** "Lançamentos": the one place of Finanças with a search, filters and a list. What they let through is seen in three ways. */
export default async function TransactionsPage({ searchParams }: { searchParams: Search }) {
  const { supabase: db, timezone: tz } = await requireSession();
  const sp = await searchParams;
  const param = (k: string) => (typeof sp[k] === "string" ? sp[k] : "");
  const today = todayLocal(tz);
  const categories = await readCategories(db);
  const { view, by, period, chosen, state, asked, order, kind, filters, later } = readFilters(param, today, categories);
  /** The list is there to choose from: whole, with no pages and no dialogs. */
  const choosing = view === "lista" && param("selecao") === "1";

  /** What stays when a filter changes: the view, what it groups by, the order of the list, and that it is there to choose from. */
  const stays: Record<string, string> = { ...(view === "lista" ? {} : { visao: view }), ...(view === "grupos" && by !== groupsOf(asked)[0] ? { por: by } : {}), ...orderParams(order), ...(choosing ? { selecao: "1" } : {}) };
  const chips = chipsOf(asked);
  // The kind alone is said by "Gasto" or "Recebido".
  const others = chips.filter((c) => c.of !== "kind").length;
  const long = period.from.slice(0, 7) !== period.to.slice(0, 7);
  const among = others > 0 ? "com estes filtros" : asked.query ? "com esta busca" : "";

  const figures = eachKind(db, filters);
  const completeUntil = readCompleteUntil(db);
  // The months of what is of one kind: how many have something, and the columns of "Mês a mês".
  const ofKind = kind && (long || view === "meses") ? totalsBy(db, filters, "month") : Promise.resolve([]);
  const views: Record<View, () => Promise<React.ReactNode>> = {
    lista: () => ListView({
      db,
      categories,
      filters: { ...filters, ...period },
      later,
      count: figures.then((all) => all.reduce((n, t) => n + t.items, 0)),
      choosing,
      order,
      ate: param("ate"),
      pagina: param("pagina"),
      today,
      among: among || (kind ? "com estes filtros" : ""),
      year: period.from.slice(0, 4) === period.to.slice(0, 4) ? undefined : today.slice(0, 4),
      keep: { ...periodParams(chosen), ...askedParams(asked) },
    }),
    meses: async () => MonthsView({ db, asked, kind, filters, rows: await ofKind, period, order, today, complete: await completeUntil, among: among !== "" }),
    grupos: () => GroupsView({ db, asked, kind, filters, by, period, order, categories, among: among !== "" }),
  };
  const shown = early(views[view]());
  const [kept, complete, invoice, months, names, totals, still, inMonths] = await Promise.all([
    inactiveIn(db, period),
    completeUntil,
    lastInvoice(db),
    everyMonth(db),
    payerNames(db),
    figures,
    later ? eachKind(db, { ...filters, ...later }) : [],
    ofKind,
  ]);

  const options = (k: MoneyKind) =>
    categoriesOf(categories, k, (c) => kept.has(c.id) || c.id === asked.category?.id).map((c) => ({ id: c.id, name: c.is_active ? c.name : `${c.name} (inativa)`, subcategories: c.subcategories }));
  const until = still.some((t) => t.items > 0) ? ", até hoje" : "";
  const { months: whole, empty } = countedMonths(inMonths, period.to < today ? period.to : today);
  const inHowMany = long && state !== "ahead" && whole.length > 0 ? ` · ${whole.length - empty.length} de ${counted(whole.length, "mês", "meses")}` : "";
  const offered = (Object.keys(VIEWS) as View[]).filter((v) => v !== "grupos" || groupsOf(asked).length > 0);

  const said = totals
    // With no kind chosen, one that has nothing until today says nothing.
    .filter((t) => kind || t.items > 0)
    .map((t) => ({
      name: [t.kind === "expense" ? "Gasto" : "Recebido", state === "ahead" && "já lançado"].filter(Boolean).join(" "),
      among: among ? ` ${among},` : "",
      value: t.kind === "expense" ? formatMoney(t.total) : signedMoney(t.total),
      tone: t.kind === "expense" ? "" : cameIn(t.total),
      note: t.items === 0 ? "nenhum lançamento" : `em ${launched(t.items)}${inHowMany}`,
      short: t.items === 0 ? "nenhum lançamento" : `em ${thousands(t.items)}${inHowMany}`,
    }))
    .map(({ name, among, ...t }) => ({ ...t, name, label: `${name}${among} ${inPeriod(period)}${until}` }));
  const all = totals.reduce((n, t) => n + t.items, 0);
  /** Another view, with the same filters. On a computer they stand in the row of the search. */
  const ways = offered.map((v) => ({ href: listHref(chosen, asked, v, { order }), label: VIEWS[v], active: v === view }));
  /** On a phone the order of the list is chosen among the filters, and is one more chip; to choose from, the list has it over it. */
  const sorted = view === "lista" && !choosing;

  const picker = {
    path: LIST,
    period,
    today,
    months: months.map((m) => m.month),
    twelve: view === "meses",
    mark: periodMark({ period, until: complete, today, invoice }),
    keep: { ...askedParams(asked), ...stays },
  };

  return (
    <MoneyPage choosing={choosing} passed={passedWords(period, today)} period={<PeriodPicker bar {...picker} />}>
      <PayerNames names={names} />
      <LiveSearch>
        <div className="phone:contents desk:flex desk:flex-wrap desk:items-center desk:gap-x-6 desk:gap-y-2">
          <LiveForm path={LIST} name={FILTERS} submit="Filtrar" className="phone:-mt-3 desk:min-w-0 desk:flex-1 desk:basis-72">
            {Object.entries({ ...periodParams(chosen), ...(asked.description ? { descricao: asked.description } : {}), ...stays })
              // The order is said by its own field, which is among the filters.
              .filter(([name]) => !sorted || name !== "ordem")
              .map(([name, value]) => (
                <input key={name} type="hidden" name={name} value={value} />
              ))}
            <SearchBar value={asked.query ?? ""} label="Buscar na descrição ou em quem pagou" inside="Buscar descrição ou quem pagou" words="Buscar descrição ou pagador" active={chips.length}>
              {sorted ? <OrderField order={order} /> : null}
              <div className={pairClass}>
                <KindAndCategory kind={asked.kind} category={asked.category?.id ?? null} subcategory={asked.subcategory?.id ?? null} payer={payerParam(asked.payer)} options={{ expense: options("expense"), income: options("income") }} payers={payerChoices(names, asked.payer)} />
                <Select live name="forma" label="Forma de pagamento" options={PAYMENT_METHODS} value={asked.method} empty="Todas as formas" />
              </div>
            </SearchBar>
          </LiveForm>
          <div className="phone:hidden">
            <Segments stay low label="Como ver" tabs={ways} />
          </div>
        </div>
        <PeriodPicker
          {...picker}
          note={
            all > 0 || until ? (
              <>
                {until ? "até hoje · " : ""}
                <span className="whitespace-nowrap">{launched(all)}</span>
              </>
            ) : null
          }
          beside={
            <Chosen
              order={sorted && order !== "newest" ? { label: LIST_ORDERS[order], href: address(LIST, { ...periodParams(chosen), ...askedParams(asked), ...stays, ordem: "" }) } : null}
              chips={chips.map((c) => ({ of: c.of, label: c.label, href: address(LIST, { ...periodParams(chosen), ...askedParams(c.without), ...stays }) }))}
              clear={chips.length > 0 || asked.query ? address(LIST, { ...periodParams(chosen), ...stays }) : null}
            />
          }
        />
        <Results className={`flex flex-col gap-section ${view === "lista" ? "phone:gap-3" : ""}`}>
          <div className="flex flex-col gap-section phone:-mt-3 phone:gap-3">
            <PeriodNotice period={period} until={complete} today={today} invoice={invoice} />
            {said.length > 0 ? (
              <section aria-label="Total" className="desk:hidden">
                <Figures size="m" figures={said.map(({ name, label, value, tone, note }) => ({ label: name, said: `${label}, ${note}`, value, tone }))} />
              </section>
            ) : null}
            {all > 0 || until || kind ? <TotalsLine figures={said} count={[[launched(all), among].filter(Boolean).join(" "), until.replace(", ", "")].filter(Boolean).join(", ")} beside={view === "lista" && !choosing && until !== ""} /> : null}
            <div className="desk:hidden">
              <Segments stay low label="Como ver" tabs={ways} />
            </div>
          </div>
          <Part what="Não consegui ler os lançamentos agora." safe="Eles estão guardados." waiting={<PartShapes>{WAITING[view]}</PartShapes>} read={shown}>
            {(seen) => seen}
          </Part>
        </Results>
      </LiveSearch>
    </MoneyPage>
  );
}
