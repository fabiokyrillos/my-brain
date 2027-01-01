"use client";

import Link from "next/link";
import { amountSize } from "@/components/amount-row";
import { Empty, Row, Rows } from "@/components/block";
import { button, pill } from "@/components/button";
import { useCloseSheet } from "@/components/dialog";
import { DeleteForm } from "@/components/delete-form";
import { Fold } from "@/components/fold";
import { Icon } from "@/components/icons";
import { LinkPending } from "@/components/link-pending";
import { Ring } from "@/components/ring";
import { Opener, Sheet, sheetBody, useSheet } from "@/components/sheet";
import { PLANS_BY, paidShort, readPlanOrder, ringWords, stillOwed, untilWords } from "@/lib/commitments";
import { PLAN_ORDERS, type Plan, type PlanOrder, formatMoney, monthLabel, orderPlans, paidOf } from "@/lib/finance";
import { listHref } from "@/lib/money-views";
import { FIT } from "@/lib/sheet-heights";
import { deletePlan } from "../actions";
import { FirstLaunch } from "../nothing";
import { useHere } from "./here";
import { ListHead } from "./list-head";
import { Some } from "./some";

/** The purchases that stand before the fold. */
const FIRST = 6;

/** The purchases in instalments on a phone: how much of each is paid, what it takes a month and until when. The order is in the address, which the page reads by itself; a press opens the rest. `every`: those that are over too. */
export function PlanList({ every, today }: { every: Plan[]; today: string }) {
  const { params, to } = useHere();
  const order = readPlanOrder(params.get(PLANS_BY));
  const [open, over] = [orderPlans(every.filter((p) => p.remaining > 0), order), orderPlans(every.filter((p) => p.remaining === 0), order)];
  const owed = stillOwed(every);
  const line = (p: Plan) => <PlanRow key={p.plan_id} p={p} today={today} />;
  return (
    <section aria-label="Compras parceladas" className="flex min-w-0 flex-col gap-2">
      {owed ? (
        <ListHead
          amount={`Faltam ${formatMoney(owed.left)}`}
          words={owed.words}
          control={open.length > 1 ? <OrderButton order={order} put={(next) => window.history.replaceState(null, "", to({ [PLANS_BY]: next === "termina" ? "" : next }))} /> : null}
        />
      ) : (
        <Empty title="Nenhum parcelamento em aberto." action={<FirstLaunch label="Lançar uma compra" />}>
          Uma compra no cartão marcada como “Parcelado” fica aqui, com quantas parcelas faltam.
        </Empty>
      )}
      <Some all={open} first={FIRST} label={`Ver as ${open.length} compras`}>
        {line}
      </Some>
      {over.length > 0 ? (
        // "Ver encerradas" of a computer is in the address, and opens this too.
        <Fold list open={params.get("todas") === "1"} label={over.length === 1 ? "Ver a encerrada" : `Ver as ${over.length} encerradas`}>
          <Rows>{over.map(line)}</Rows>
        </Fold>
      ) : null}
    </section>
  );
}

/** The order of the list, as the one small control of its head: it says the one in use, and opens the three. */
function OrderButton({ order, put }: { order: PlanOrder; put: (order: PlanOrder) => void }) {
  const { open, opener, show, closed } = useSheet();
  return (
    <>
      <button ref={opener} type="button" aria-haspopup="dialog" onClick={() => show()} className={`${pill(false)} gap-1 font-semibold whitespace-nowrap`}>
        <span className="sr-only">Ordem: </span>
        {PLAN_ORDERS[order]}
        <Icon name="down" size={16} />
      </button>
      {open ? (
        <Sheet stays title="Ordem das compras" size={FIT} closed={closed} opener={opener}>
          <Orders order={order} put={put} />
        </Sheet>
      ) : null}
    </>
  );
}

function Orders({ order, put }: { order: PlanOrder; put: (order: PlanOrder) => void }) {
  const close = useCloseSheet();
  return (
    <div className={sheetBody}>
      {(Object.keys(PLAN_ORDERS) as PlanOrder[]).map((o) => (
        <button
          key={o}
          type="button"
          aria-pressed={o === order}
          onClick={() => {
            put(o);
            close();
          }}
          className={`${pill(o === order)} justify-center`}
        >
          {PLAN_ORDERS[o]}
        </button>
      ))}
    </div>
  );
}

function PlanRow({ p, today }: { p: Plan; today: string }) {
  const [over, amount, count] = [p.remaining === 0, formatMoney(p.installment_amount), p.paid + p.remaining];
  return (
    <Row
      leads
      alike
      quiet={over}
      picture={<Ring part={p.paid} whole={p.installments} text={ringWords(p)} said={paidOf(p)} />}
      title={
        <Opener menu look="line" label={p.description}>
          <dl className="divide-y divide-line">
            {[
              ["Pagas", paidShort(p)],
              ...(over ? [] : [["Falta pagar", formatMoney(p.remaining_amount)]]),
              ["Por mês", amount],
              ["Última em", monthLabel(p.last_on.slice(0, 7))],
            ].map(([name, value]) => (
              <div key={name} className="flex min-h-control flex-wrap items-center justify-between gap-x-3">
                <dt className="text-muted">{name}</dt>
                <dd className="font-semibold">{value}</dd>
              </div>
            ))}
          </dl>
          <div className="flex flex-wrap items-start justify-between gap-2">
            <Link href={listHref({ from: p.first_on, to: p.last_on }, { kind: "expense", description: p.description })} className={button.secondary}>
              Ver as parcelas
              <LinkPending />
            </Link>
            <DeleteForm action={deletePlan} id={p.plan_id} label="Excluir" also={`Apaga ${count} ${count === 1 ? "parcela" : "parcelas"}.`} said="Parcelamento apagado." />
          </div>
        </Opener>
      }
      trail={
        <span className={`flex flex-col items-end ${over ? "text-muted" : ""}`}>
          <span className={`font-semibold whitespace-nowrap ${amountSize(amount)}`}>
            {amount}
            <span className="sr-only"> por mês</span>
          </span>
          <span className="text-meta whitespace-nowrap text-muted">{untilWords(p.last_on, today)}</span>
        </span>
      }
    />
  );
}
