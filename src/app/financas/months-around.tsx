import { ColumnChart } from "@/components/column-chart";
import { Empty } from "@/components/block";
import { type Verdict, FORECAST, OUT_PARTS, monthOut, usualLevel } from "@/lib/account";
import { TABS } from "@/lib/money-views";

/** What leaves the account in each of some months in a row, as `month_series` gives them, with the line of what usually comes in. `nothing`: what it says when nothing leaves in any, on a computer: the month that is chosen is at the right of the chart, and its card says by itself what is known of the months to come. */
export function MonthsOut({ series, nothing }: { series: Verdict[]; nothing: string }) {
  if (series.every((v) => v.out_expected === 0)) return <Empty>{nothing}</Empty>;
  const months = series.map((v) => monthOut(v));
  return (
      <ColumnChart
        key={months[0].month}
        start={0}
        level={usualLevel(series)}
        beside
        months={months.map((m) => ({
          month: m.month,
          name: m.name,
          ahead: m.ahead,
          open: { month: m.month, label: m.open, href: `${TABS.resumo}?mes=${m.month}` },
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
  );
}
