import { ColumnChart } from "@/components/column-chart";
import { Empty } from "@/components/block";
import { type Verdict, FORECAST, OUT_PARTS, comingWords, monthOut, usualLevel } from "@/lib/account";
import { TABS } from "@/lib/money-views";

/** What leaves the account in each of some months in a row, as `month_series` gives them, with the line of what usually comes in. `nothing`: what it says when nothing leaves in any; `beside`: on a computer, with the month that is chosen at the right of the chart, in a card that says by itself what is known of the months to come. */
export function MonthsOut({ series, nothing, beside = false }: { series: Verdict[]; nothing: string; beside?: boolean }) {
  if (series.every((v) => v.out_expected === 0)) return <Empty>{nothing}</Empty>;
  const months = series.map((v) => monthOut(v));
  const coming = beside ? null : comingWords(series);
  return (
    <>
      {coming ? <p className="text-meta text-muted">{coming}</p> : null}
      <ColumnChart
        key={months[0].month}
        start={0}
        level={usualLevel(series)}
        beside={beside}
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
    </>
  );
}
