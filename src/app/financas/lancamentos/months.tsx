import type { SupabaseClient } from "@supabase/supabase-js";
import { Block, Empty } from "@/components/block";
import { ColumnChart } from "@/components/column-chart";
import { launched } from "@/lib/bulk";
import { type Filters, type Period, type TotalRow, byMonth, isPartial, leftOver, monthLabel, monthName, monthRange, sum } from "@/lib/finance";
import { type Asked, countedMonths, emptyWords, everyOne, isolates, listHref, onlyKind, partOf } from "@/lib/money-views";
import type { MoneyKind, Order } from "@/lib/vocab";

/** The months that the chart draws, the last ones; those before them are in its table. */
const DRAWN = 24;

/**
 * "Mês a mês": one column a month when what is asked for is of one kind, until today; or what came in and what went out,
 * the months ahead too, or the one of the two that has something. A month with nothing keeps its place. `rows`: the months of the one kind, as the page has read them.
 */
export async function MonthsView({ db, asked, kind: chosen, filters, rows, period, order, today, complete, among }: {
  db: SupabaseClient;
  asked: Asked;
  kind: MoneyKind | null;
  filters: Filters;
  rows: TotalRow[];
  period: Period;
  /** Of the list, which a month leads to. */
  order: Order;
  today: string;
  /** Null when it could not be read: then no month is told apart, and the page says why. */
  complete: string | null;
  /** Something is asked for beside the period and the kind. */
  among: boolean;
}) {
  const now = today.slice(0, 7);
  const isAhead = (month: string) => month > now;
  const until = period.to < today || period.from > today ? period.to : today;

  const both = chosen ? [] : await byMonth(db, { ...filters, ...period }, today);
  const kind = chosen ?? onlyKind(both.map((m) => m.items));
  const every: { month: string; name: string; values: number[]; items: number }[] = chosen
    ? everyOne(rows, { from: period.from, to: until }).map(({ month, name, total, items }) => ({ month, name, values: [total], items }))
    : both.map(({ month, received, spent, items }) => ({
        month,
        name: monthLabel(month),
        values: kind === null ? [received, spent] : [kind === "income" ? received : spent],
        items: items.expense + items.income,
      }));
  const drawn = every.slice(-DRAWN);
  const items = (of: typeof every) => of.reduce((n, m) => n + m.items, 0);

  const table = (m: (typeof every)[number]) => ({ month: m.month, name: m.name, values: m.values, items: kind ? m.items : undefined });
  const totals = (label: string, of: typeof every) => (of.length > 0 ? [{ label, values: of[0].values.map((_, i) => sum(of.map((m) => m.values[i]))), items: kind ? items(of) : undefined }] : []);
  const [past, after] = [every.filter((m) => !isAhead(m.month)), every.filter((m) => isAhead(m.month))];
  // The last month that has something; of both kinds, the current one.
  const last = drawn.findLastIndex((m) => !isAhead(m.month) && (!kind || m.items > 0));
  const start = last < 0 ? drawn.findIndex((m) => m.items > 0) : last;

  return (
    <Block on={items(every) > 0 ? "card" : "ground"}>
      <h2 tabIndex={-1} className="sr-only">Mês a mês</h2>
      {items(every) === 0 ? (
        <Empty>{among ? "Nada com estes filtros neste período. Mude os filtros ou o período." : period.from > today ? "Nada lançado para este período." : "Nada recebido nem gasto neste período, até hoje."}</Empty>
      ) : (
        <>
          {drawn.length < every.length ? <p className="text-meta text-muted">Os últimos {DRAWN} meses do período.</p> : null}
          <ColumnChart
            key={listHref(period, asked)}
            start={Math.max(start, 0)}
            nothing={isolates(asked) && period.from <= today ? emptyWords(countedMonths(rows, until), now) : null}
            months={drawn.map((m) => ({
              month: m.month,
              name: m.name,
              empty: m.items === 0 && !isAhead(m.month),
              partial: complete !== null && !isAhead(m.month) && isPartial(monthRange(m.month).to, complete),
              ahead: isAhead(m.month),
              open: m.items === 0 ? undefined : { month: m.month, label: `Ver ${m.month.slice(0, 4) === now.slice(0, 4) ? monthName(m.month) : m.name} na lista`, href: listHref(partOf(m.month, period), asked, "lista", { order }) },
            }))}
            views={[
              {
                label: "Mês a mês",
                series: kind ? [kind === "income" ? "Recebido" : "Gasto"] : ["Recebido", "Gasto"],
                columns: drawn.map((m) => ({
                  values: m.values,
                  items: kind ? m.items : undefined,
                  note: m.items > 0 ? `em ${launched(m.items)}` : undefined,
                  // What was left is of a whole month, not of a search.
                  result: kind || among || isAhead(m.month) ? undefined : leftOver(m.values[0], m.values[1]),
                })),
                before: every.slice(0, -DRAWN).map(table),
                totals: [...totals(after.length > 0 ? "Total até hoje" : "Total", past), ...totals("Já lançado, por vir", after)],
              },
            ]}
          />
        </>
      )}
    </Block>
  );
}
