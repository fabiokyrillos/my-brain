"use client";

import { amountSize } from "@/components/amount-row";
import { Empty, Row, Rows } from "@/components/block";
import { Fold } from "@/components/fold";
import { Icon } from "@/components/icons";
import { asksFirst, lacksLaunch, wasWords } from "@/lib/commitments";
import { formatMoney, monthName } from "@/lib/finance";
import { type PriceChange, type RecurringTotals, amountOf, paidNow, priceWords } from "@/lib/recurring";
import { type CostLine, NoCost } from "./costs";
import { ListHead } from "./list-head";
import { Some } from "./some";

/** The costs that stand before the fold. */
const FIRST = 8;

/** "Todo mês" on a phone: a line for each, of which only the name, the day and the amount are always there; what asks for something comes first, and says what. Everything else is in what a press opens. */
export function CostList({ lines, changes, totals, today, fields }: { lines: CostLine[]; changes: PriceChange[]; totals: RecurringTotals; today: string; fields: React.ReactNode }) {
  const active = asksFirst(lines.filter((r) => r.is_active), changes, today);
  const paused = lines.filter((r) => !r.is_active);
  const paid = paidNow(totals, today);
  const line = (r: CostLine) => <CostRow key={r.id} r={r} change={changes.find((c) => c.id === r.id)} today={today} />;
  if (lines.length === 0) return <NoCost fields={fields} />;
  return (
    <section aria-label="Todo mês" className="flex min-w-0 flex-col gap-2">
      {active.length === 0 ? (
        <Empty>Todas estão pausadas.</Empty>
      ) : (
        <>
          <ListHead amount={totals.monthly_average > 0 ? `${formatMoney(totals.monthly_average)} por mês` : null} words={paid.short} />
          <Some all={active} first={FIRST} label={`Ver as ${active.length}`}>
            {line}
          </Some>
          {paid.amount ? (
            <p className="text-meta text-muted">
              Já pago em {monthName(today)}: <span className="whitespace-nowrap">{paid.amount}</span>
            </p>
          ) : null}
        </>
      )}
      {paused.length > 0 ? (
        <Fold list label={paused.length === 1 ? "Ver a pausada" : `Ver as ${paused.length} pausadas`}>
          <Rows>{paused.map(line)}</Rows>
        </Fold>
      ) : null}
    </section>
  );
}

function CostRow({ r, change, today }: { r: CostLine; change?: PriceChange; today: string }) {
  const amount = amountOf(r);
  const [up, lacks] = [change?.went === "up", lacksLaunch(r, today)];
  return (
    <Row
      alike="whole"
      quiet={!r.is_active}
      lead={
        <span className={`font-display text-title-2 ${r.due_day ? "font-bold" : "text-muted"}`}>
          {r.due_day ? <span className="sr-only">dia </span> : <span className="sr-only">{r.payment_method === "credit_card" ? "no cartão" : "sem dia"}</span>}
          <span aria-hidden={r.due_day ? undefined : true}>{r.due_day ?? "—"}</span>
        </span>
      }
      title={r.name}
      trail={
        <span className={`flex items-center gap-2 ${r.is_active ? "" : "text-muted"}`}>
          <span className="flex flex-col items-end">
            {amount ? (
              <span className={`font-semibold whitespace-nowrap ${amountSize(amount.value)}`}>
                {r.amount_kind === "fixed" ? null : <span aria-hidden>~ </span>}
                {amount.value}
                {r.amount_kind === "fixed" ? null : <span className="sr-only"> em média</span>}
              </span>
            ) : (
              <>
                <span aria-hidden>—</span>
                <span className="sr-only">sem valor ainda</span>
              </>
            )}
            {change ? (
              <span className={`text-meta font-semibold whitespace-nowrap ${up ? "text-warning" : "text-positive"}`}>
                <span aria-hidden>
                  <Icon name="up" size={12} stroke={2.6} className={`mr-0.5 inline-block align-[-1px] ${up ? "" : "rotate-180"}`} />
                  {wasWords(change)}
                </span>
                <span className="sr-only">{priceWords(change)}</span>
              </span>
            ) : null}
            {lacks ? <span className="text-meta font-semibold whitespace-nowrap text-warning">falta lançar</span> : null}
          </span>
          {/* Its place is kept, so that the amounts stand one under the other. */}
          <span className="grid w-4.5 shrink-0 place-items-center">
            {r.is_active && r.this_month_items > 0 ? (
              <>
                <Icon name="check" size={18} stroke={2.6} className="text-positive" />
                <span className="sr-only">paga em {monthName(today)}</span>
              </>
            ) : null}
          </span>
        </span>
      }
      edit={{ ...r.edit, look: "line" }}
    />
  );
}
