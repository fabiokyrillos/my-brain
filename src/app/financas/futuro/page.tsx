import type { Metadata } from "next";
import Link from "next/link";
import type { SupabaseClient } from "@supabase/supabase-js";
import { Block, Empty, Row } from "@/components/block";
import { button } from "@/components/button";
import { ColumnChart } from "@/components/column-chart";
import { DeleteForm } from "@/components/delete-form";
import { Figure } from "@/components/figure";
import { Segments } from "@/components/tabs";
import { PLAN_ORDERS, type Plan, type PlanOrder, aheadWords, formatMoney, monthLabel, monthsAhead, orderPlans, paidOf, plans } from "@/lib/finance";
import { TABS, address } from "@/lib/money-views";
import { requireSession } from "@/lib/session";
import { todayLocal } from "@/lib/time";
import { oneOf } from "@/lib/vocab";
import { deletePlan } from "../actions";
import { MoneyPage } from "../money-page";
import { RecurringBlock } from "./recurring";
import { Some } from "./some";

export const metadata: Metadata = { title: "Futuro · My Brain" };

type Search = Promise<Record<string, string | string[] | undefined>>;

/** The months ahead that the chart draws; the ones after them are in its table. */
const CHART_AHEAD = 12;
/** The purchases that stand before the fold. */
const FIRST = 5;

/** "Futuro": what is already committed. The months ahead, the purchases in instalments, and what comes back every month. */
export default async function AheadPage({ searchParams }: { searchParams: Search }) {
  const { supabase: db, timezone: tz } = await requireSession();
  const sp = await searchParams;
  const param = (k: string) => (typeof sp[k] === "string" ? sp[k].trim() : "");
  const order = oneOf(Object.keys(PLAN_ORDERS) as PlanOrder[], param("ordem")) ?? "termina";
  return (
    <MoneyPage>
      <PlansBlocks db={db} all={param("todas") === "1"} order={order} period={{ mes: param("mes"), inicio: param("inicio"), fim: param("fim") }} today={todayLocal(tz)} />
      <RecurringBlock db={db} />
    </MoneyPage>
  );
}

/** `period`: that of the tab it was opened from, which the links keep. */
async function PlansBlocks({ db, all, order, period, today }: { db: SupabaseClient; all: boolean; order: PlanOrder; period: Record<string, string>; today: string }) {
  const [rows, ahead] = await Promise.all([plans(db, null, !all), monthsAhead(db, today)]);
  const shown = orderPlans(rows, order);
  const { months } = ahead;
  const drawn = months.slice(0, CHART_AHEAD);
  const to = (of: PlanOrder, finished: boolean) => address(TABS.futuro, { ...period, todas: finished ? "1" : "", ordem: of === "termina" ? "" : of });
  return (
    <>
      <Block on={months.length > 0 ? "card" : "ground"} title="Já comprometido nos próximos meses">
        {months.length === 0 ? (
          <Empty>Nada lançado para os próximos meses. As parcelas de uma compra parcelada aparecem aqui.</Empty>
        ) : (
          <>
            <dl className="pb-1">
              <Figure label="Ao todo" value={formatMoney(ahead.total)} beside={`até ${monthLabel(months[months.length - 1].month)}`} />
            </dl>
            <ColumnChart
              key={drawn.map((m) => m.month).join()}
              start={0}
              months={drawn.map(({ month }) => ({ month, name: monthLabel(month), open: { month, href: `${TABS.mes}?mes=${month}` } }))}
              views={[
                {
                  label: "Comprometido",
                  series: ["Comprometido"],
                  columns: drawn.map((m) => ({ values: [m.total], note: aheadWords(m) })),
                  more: months.slice(CHART_AHEAD).map((m) => ({ month: m.month, name: monthLabel(m.month), values: [m.total] })),
                  totals: [{ label: "Total", values: [ahead.total] }],
                },
              ]}
            />
          </>
        )}
      </Block>
      <Block
        title="Compras parceladas"
        action={
          <Link href={to(order, !all)} className={button.tonal}>
            {all ? "Só em aberto" : "Ver encerradas"}
          </Link>
        }
      >
        {shown.length > 1 ? (
          <Segments stay whole label="Ordem das compras parceladas" tabs={(Object.keys(PLAN_ORDERS) as PlanOrder[]).map((o) => ({ href: to(o, all), label: PLAN_ORDERS[o], active: o === order }))} />
        ) : null}
        {shown.length === 0 ? <Empty>Nenhum parcelamento em aberto. Para criar um, lance uma compra no cartão e marque “Parcelado”.</Empty> : null}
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
    </>
  );
}
