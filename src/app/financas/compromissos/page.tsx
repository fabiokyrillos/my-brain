import type { Metadata } from "next";
import Link from "next/link";
import { Block, Empty, Row } from "@/components/block";
import { button } from "@/components/button";
import { ColumnChart } from "@/components/column-chart";
import { DeleteForm } from "@/components/delete-form";
import { Figure } from "@/components/figure";
import { Part, early } from "@/components/part";
import { PartShapes, RowsShape } from "@/components/shapes";
import { Segments } from "@/components/tabs";
import { PLAN_ORDERS, type Plan, type PlanOrder, aheadWords, formatMoney, monthLabel, monthsAhead, orderPlans, paidOf, plans } from "@/lib/finance";
import { COMMITMENTS, TABS, address } from "@/lib/money-views";
import { requireSession } from "@/lib/session";
import { todayLocal } from "@/lib/time";
import { oneOf } from "@/lib/vocab";
import { deletePlan } from "../actions";
import { MoneyPage } from "../money-page";
import { FirstLaunch } from "../nothing";
import { RecurringBlock, readRecurring } from "./recurring";
import { Some } from "./some";

export const metadata: Metadata = { title: "Compromissos · My Brain" };

type Search = Promise<Record<string, string | string[] | undefined>>;

/** The months ahead that the chart draws; the ones after them are in its table. */
const CHART_AHEAD = 12;
/** The purchases that stand before the fold. */
const FIRST = 5;

/** "Compromissos": what is already committed. The months ahead, the purchases in instalments, and what comes back every month. */
export default async function AheadPage({ searchParams }: { searchParams: Search }) {
  const { supabase: db, timezone: tz } = await requireSession();
  const sp = await searchParams;
  const param = (k: string) => (typeof sp[k] === "string" ? sp[k].trim() : "");
  const order = oneOf(Object.keys(PLAN_ORDERS) as PlanOrder[], param("ordem")) ?? "termina";
  const all = param("todas") === "1";
  const bought = early(plans(db, null, false));
  const monthly = early(readRecurring(db));
  const { months, total } = await monthsAhead(db, todayLocal(tz));
  const drawn = months.slice(0, CHART_AHEAD);
  return (
    <MoneyPage inner="Compromissos">
      <Block on={months.length > 0 ? "card" : "ground"} title="Já comprometido nos próximos meses">
        {months.length === 0 ? (
          <Empty>Nada lançado para os próximos meses. As parcelas de uma compra aparecem aqui, mês a mês.</Empty>
        ) : (
          <>
            <dl className="pb-1">
              <Figure label="Ao todo" value={formatMoney(total)} beside={`até ${monthLabel(months[months.length - 1].month)}`} />
            </dl>
            <ColumnChart
              key={drawn.map((m) => m.month).join()}
              start={0}
              coming
              months={drawn.map(({ month }) => ({ month, name: monthLabel(month), open: { month, href: `${TABS.resumo}?mes=${month}` } }))}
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
          </>
        )}
      </Block>
      <Part what="Não consegui ler as compras parceladas agora." safe="Elas estão guardadas." waiting={<PartShapes><RowsShape rows={5} amount control /></PartShapes>} read={bought}>
        {(every) => <PlansBlock every={every} all={all} order={order} period={{ mes: param("mes"), inicio: param("inicio"), fim: param("fim") }} />}
      </Part>
      <Part what="Não consegui ler o que se repete todo mês." safe="As recorrências estão guardadas." waiting={<PartShapes><RowsShape rows={4} amount control /></PartShapes>} read={monthly}>
        {(read) => <RecurringBlock {...read} />}
      </Part>
    </MoneyPage>
  );
}

/** `every`: the purchases that are over too. `period`: that of the page it was opened from, which the links keep. */
function PlansBlock({ every, all, order, period }: { every: Plan[]; all: boolean; order: PlanOrder; period: Record<string, string> }) {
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
