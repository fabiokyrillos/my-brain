import type { Metadata } from "next";
import Link from "next/link";
import { button } from "@/components/button";
import { ClearLink } from "@/components/clear-link";
import { Select, pairClass } from "@/components/fields";
import { LiveForm, LiveSearch, Results, SearchBar } from "@/components/live-form";
import { PeriodPicker } from "@/components/period-picker";
import { launched } from "@/lib/bulk";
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
} from "@/lib/finance";
import { exploreHref } from "@/lib/explore";
import { LIST, address, askedParams, chipsOf } from "@/lib/money-views";
import { requireSession } from "@/lib/session";
import { todayLocal } from "@/lib/time";
import { type MoneyKind, PAYMENT_METHODS } from "@/lib/vocab";
import { Totals } from "../figures";
import { eachKind, readFilters } from "../filters";
import { KindAndCategory } from "../kind-category";
import { MoneyPage } from "../money-page";
import { PayerNames } from "../payer-field";
import { PeriodNotice } from "../period-notice";
import { Chosen } from "./chosen";
import { ListView } from "./list";

export const metadata: Metadata = { title: "Lançamentos · My Brain" };

type Search = Promise<Record<string, string | string[] | undefined>>;

/** "Lançamentos": the one place of Finanças with a search, filters and a list. */
export default async function TransactionsPage({ searchParams }: { searchParams: Search }) {
  const { supabase: db, timezone: tz } = await requireSession();
  const sp = await searchParams;
  const param = (k: string) => (typeof sp[k] === "string" ? sp[k] : "");
  const today = todayLocal(tz);
  const categories = await readCategories(db);
  const { period, state, asked, kind, filters, later } = readFilters(param, today, categories);
  /** The list is there to choose from: whole, with no pages and no dialogs. */
  const choosing = param("selecao") === "1";

  const keep = { ...periodParams(period), ...askedParams(asked) };
  const choose: Record<string, string> = choosing ? { selecao: "1" } : {};
  const chips = chipsOf(asked);
  // The kind alone is said by "Gasto" or "Recebido".
  const others = chips.filter((c) => c.of !== "kind").length;
  const among = others > 0 ? "com estes filtros" : asked.query ? "com esta busca" : "";

  const figures = eachKind(db, filters);
  const [kept, complete, invoice, months, names, totals, still, list] = await Promise.all([
    inactiveIn(db, period),
    readCompleteUntil(db),
    lastInvoice(db),
    everyMonth(db),
    payerNames(db),
    figures,
    later ? eachKind(db, { ...filters, ...later }) : [],
    ListView({
      db,
      categories,
      filters: { ...filters, ...period },
      later,
      count: figures.then((all) => all.reduce((n, t) => n + t.items, 0)),
      choosing,
      ate: param("ate"),
      among: among || (kind ? "com estes filtros" : ""),
      year: period.from.slice(0, 4) === period.to.slice(0, 4) ? undefined : today.slice(0, 4),
      keep,
      to: (more) => address(LIST, { ...keep, ...more }),
    }),
  ]);

  const options = (k: MoneyKind) =>
    categoriesOf(categories, k, (c) => kept.has(c.id) || c.id === asked.category?.id).map((c) => ({ id: c.id, name: c.is_active ? c.name : `${c.name} (inativa)` }));
  const until = still.some((t) => t.items > 0) ? ", até hoje" : "";

  return (
    <MoneyPage choosing={choosing}>
      <PayerNames names={names} />
      <LiveSearch>
        <LiveForm path={LIST} submit="Filtrar">
          {Object.entries({ ...periodParams(period), ...(asked.description ? { descricao: asked.description } : {}), ...choose }).map(([name, value]) => (
            <input key={name} type="hidden" name={name} value={value} />
          ))}
          <SearchBar value={asked.query ?? ""} label="Buscar na descrição ou em quem pagou" active={chips.length}>
            <div className={pairClass}>
              <KindAndCategory kind={asked.kind} category={asked.category?.id ?? null} payer={payerParam(asked.payer)} options={{ expense: options("expense"), income: options("income") }} payers={payerChoices(names, asked.payer)} />
              <Select live name="forma" label="Forma de pagamento" options={PAYMENT_METHODS} value={asked.method} empty="Todas as formas" />
            </div>
            <div>
              <ClearLink href={address(LIST, { ...periodParams(period), ...choose })} />
            </div>
          </SearchBar>
        </LiveForm>
        <PeriodPicker
          path={LIST}
          period={period}
          today={today}
          months={months.map((m) => m.month)}
          keep={{ ...askedParams(asked), ...choose }}
          beside={<Chosen chips={chips.map((c) => ({ of: c.of, label: c.label, href: address(LIST, { ...periodParams(period), ...askedParams(c.without), ...choose }) }))} />}
        />
        <Results className="flex flex-col gap-6">
          <PeriodNotice period={period} until={complete} today={today} invoice={invoice} />
          <Totals
            figures={totals.map((t) => ({
              label: `${[t.kind === "expense" ? "Gasto" : "Recebido", state === "ahead" && "já lançado", among].filter(Boolean).join(" ")}${among ? "," : ""} ${inPeriod(period)}${until}`,
              value: t.kind === "expense" ? formatMoney(t.total) : signedMoney(t.total),
              tone: t.kind === "expense" ? "" : "text-positive",
              beside: t.items === 0 ? "nenhum lançamento" : `em ${launched(t.items)}`,
            }))}
          />
          {/* Until "Mês a mês" and "Agrupado" are here, "Explorar" is where a filter is seen month by month. */}
          <div className="-my-3 flex flex-wrap gap-x-6">
            {(kind ? [kind] : (["expense", "income"] as const)).map((k) => (
              <Link key={k} href={exploreHref({ ...asked, kind: k }, period)} className={button.text}>
                {kind ? "Ver mês a mês" : k === "expense" ? "Gastos mês a mês" : "Recebimentos mês a mês"}
              </Link>
            ))}
          </div>
          {list}
        </Results>
      </LiveSearch>
    </MoneyPage>
  );
}
