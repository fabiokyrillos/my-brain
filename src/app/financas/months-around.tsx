import { ColumnChart } from "@/components/column-chart";
import { Empty } from "@/components/block";
import { type Verdict, FORECAST, OUT_PARTS, comingWords, monthOut, usualLevel } from "@/lib/account";
import { TABS } from "@/lib/money-views";

/** What leaves the account in each of some months in a row, as `month_series` gives them, with the line of what usually comes in. `shown`: the `YYYY-MM` month that the page is of; `nothing`: what it says when nothing leaves in any. */
export function MonthsOut({ series, shown, nothing }: { series: Verdict[]; shown?: string; nothing: string }) {
  if (series.every((v) => v.out_expected === 0)) return <Empty>{nothing}</Empty>;
  const months = series.map((v) => monthOut(v, shown));
  const coming = comingWords(series);
  return (
    <>
      {coming ? <p className="text-meta text-muted">{coming}</p> : null}
      <ColumnChart
        key={months[0].month}
        start={Math.max(months.findIndex((m) => m.month === shown), 0)}
        level={usualLevel(series)}
        months={months.map((m) => ({
          month: m.month,
          name: m.name,
          ahead: m.ahead,
          here: m.month === shown,
          open: m.month === shown ? undefined : { month: m.month, label: m.open, href: `${TABS.resumo}?mes=${m.month}` },
        }))}
        views={[
          {
            label: "O que sai da conta",
            series: OUT_PARTS,
            stack: { whole: "Ao todo" },
            columns: months.map((m) => ({ values: m.values, stacked: { whole: m.whole, said: m.said, badge: m.foreseen ? FORECAST : undefined } })),
            totals: [],
          },
        ]}
      />
    </>
  );
}
