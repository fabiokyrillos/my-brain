import type { Metadata } from "next";
import Link from "next/link";
import { Block, Empty, Row } from "@/components/block";
import { button } from "@/components/button";
import { ColumnChart, SameMonth } from "@/components/column-chart";
import { DeleteForm } from "@/components/delete-form";
import { Figure } from "@/components/figure";
import { Part, early } from "@/components/part";
import { BesideShape, ChartShape, MonthsShape, PartShapes, RowsShape, TableShape } from "@/components/shapes";
import { Surface } from "@/components/surface";
import { SegmentPanels, Segments } from "@/components/tabs";
import { COMING, readSeries } from "@/lib/account";
import { CHART } from "@/lib/commitments";
import { type AheadMonth, PLAN_ORDERS, type Plan, type PlanOrder, aheadWords, formatMoney, monthLabel, monthName, monthsAhead, orderPlans, paidOf, plans, shiftMonth } from "@/lib/finance";
import { COMMITMENTS, TABS, address } from "@/lib/money-views";
import { isMember, requireSession } from "@/lib/session";
import { todayLocal } from "@/lib/time";
import { oneOf } from "@/lib/vocab";
import { deletePlan } from "../actions";
import { MoneyPage } from "../money-page";
import { MonthsOut } from "../months-around";
import { FirstLaunch } from "../nothing";
import { PlansTable } from "./plans-table";
import { RecurringBlock, readRecurring } from "./recurring";
import { Some } from "./some";

export const metadata: Metadata = { title: "Compromissos · My Brain" };

type Search = Promise<Record<string, string | string[] | undefined>>;

/** The months ahead that each chart draws; the instalments of the ones after them are in the table. */
const CHART_AHEAD = 12;
/** The purchases that stand before the fold. */
const FIRST = 5;

/** "Compromissos": what is already committed. What leaves the account in the months ahead, the purchases in instalments, and what comes back every month. */
export default async function AheadPage({ searchParams }: { searchParams: Search }) {
  const { supabase: db, timezone: tz } = await requireSession();
  const sp = await searchParams;
  const param = (k: string) => (typeof sp[k] === "string" ? sp[k].trim() : "");
  const order = oneOf(Object.keys(PLAN_ORDERS) as PlanOrder[], param("ordem")) ?? "termina";
  const all = param("todas") === "1";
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
  /** What leaves the account in the months ahead; `beside`: in the card of a computer. */
  const out = (beside: boolean) => (
    <Part what="Não consegui ler o que sai da conta agora." safe="Seus lançamentos estão guardados." waiting={<PartShapes>{beside ? <BesideShape /> : <MonthsShape />}</PartShapes>} read={ahead}>
      {(series) => <MonthsOut beside={beside} series={series} nothing="Nada lançado para os próximos meses. As parcelas de uma compra aparecem aqui, mês a mês." />}
    </Part>
  );
  const bills = (
    <Part what="Não consegui somar as parcelas dos próximos meses." safe="Elas estão guardadas." waiting={<PartShapes><BesideShape /></PartShapes>} read={instalments}>
      {(read) => (read.months.length > 0 ? <Instalments beside {...read} /> : <Empty>Nenhuma parcela lançada para os próximos meses.</Empty>)}
    </Part>
  );
  // A phone, and a page with no room for a table, have what they always had; a computer has one card and two tables.
  return (
    <MoneyPage inner="Compromissos">
      <div className="contents tabled:hidden">
        {!member ? null : (
          <Block on="card" title="O que sai da conta nos próximos meses">
            {out(false)}
          </Block>
        )}
      <Part what="Não consegui ler as compras parceladas agora." safe="Elas estão guardadas." waiting={<PartShapes><ChartShape /><RowsShape rows={5} amount control /></PartShapes>} read={bought}>
        {(every) => (
          <PlansBlock
            every={every}
            all={all}
            order={order}
            period={{ mes: param("mes"), inicio: param("inicio"), fim: param("fim") }}
            head={
              <Part what="Não consegui somar as parcelas dos próximos meses." safe="Elas estão guardadas." waiting={<PartShapes><ChartShape /></PartShapes>} read={instalments}>
                {(read) =>
                  read.months.length > 0 && (
                    <Surface className="mb-2 flex min-w-0 flex-col gap-2">
                      <h3>Parcelas nos próximos meses</h3>
                      <dl className="pb-1">
                        <Figure label="Ao todo" value={formatMoney(read.total)} beside={`até ${monthLabel(read.months[read.months.length - 1].month)}`} />
                      </dl>
                      <Instalments {...read} />
                    </Surface>
                  )
                }
              </Part>
            }
          />
        )}
      </Part>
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
                { label: "Tudo o que sai", value: "", content: out(true) },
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
        <Part
          what="Não consegui ler o que se repete todo mês."
          safe="As recorrências estão guardadas."
          waiting={
            <PartShapes>
              <div className="contents tabled:hidden">
                <RowsShape rows={4} amount control />
              </div>
              <div className="untabled:hidden">
                <TableShape rows={8} />
              </div>
            </PartShapes>
          }
          read={monthly}
        >
          {(read) => <RecurringBlock {...read} />}
        </Part>
      </div>
    </MoneyPage>
  );
}

