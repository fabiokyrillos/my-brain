import type { Metadata } from "next";
import { Empty } from "@/components/block";
import { ColumnChart, SameMonth } from "@/components/column-chart";
import { Part, early } from "@/components/part";
import { BarsPanelShape, BesideShape, PartShapes, RowsShape, TableShape } from "@/components/shapes";
import { Surface } from "@/components/surface";
import { SegmentPanels } from "@/components/tabs";
import { Unread } from "@/components/unread";
import { COMING, monthOut, readSeries } from "@/lib/account";
import { CHART } from "@/lib/commitments";
import { type AheadMonth, aheadWords, monthLabel, monthName, monthsAhead, plans, shiftMonth } from "@/lib/finance";
import { TABS } from "@/lib/money-views";
import { isMember, requireSession } from "@/lib/session";
import { todayLocal } from "@/lib/time";
import { MoneyPage } from "../money-page";
import { MonthsOut } from "../months-around";
import { CostList } from "./cost-list";
import { Costs } from "./costs";
import { InTwo } from "./in-two";
import { MonthsPanel } from "./months-panel";
import { PlanList } from "./plan-list";
import { PlansTable } from "./plans-table";
import { RecurringBlock, readRecurring } from "./recurring";

export const metadata: Metadata = { title: "Compromissos · My Brain" };

/** The months ahead that each chart draws; the instalments of the ones after them are in the table. */
const CHART_AHEAD = 12;
const NOTHING_AHEAD = "Nada lançado para os próximos meses. As parcelas de uma compra aparecem aqui, mês a mês.";
const [NO_MONTHLY, SAFE_MONTHLY] = ["Não consegui ler o que se repete todo mês.", "As recorrências estão guardadas."];

/** "Compromissos": what is already committed. What leaves the account in the months ahead, the purchases in instalments, and what comes back every month. */
export default async function AheadPage() {
  const { supabase: db, timezone: tz } = await requireSession();
  const bought = early(plans(db, null, false));
  const monthly = early(readRecurring(db));
  const today = todayLocal(tz);
  const instalments = early(monthsAhead(db, today));
  const member = await isMember();
  const ahead = early(member ? readSeries(db, shiftMonth(today.slice(0, 7), 1), CHART_AHEAD) : Promise.resolve([]));
  // Of the figure over the table; the part of the chart is what says that it was not read.
  const added = instalments.then(
    ({ months, total }) => (months.length > 0 ? { total, last: months[months.length - 1].month } : ("none" as const)),
    () => null,
  );
  const out = (
    <Part what="Não consegui ler o que sai da conta agora." safe="Seus lançamentos estão guardados." waiting={<PartShapes><BesideShape /></PartShapes>} read={ahead}>
      {(series) => <MonthsOut series={series} nothing={NOTHING_AHEAD} />}
    </Part>
  );
  const bills = (
    <Part what="Não consegui somar as parcelas dos próximos meses." safe="Elas estão guardadas." waiting={<PartShapes><BesideShape /></PartShapes>} read={instalments}>
      {(read) => (read.months.length > 0 ? <Instalments {...read} /> : <Empty>Nenhuma parcela lançada para os próximos meses.</Empty>)}
    </Part>
  );
  // A phone, and a page with no room for a table, have the months as small bars and one list at a time; a computer has one card and two tables.
  return (
    <MoneyPage inner="Compromissos">
      <div className="contents tabled:hidden">
        {member ? (
          <Part what="Não consegui ler o que sai da conta agora." safe="Seus lançamentos estão guardados." waiting={<PartShapes><BarsPanelShape /></PartShapes>} read={ahead}>
            {(series) => <MonthsPanel months={series.map((v) => monthOut(v))} today={today} nothing={NOTHING_AHEAD} />}
          </Part>
        ) : null}
        <InTwo
          plans={
            <Part what="Não consegui ler as compras parceladas agora." safe="Elas estão guardadas." waiting={<PartShapes><RowsShape rows={6} lead="ring" amount control /></PartShapes>} read={bought}>
              {(every) => <PlanList every={every} today={today} />}
            </Part>
          }
          monthly={
            <Part what={NO_MONTHLY} safe={SAFE_MONTHLY} waiting={<PartShapes><RowsShape rows={8} lead="day" amount /></PartShapes>} read={monthly}>
              {(read) => <RecurringBlock List={CostList} {...read} />}
            </Part>
          }
        />
      </div>
      <Surface as="section" className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-3 *:data-panel:col-span-full untabled:hidden">
        <div className="flex min-h-control flex-wrap items-center gap-x-3">
          <h2 tabIndex={-1}>Próximos {CHART_AHEAD} meses</h2>
          {member ? <p className="text-label font-normal text-muted">{COMING}</p> : null}
        </div>
        {member ? (
          <SameMonth>
            <SegmentPanels
              label="O que o gráfico mostra"
              name={CHART}
              panels={[
                { label: "Tudo o que sai", value: "", content: out },
                { label: "Só parcelas", value: "parcelas", content: bills },
              ]}
            />
          </SameMonth>
        ) : (
          <div className="col-span-full min-w-0">{bills}</div>
        )}
      </Surface>
      <div className="flex min-w-0 flex-col gap-section paired:grid paired:grid-cols-2 paired:items-start paired:gap-x-8">
        <div className="min-w-0 untabled:hidden">
          <Part what="Não consegui ler as compras parceladas agora." safe="Elas estão guardadas." waiting={<PartShapes><TableShape rows={8} /></PartShapes>} read={Promise.all([bought, added])}>
            {([every, sum]) => <PlansTable every={every} ahead={sum} />}
          </Part>
        </div>
        {/* On a phone its list is the other one, which says by itself that it could not be read. */}
        <Part what={NO_MONTHLY} failed={<div className="untabled:hidden"><Unread safe={SAFE_MONTHLY}>{NO_MONTHLY}</Unread></div>} waiting={<PartShapes><div className="untabled:hidden"><TableShape rows={8} /></div></PartShapes>} read={monthly}>
          {(read) => <RecurringBlock List={Costs} {...read} />}
        </Part>
      </div>
    </MoneyPage>
  );
}

/** What is launched for each month to come. */
function Instalments({ months, total }: { months: AheadMonth[]; total: number }) {
  const drawn = months.slice(0, CHART_AHEAD);
  return (
    <ColumnChart
      key={drawn.map((m) => m.month).join()}
      start={0}
      coming
      beside
      months={drawn.map(({ month }) => ({ month, name: monthLabel(month), open: { month, label: `Abrir ${monthName(month)}`, href: `${TABS.resumo}?mes=${month}` } }))}
      views={[
        {
          label: "Comprometido",
          series: ["Comprometido"],
          columns: drawn.map((m) => ({ values: [m.total], note: aheadWords(m) })),
          more: months.slice(CHART_AHEAD).map((m) => ({ month: m.month, name: monthLabel(m.month), values: [m.total] })),
          totals: [{ label: "Total", values: [total] }],
        },
      ]}
    />
  );
}
