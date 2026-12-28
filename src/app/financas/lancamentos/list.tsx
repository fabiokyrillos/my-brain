import Link from "next/link";
import type { SupabaseClient } from "@supabase/supabase-js";
import { DockedLink } from "@/components/acts";
import { Block, Empty } from "@/components/block";
import { button } from "@/components/button";
import { Fold } from "@/components/fold";
import { Field, Select } from "@/components/fields";
import { LinkPending } from "@/components/link-pending";
import { LiveForm } from "@/components/live-form";
import { MANY, launched, thousands } from "@/lib/bulk";
import { warrantiesOf } from "@/lib/expiries";
import { type Category, type Filters, allRows, dayTotals, details, listRows, withInstallments } from "@/lib/finance";
import { spanOf } from "@/lib/list-days";
import { LIST, PAGE, type SortedBy, HEADS, address, choosingOrder, footWords, headOf, orderParams, pageParams, pagesOf, readPage, shownWords } from "@/lib/money-views";
import { addDays, isDate, shortDay } from "@/lib/time";
import { LIST_ORDERS, type ListOrder, ORDERS, isPhoneOrder } from "@/lib/vocab";
import { editTransaction } from "../edit-transaction";
import { Selection } from "../selection";
import { type Days, type Line, SELECT, Transactions } from "../transactions";
import { Foot } from "./foot";
import { NoneOfThese, NoneYet } from "./nothing";
import { Passing } from "./passing";

/** The orders beside the one that a list starts on, which an address does not name. */
const { newest: NEWEST, ...OTHERS } = ORDERS;

/**
 * "Lista": the transactions of what is asked for, each with its dialog, a page at a time; or, with `choosing`, all of
 * them to choose from. `count`: how many there are; `among`: "com estes filtros", when there are any; `ate`: from the
 * newest, the day that the page starts on; `pagina`: in the other orders, the number of the page.
 */