/** What is launched for each month to come. */
function Instalments({ months, total, beside = false }: { months: AheadMonth[]; total: number; beside?: boolean }) {
  const drawn = months.slice(0, CHART_AHEAD);
  return (
    <ColumnChart
      key={drawn.map((m) => m.month).join()}
      start={0}
      coming
      beside={beside}
      months={drawn.map(({ month }) => ({ month, name: monthLabel(month), open: { month, label: beside ? `Abrir ${monthName(month)}` : undefined, href: `${TABS.resumo}?mes=${month}` } }))}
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

/** `every`: the purchases that are over too. `period`: that of the page it was opened from, which the links keep. `head`: what stands before the list. */
function PlansBlock({ every, all, order, period, head }: { every: Plan[]; all: boolean; order: PlanOrder; period: Record<string, string>; head: React.ReactNode }) {
  const shown = orderPlans(all ? every : every.filter((p) => p.remaining > 0), order);
  /** Neither any that is over nor any that is not. */
  const nothing = every.length === 0;
  const to = (of: PlanOrder, finished: boolean) => address(COMMITMENTS, { ...period, todas: finished ? "1" : "", ordem: of === "termina" ? "" : of });
  return (
    <Block
      title="Compras parceladas"
      action={
        all || !nothing ? (
          <Link href={to(order, !all)} className={button.tonal}>
            {all ? "Só em aberto" : "Ver encerradas"}
          </Link>
        ) : null
      }
    >
      {head}
      {shown.length > 1 ? (
        <Segments stay whole label="Ordem das compras parceladas" tabs={(Object.keys(PLAN_ORDERS) as PlanOrder[]).map((o) => ({ href: to(o, all), label: PLAN_ORDERS[o], active: o === order }))} />
      ) : null}
      {shown.length === 0 ? (
        <Empty title="Nenhum parcelamento em aberto." action={<FirstLaunch label="Lançar uma compra" />}>
          Uma compra no cartão marcada como “Parcelado” fica aqui, com quantas parcelas faltam.
        </Empty>
      ) : null}
      <Some all={shown} first={FIRST} label={`Ver as ${shown.length} compras`}>
        {(p: Plan) => (
          <Row
            key={p.plan_id}
            quiet={p.remaining === 0}
            title={p.description}
            meta={
              <>
                {paidOf(p)}
                {p.remaining > 0 ? (
                  <>
                    {` · faltam ${p.remaining} `}
                    <span className="whitespace-nowrap">({formatMoney(p.remaining_amount)})</span>
                  </>
                ) : (
                  " · encerrado"
                )}
                {` · última em ${monthLabel(p.last_on.slice(0, 7))}`}
              </>
            }
            trail={<span className="font-semibold narrow:hidden">{formatMoney(p.installment_amount)}/mês</span>}
            menu={{
              label: `Mais opções: ${p.description}`,
              title: p.description,
              form: (
                <DeleteForm
                  action={deletePlan}
                  id={p.plan_id}
                  label="Apagar parcelamento"
                  also={`Apaga ${p.paid + p.remaining} ${p.paid + p.remaining === 1 ? "parcela" : "parcelas"}.`}
                  said="Parcelamento apagado."
                />
              ),
            }}
          >
            <span className="fit-body/5.5 font-semibold whitespace-nowrap wide:hidden">{formatMoney(p.installment_amount)}/mês</span>
          </Row>
        )}
      </Some>
    </Block>
  );
}
