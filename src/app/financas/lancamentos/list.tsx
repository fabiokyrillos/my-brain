import Link from "next/link";
import type { SupabaseClient } from "@supabase/supabase-js";
import { Block, Empty } from "@/components/block";
import { button } from "@/components/button";
import { Fold } from "@/components/disclosure";
import { LinkPending } from "@/components/link-pending";
import { MANY, launched, thousands } from "@/lib/bulk";
import { type Category, type Filters, allRows, categoriesOf, details, listRows, withInstallments } from "@/lib/finance";
import { addDays, isDate } from "@/lib/time";
import type { MoneyKind } from "@/lib/vocab";
import { editTransaction } from "../edit-transaction";
import { gather } from "../filters";
import { Selection } from "../selection";
import { type Line, SELECT, Transactions } from "../transactions";

const PAGE = 40;

/**
 * "Lista": the transactions of what is asked for, each with its dialog, a page at a time; or, with `choosing`, all of
 * them to choose from. `count`: how many there are; `among`: "com estes filtros", when there are any; `ate`: the day that
 * the page starts on; `to`: this list, with something else in its address.
 */
export async function ListView({ db, categories, filters, later, count: counting, choosing, ate, among, year, keep, to }: {
  db: SupabaseClient;
  categories: Category[];
  filters: Filters & { from: string; to: string };
  later: Partial<Filters> | null;
  count: Promise<number>;
  choosing: boolean;
  ate: string;
  among: string;
  year?: string;
  /** What the address says of the list, without the selection and the page. */
  keep: Record<string, string>;
  to: (more: Record<string, string>) => string;
}) {
  const cursor = !choosing && isDate(ate) && ate >= filters.from && ate <= filters.to ? ate : null;
  const full = async (rows: Awaited<ReturnType<typeof listRows>>): Promise<Line[]> => {
    // To choose from, the lines have no dialogs.
    if (choosing) return withInstallments(db, rows);
    const [transactions, extra] = await Promise.all([withInstallments(db, rows), details(db, rows.map((r) => r.id))]);
    return transactions.map((t) => ({ ...t, edit: editTransaction(t, categories, extra.get(t.id)) }));
  };
  const [count, page, laterRows] = await Promise.all([
    counting,
    choosing
      ? gather(db, filters).then(async ({ rows, short }) => ({ rows: await full(rows.slice(0, MANY)), next: null, short }))
      : onePage(db, filters, cursor).then(async ({ rows, next }) => ({ rows: await full(rows), next, short: false })),
    later && !cursor ? allRows(db, { ...filters, ...later }).then(full) : Promise.resolve([]),
  ]);

  // Of the selection: whether every one is there to be chosen, and the line that says how many they are.
  const gathered = !page.short && (count > MANY ? page.rows.length === MANY : page.rows.length === count);
  const about = !gathered
    ? "Não consegui reunir todos os lançamentos. Diminua o período ou busque algo."
    : count > MANY
      ? `Mostrando os ${MANY} mais recentes de ${thousands(count)}. Busque ou filtre para chegar aos outros.`
      : `${count === 0 ? "Nenhum lançamento" : launched(count)} ${among || "neste período"}`;
  const activeOf = (k: MoneyKind) => Object.fromEntries(categoriesOf(categories, k).map((c) => [c.id, c.name]));
  const nothing = (
    <Empty>
      {among
        ? `Nenhum lançamento com estes filtros${laterRows.length > 0 ? " até hoje" : ""}. Mude ou limpe os filtros.`
        : laterRows.length > 0
          ? "Nenhum lançamento até hoje neste período."
          : "Nenhum lançamento neste período. Comece em “Lançar”."}
    </Empty>
  );

  return (
    <Block>
      <h2 tabIndex={-1} className="sr-only">Lista</h2>
      {choosing || count > 0 || laterRows.length > 0 ? (
        <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-4">
          <p className="min-w-0 flex-1 basis-24 text-label text-muted">{choosing ? "Escolha os que quer mudar." : launched(count)}</p>
          <Link id={SELECT} href={to(choosing ? {} : { selecao: "1" })} replace={choosing} scroll={false} className={`ml-auto ${button.text}`}>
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
            <Link href={to({})} className={button.text}>
              Mais recentes
            </Link>
          ) : (
            <span />
          )}
          {page.next ? (
            <Link href={to({ ate: page.next })} className={button.text}>
              Mais antigos
            </Link>
          ) : null}
        </div>
      ) : null}
    </Block>
  );
}

/**
 * One page of the list, newest first. `finance_list` has a limit and no offset, so a page ends before its oldest day,
 * which may be cut, and the next page starts on that day (`ate`).
 */
async function onePage(db: SupabaseClient, f: Filters, cursor: string | null) {
  const rows = await listRows(db, { ...f, to: cursor ?? f.to }, PAGE);
  if (rows.length < PAGE) return { rows, next: null };
  const oldest = rows[rows.length - 1].occurred_on;
  const newer = rows.filter((r) => r.occurred_on > oldest);
  if (newer.length > 0) return { rows: newer, next: oldest };
  // A single day fills the page: show that day whole (up to the function's cap) and go on from the day before.
  const before = addDays(oldest, -1);
  return { rows: await listRows(db, { ...f, from: oldest, to: oldest }, 100), next: f.from && before >= f.from ? before : null };
}
