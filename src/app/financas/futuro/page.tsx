import type { Metadata } from "next";
import Link from "next/link";
import type { SupabaseClient } from "@supabase/supabase-js";
import { Block, Empty, Row, Rows } from "@/components/block";
import { button } from "@/components/button";
import { ColumnChart } from "@/components/column-chart";
import { DeleteForm } from "@/components/delete-form";
import { Fold } from "@/components/disclosure";
import { NoticeForm } from "@/components/notice-form";
import { Segments } from "@/components/tabs";
import { PLAN_ORDERS, type Plan, type PlanOrder, aheadWords, formatMoney, methodLabel, monthLabel, monthsAhead, orderPlans, paidOf, plans } from "@/lib/finance";
import { TABS, address } from "@/lib/money-views";
import { requireSession } from "@/lib/session";
import { todayLocal } from "@/lib/time";
import { oneOf } from "@/lib/vocab";
import { deletePlan, setRecurringActive } from "../actions";
import { Figure, Figures } from "../figures";
import { MoneyPage } from "../money-page";

export const metadata: Metadata = { title: "Futuro · My Brain" };

type Search = Promise<Record<string, string | string[] | undefined>>;

/** The months ahead that the chart draws; the ones after them are in its table. */
const CHART_AHEAD = 12;
/** The purchases and the costs that stand before the fold. */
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

/** Some rows, and the others behind a control. */
function Some<T>({ all, label, children }: { all: T[]; label: string; children: (one: T) => React.ReactNode }) {
  return (
    <>
      <Rows>{all.slice(0, FIRST).map(children)}</Rows>
      {all.length > FIRST ? (
        <Fold list label={label}>
          <Rows>{all.slice(FIRST).map(children)}</Rows>
        </Fold>
      ) : null}
    </>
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
      <Block title="Já comprometido nos próximos meses">
        {months.length === 0 ? (
          <Empty>Nada lançado para os próximos meses. As parcelas de uma compra parcelada aparecem aqui.</Empty>
        ) : (
          <>
            <Figures>
              <Figure label="Ao todo" value={formatMoney(ahead.total)} beside={`até ${monthLabel(months[months.length - 1].month)}`} />
            </Figures>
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
          <Link href={to(order, !all)} className={button.text}>
            {all ? "Só em aberto" : "Ver encerradas"}
          </Link>
        }
      >
        {shown.length > 1 ? (
          <Segments stay whole label="Ordem das compras parceladas" tabs={(Object.keys(PLAN_ORDERS) as PlanOrder[]).map((o) => ({ href: to(o, all), label: PLAN_ORDERS[o], active: o === order }))} />
        ) : null}
        {shown.length === 0 ? <Empty>Nenhum parcelamento em aberto. Para criar um, lance uma compra no cartão e marque “Parcelado”.</Empty> : null}
        <Some all={shown} label={`Ver as ${shown.length} compras`}>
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
              trail={<span className="font-bold narrow:hidden">{formatMoney(p.installment_amount)}/mês</span>}
              opens={{
                look: "more",
                label: `Mais opções: ${p.description}`,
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
              <span className="text-[min(1rem,5.5vw)] font-bold whitespace-nowrap wide:hidden">{formatMoney(p.installment_amount)}/mês</span>
            </Row>
          )}
        </Some>
      </Block>
    </>
  );
}

type Recurring = {
  id: string;
  name: string;
  category_id: string;
  due_day: number | null;
  amount_kind: string;
  payment_method: string;
  is_active: boolean;
  categories: { name: string } | null;
};

async function RecurringBlock({ db }: { db: SupabaseClient }) {
  const { data } = await db
    .from("recurring_costs")
    .select("id, name, category_id, due_day, amount_kind, payment_method, is_active, categories(name)")
    .order("is_active", { ascending: false })
    .order("due_day", { nullsFirst: false })
    .order("name");
  const rows = (data ?? []) as unknown as Recurring[];
  return (
    <Block title="Todo mês">
      {rows.length === 0 ? <Empty>Nenhuma recorrência cadastrada. Os custos que se repetem todo mês aparecem aqui.</Empty> : null}
      <Some all={rows} label={`Ver as ${rows.length} recorrências`}>
        {(r: Recurring) => (
          <li key={r.id} className="flex flex-col gap-1 py-2">
            <div className={`flex justify-between gap-3 ${r.is_active ? "" : "text-muted"}`}>
              <span className="min-w-0 wrap-anywhere">
                {r.name}
                <span className="block text-meta text-muted">
                  {r.categories?.name ?? "—"} · {r.amount_kind === "fixed" ? "Valor fixo" : "Valor variável"} · {methodLabel(r.payment_method)}
                </span>
              </span>
              <span className="shrink-0 font-bold">{r.due_day ? `dia ${r.due_day}` : "no cartão"}</span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <NoticeForm
                action={setRecurringActive}
                submit={
                  <button type="submit" role="switch" aria-checked={r.is_active} aria-label={`${r.name}: ativa`} className="flex min-h-11 items-center gap-2 text-label text-muted">
                    <span className={`relative inline-block h-6 w-11 rounded-full border-2 transition-colors ${r.is_active ? "border-ink bg-ink" : "border-control bg-white"}`}>
                      <span className={`absolute top-0.5 size-4 rounded-full ${r.is_active ? "right-0.5 bg-accent" : "left-0.5 bg-control"}`} />
                    </span>
                    {r.is_active ? "Ativa" : "Inativa"}
                  </button>
                }
              >
                <input type="hidden" name="id" value={r.id} />
                <input type="hidden" name="active" value={r.is_active ? "0" : "1"} />
              </NoticeForm>
              {r.is_active ? (
                <Link href={`/financas/novo?${new URLSearchParams({ descricao: r.name, categoria: r.category_id, forma: r.payment_method })}`} className={button.text}>
                  Lançar agora
                </Link>
              ) : null}
            </div>
          </li>
        )}
      </Some>
    </Block>
  );
}
