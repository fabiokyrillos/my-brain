import type { SupabaseClient } from "@supabase/supabase-js";
import { Block } from "@/components/block";
import { Fold } from "@/components/fold";
import { Segments } from "@/components/tabs";
import { launched, thousands } from "@/lib/bulk";
import { type Category, type Filters, NO_PAYER, type Period, type TotalRow, formatMoney, noneLast, signedMoney, sum, totals } from "@/lib/finance";
import { type Asked, GROUPS, type Group, groupsOf, listHref, pressed } from "@/lib/money-views";
import { NONE, NO_SUBCATEGORY } from "@/lib/subcategories";
import { MONEY_KIND_KEYS, type MoneyKind, type ListOrder } from "@/lib/vocab";
import { AmountRow } from "@/components/amount-row";
import { cameIn } from "@/components/figure";
import { NoneOfThese, NoneYet } from "./nothing";

const FIRST = 8;
const AT_MOST = 50;
const EVERY: Record<Group, string> = { quem: "os N pagadores", categoria: "as N categorias", subcategoria: "as N subcategorias", descricao: "as N descrições" };
const COLUMN = { quem: "counterparty", categoria: "category", subcategoria: "subcategory", descricao: "description" } as const;

/** "Agrupado": what the total is made of, by one thing at a time (`by`); each row, pressed, becomes a filter. */
export async function GroupsView({ db, asked, kind, filters, by, period, order, categories, among }: {
  db: SupabaseClient;
  asked: Asked;
  kind: MoneyKind | null;
  filters: Filters;
  by: Group;
  period: Period;
  /** Of the list, which a row may lead to. */
  order: ListOrder;
  categories: Category[];
  among: boolean;
}) {
  const kinds = kind ? [kind] : MONEY_KIND_KEYS;
  const groups = (await Promise.all(kinds.map(async (k) => ({ kind: k, rows: await totals(db, { ...filters, kind: k }, COLUMN[by]) })))).filter((g) => g.rows.length > 0);

  const chosen = (k: MoneyKind, label: string): Partial<Omit<Asked, "kind">> =>
    by === "quem"
      ? { payer: label }
      : by === "descricao"
        ? { description: label }
        : by === "subcategoria"
          ? { subcategory: asked.category?.subcategories.find((s) => s.name === label) ?? NONE }
          : { category: categories.find((c) => c.kind === k && c.name === label) ?? null };
  const block = ({ kind: k, rows }: { kind: MoneyKind; rows: TotalRow[] }) => {
    const income = k === "income";
    // What has no payer, or no subcategory, stays last, however many there are and whatever its amount.
    const all = noneLast(rows);
    const named = all.filter((r) => r.label);
    const shown = [...named.slice(0, AT_MOST), ...all.filter((r) => !r.label)];
    // Of all that the rows make together, those that are not shown too.
    const whole = sum(rows.map((r) => r.total));
    const line = (r: TotalRow) => (
      <AmountRow
        key={r.label}
        name={r.label || (by === "subcategoria" ? NO_SUBCATEGORY : NO_PAYER)}
        href={pressed(period, asked, { kind: k, ...chosen(k, r.label) }, order)}
        amount={income ? signedMoney(r.total) : formatMoney(r.total)}
        tone={income ? cameIn(r.total) : ""}
        value={r.total}
        whole={whole}
        under={launched(r.items)}
      />
    );
    return (
      <Block key={k} title={income ? "Recebido" : "Gasto"}>
        <ul>{shown.slice(0, FIRST).map(line)}</ul>
        {shown.length > FIRST ? (
          <Fold list rest label={`Ver ${EVERY[by].replace("N", thousands(named.length))}`}>
            <ul>{shown.slice(FIRST).map(line)}</ul>
            {named.length > AT_MOST ? <p className="pt-2 text-meta text-muted">e mais {thousands(named.length - AT_MOST)}</p> : null}
          </Fold>
        ) : null}
      </Block>
    );
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
        <p className="text-label">Agrupar por</p>
        <Segments stay label="Agrupar por" tabs={groupsOf(asked).map((g, i) => ({ href: listHref(period, asked, "grupos", { by: i > 0 ? g : undefined, order }), label: GROUPS[g], active: g === by }))} />
      </div>
      {groups.length === 0 ? (
        <Block>
          {among ? <NoneOfThese /> : <NoneYet />}
        </Block>
      ) : (
        <>
          <div className={groups.length > 1 ? "grid items-start gap-section wide:grid-cols-2" : "contents"}>{groups.map(block)}</div>
          <p className="text-label text-muted">
            {by === "subcategoria" && groups.some((g) => g.rows.some((r) => !r.label)) ? "Toque em “Sem subcategoria” para ver o que falta classificar." : "Toque em uma linha para ficar só com ela."}
          </p>
        </>
      )}
    </div>
  );
}