export async function ListView({ db, categories, filters, later, count: counting, choosing, order, ate, pagina, among, today, year, keep }: {
  db: SupabaseClient;
  categories: Category[];
  filters: Filters & { from: string; to: string };
  later: Partial<Filters> | null;
  count: Promise<number>;
  choosing: boolean;
  order: ListOrder;
  ate: string;
  pagina: string;
  among: string;
  today: string;
  year?: string;
  /** What the address says of the period and the filters. */
  keep: Record<string, string>;
}) {
  const byDay = order === "newest";
  // Only these need to know how many there are before they are read.
  const known = byDay ? 0 : await counting;
  const at = byDay || choosing ? 1 : readPage(pagina, known);
  const cursor = byDay && !choosing && isDate(ate) && ate >= filters.from && ate <= filters.to ? ate : null;
  const full = async (rows: Awaited<ReturnType<typeof listRows>>): Promise<Line[]> => {
    // To choose from, the lines have no dialogs.
    if (choosing) return withInstallments(db, rows);
    const ids = rows.map((r) => r.id);
    const [transactions, extra, warranties] = await Promise.all([withInstallments(db, rows), details(db, ids), warrantiesOf(db, rows.filter((r) => r.kind === "expense").map((r) => r.id))]);
    return transactions.map((t) => ({ ...t, bank: extra.get(t.id)?.bank, edit: editTransaction(t, categories, extra.get(t.id), warranties.get(t.id)) }));
  };
  /** What each day adds up to, of all that this page shows, in one read; without it a day has only its name. */
  const totalsOf = async (rows: { occurred_on: string }[], ahead: boolean): Promise<Days | null> => {
    if (choosing || (order !== "newest" && order !== "oldest")) return null;
    const span = spanOf({ ...filters, includeFuture: filters.includeFuture || ahead }, rows);
    const totals = span && (await dayTotals(db, span).catch((error: Error) => (console.error(error.message), null)));
    return { today, totals };
  };
  const [count, read, laterRead] = await Promise.all([
    counting,
    choosing
      ? allRows(db, filters, choosingOrder(order, known, MANY), (rows) => rows.length >= MANY).then((rows) => ({ rows: rows.slice(0, MANY), next: null }))
      : byDay
        ? pageOfDays(db, filters, cursor)
        : listRows(db, filters, PAGE, order, (at - 1) * PAGE).then((rows) => ({ rows, next: null })),
    later && !cursor && at === 1 ? allRows(db, { ...filters, ...later }) : [],
  ]);
  const [rows, laterRows, days] = await Promise.all([full(read.rows), full(laterRead), totalsOf([...read.rows, ...laterRead], laterRead.length > 0)]);

  // Of the selection: whether every one is there to be chosen, and the line that says how many they are.
  const gathered = rows.length === Math.min(count, MANY);
  const about = !gathered
    ? "Não consegui reunir todos os lançamentos. Diminua o período ou busque algo."
    : count > MANY
      ? `Mostrando os ${MANY} mais recentes de ${thousands(count)}. Busque ou filtre para chegar aos outros.`
      : `${count === 0 ? "Nenhum lançamento" : launched(count)} ${among || "neste período"}`;
  const nothing =
    laterRows.length > 0 ? <Empty>{among ? "Nenhum lançamento com estes filtros até hoje." : "Nenhum lançamento até hoje neste período."}</Empty> : among ? <NoneOfThese /> : <NoneYet />;

  const to = (more: Record<string, string>, by = order) => address(LIST, { ...keep, ...orderParams(by), ...more });
  const same: Record<string, string> = choosing ? { selecao: "1" } : {};
  // One or none has no order, and neither has a part of what there is to choose from.
  const orders = count > 1 && !(choosing && count > MANY);
  const head = (name: SortedBy) => {
    const { next, ...says } = headOf(name, order);
    return { ...says, href: to(same, next) };
  };
  const sorts = orders ? (Object.fromEntries(HEADS.map((name) => [name, head(name)])) as Record<SortedBy, ReturnType<typeof head>>) : undefined;
  const pages = byDay || choosing ? 1 : pagesOf(count);
  const [before, after] = footWords(order);
  const back = cursor ? to({}) : at > 1 ? to(pageParams(at - 1)) : null;
  const next = read.next ? to({ ate: read.next }) : at < pages ? to(pageParams(at + 1)) : null;

  /** What the list answers to: any other address is another list. */
  const own = to({ ...same, ...(cursor ? { ate: cursor } : {}), ...pageParams(at) });
  /** The fold of what is to come is under the line of the totals, or, where there is room, at its end. */
  const folded = !choosing && laterRows.length > 0;

  return (
    <Block>
      <h2 tabIndex={-1} className="sr-only">Lista</h2>
      {choosing ? (
        <div className="flex min-h-control flex-wrap items-center justify-between gap-x-4">
          <p className="min-w-0 flex-1 basis-24 text-label text-muted">Escolha os que quer mudar.</p>
          <Link id={SELECT} href={to({})} replace scroll={false} className={`ml-auto ${button.tonal}`}>
            Sair da seleção
            <LinkPending />
          </Link>
        </div>
      ) : null}
      {!choosing && (count > 0 || laterRows.length > 0) ? <DockedLink id={SELECT} label="Selecionar" href={to({ selecao: "1" })} scroll={false} /> : null}
      {orders ? (
        <>
          {/* Where there is no table, whose heads do the same, nor the filters of a phone, which begin with it. */}
          <LiveForm path={LIST} submit="Ordenar" className={`pb-1 tabled:hidden ${choosing ? "" : "phone:hidden"}`}>
            {Object.entries({ ...keep, ...same }).map(([name, value]) => (
              <input key={name} type="hidden" name={name} value={value} />
            ))}
            <Field label="Ordem">
              <Select live name="ordem" options={isPhoneOrder(order) ? OTHERS : { ...OTHERS, [order]: LIST_ORDERS[order] }} value={byDay ? null : order} empty={NEWEST} />
            </Field>
          </LiveForm>
          <p role="status" className="sr-only">
            {cursor ? `${NEWEST}, até ${shortDay(cursor, year)}` : shownWords(order, at, pages)}
          </p>
        </>
      ) : null}
      {choosing ? (
        <Selection
          key={JSON.stringify(keep)}
          own={own}
          at={new URLSearchParams({ ...keep, ...orderParams(order) }).toString()}
          sorts={sorts}
          rows={rows}
          later={laterRows}
          year={year}
          about={about}
          offer={gathered && rows.length > 0 ? rows.length : null}
          categories={categories}
          empty={nothing}
        />
      ) : (
        <>
          {folded ? (
            <div className="wide:-mt-[calc(var(--spacing-control)+var(--spacing-section))] wide:[&>details>summary]:ml-auto wide:[&>details>summary]:flex wide:[&>details>summary]:w-fit">
              <Fold list ahead label={laterRows.length === 1 ? "Ver o lançamento por vir" : `Ver os ${laterRows.length} lançamentos por vir`} brief={laterRows.length === 1 ? "Ver 1 por vir" : `Ver os ${laterRows.length} por vir`}>
                <Transactions rows={laterRows} year={year} later days={days} at={own} />
              </Fold>
            </div>
          ) : null}
          <Transactions rows={rows} year={year} sorts={sorts} days={days} at={own} />
          {rows.length === 0 ? nothing : null}
          {days ? <Passing /> : null}
        </>
      )}
      {back || next ? <Foot back={back ? { label: before, href: back } : null} next={next ? { label: after, href: next } : null} /> : null}
    </Block>
  );
}

/**
 * One page of the list from the newest, of whole days: it ends before its oldest day, which may be cut, and the next page
 * starts on that day (`ate`), so that a transaction made meanwhile moves no page.
 */
async function pageOfDays(db: SupabaseClient, f: Filters, cursor: string | null) {
  const rows = await listRows(db, { ...f, to: cursor ?? f.to }, PAGE);
  if (rows.length < PAGE) return { rows, next: null };
  const oldest = rows[rows.length - 1].occurred_on;
  const newer = rows.filter((r) => r.occurred_on > oldest);
  if (newer.length > 0) return { rows: newer, next: oldest };
  // A single day fills the page: show that day whole (up to the function's cap) and go on from the day before.
  const before = addDays(oldest, -1);
  return { rows: await listRows(db, { ...f, from: oldest, to: oldest }, 100), next: f.from && before >= f.from ? before : null };
}
