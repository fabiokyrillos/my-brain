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
import { type Category, type Filters, allRows, details, listRows, withInstallments } from "@/lib/finance";
import { LIST, PAGE, type SortedBy, address, choosingOrder, footWords, headOf, orderParams, pageParams, pagesOf, readPage, shownWords } from "@/lib/money-views";
import { addDays, isDate, shortDay } from "@/lib/time";
import { ORDERS, type Order } from "@/lib/vocab";
import { editTransaction } from "../edit-transaction";
import { Selection } from "../selection";
import { type Line, SELECT, Transactions } from "../transactions";
import { Foot } from "./foot";
import { NoneOfThese, NoneYet } from "./nothing";

/** The orders beside the one that a list starts on, which an address does not name. */
const { newest: NEWEST, ...OTHERS } = ORDERS;

/**
 * "Lista": the transactions of what is asked for, each with its dialog, a page at a time; or, with `choosing`, all of
 * them to choose from. `count`: how many there are; `among`: "com estes filtros", when there are any; `ate`: from the
 * newest, the day that the page starts on; `pagina`: in the other orders, the number of the page.
 */
export async function ListView({ db, categories, filters, later, count: counting, choosing, order, ate, pagina, among, year, keep }: {
  db: SupabaseClient;
  categories: Category[];
  filters: Filters & { from: string; to: string };
  later: Partial<Filters> | null;
  count: Promise<number>;
  choosing: boolean;
  order: Order;
  ate: string;
  pagina: string;
  among: string;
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
    return transactions.map((t) => ({ ...t, edit: editTransaction(t, categories, extra.get(t.id), warranties.get(t.id)) }));
  };
  const [count, page, laterRows] = await Promise.all([
    counting,
    choosing
      ? allRows(db, filters, choosingOrder(order, known, MANY), (rows) => rows.length >= MANY).then(async (rows) => ({ rows: await full(rows.slice(0, MANY)), next: null }))
      : byDay
        ? pageOfDays(db, filters, cursor).then(async ({ rows, next }) => ({ rows: await full(rows), next }))
        : listRows(db, filters, PAGE, order, (at - 1) * PAGE).then(async (rows) => ({ rows: await full(rows), next: null })),
    later && !cursor && at === 1 ? allRows(db, { ...filters, ...later }).then(full) : Promise.resolve([]),
  ]);

  // Of the selection: whether every one is there to be chosen, and the line that says how many they are.
  const gathered = page.rows.length === Math.min(count, MANY);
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
  const sorts = orders ? { Data: head("Data"), Valor: head("Valor") } : undefined;
  const pages = byDay || choosing ? 1 : pagesOf(count);
  const [before, after] = footWords(order);
  const back = cursor ? to({}) : at > 1 ? to(pageParams(at - 1)) : null;
  const next = page.next ? to({ ate: page.next }) : at < pages ? to(pageParams(at + 1)) : null;

  /** The fold of what is to come is under the count, or, where there is room, on its line. */
  const folded = !choosing && laterRows.length > 0;

  return (
    <Block>
      <h2 tabIndex={-1} className="sr-only">Lista</h2>
      {choosing || count > 0 || laterRows.length > 0 ? (
        <div className={`flex min-h-control flex-wrap items-center justify-between gap-x-4 ${orders && !choosing ? "phone:hidden" : ""} ${folded ? "wide:-mb-[calc(var(--spacing-control)+0.5rem)] wide:self-end" : ""}`}>
          <p className="min-w-0 flex-1 basis-24 text-label text-muted">{choosing ? "Escolha os que quer mudar." : launched(count)}</p>
          {choosing ? (
            <Link id={SELECT} href={to({})} replace scroll={false} className={`ml-auto ${button.tonal}`}>
              Sair da seleção
              <LinkPending />
            </Link>
          ) : null}
        </div>
      ) : null}
      {!choosing && (count > 0 || laterRows.length > 0) ? <DockedLink id={SELECT} label="Selecionar" href={to({ selecao: "1" })} scroll={false} /> : null}
      {orders ? (
        <>
          {/* Where there is no table, whose heads do the same. */}
          <LiveForm path={LIST} submit="Ordenar" className={`pb-1 wide:hidden ${choosing ? "" : "phone:flex phone:flex-wrap phone:items-center phone:gap-x-4"}`}>
            {Object.entries({ ...keep, ...same }).map(([name, value]) => (
              <input key={name} type="hidden" name={name} value={value} />
            ))}
            {/* On a phone, how many there are and their order share a line. */}
            {choosing ? null : <p className="min-w-0 flex-1 basis-24 text-label text-muted desk:hidden">{launched(count)}</p>}
            <Field label={<span className={choosing ? "" : "phone:sr-only"}>Ordem</span>}>
              <Select live name="ordem" options={OTHERS} value={byDay ? null : order} empty={NEWEST} />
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
          at={new URLSearchParams({ ...keep, ...orderParams(order) }).toString()}
          sorts={sorts}
          rows={page.rows}
          later={laterRows}
          year={year}
          about={about}
          offer={gathered && page.rows.length > 0 ? page.rows.length : null}
          categories={categories}
          empty={nothing}
        />
      ) : (
        <>
          {folded ? (
            <Fold list label={laterRows.length === 1 ? "Ver o lançamento por vir" : `Ver os ${laterRows.length} lançamentos por vir`}>
              <Transactions rows={laterRows} year={year} later />
            </Fold>
          ) : null}
          {page.rows.length === 0 ? nothing : <Transactions rows={page.rows} year={year} sorts={sorts} />}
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
