import Link from "next/link";
import type { SupabaseClient } from "@supabase/supabase-js";
import { amountSize, sentenceSize } from "@/components/amount-row";
import { Block, Empty, Row, Rows } from "@/components/block";
import { button } from "@/components/button";
import { Fold } from "@/components/disclosure";
import { Field, Select, inputClass, sideClass } from "@/components/fields";
import { Icon } from "@/components/icons";
import { LinkPending } from "@/components/link-pending";
import { NoticeForm } from "@/components/notice-form";
import { SubmitButton } from "@/components/submit-button";
import { type Category, categoriesOf, formatMoney, readCategories } from "@/lib/finance";
import { houseToday } from "@/lib/house";
import { AMOUNT_KINDS, type PriceChange, type Recurring, amountOf, changedFirst, howManyChanged, launchHref, monthOfRow, monthsHref, paidNow, paidWords, priceChanges, priceWords, recurringCosts, recurringTotals, whatOf } from "@/lib/recurring";
import { longDay } from "@/lib/time";
import { PAYMENT_METHODS } from "@/lib/vocab";
import { deleteRecurring, saveRecurring, setRecurringActive } from "../actions";
import { Beside, figure, fitted } from "../figures";
import { Some } from "./some";

/** The costs that stand before the fold. */
const FIRST = 8;

/** "Todo mês": what comes back every month, with what each costs, whether it is paid this month, whether a month is missing and whether its price changed. */
export async function RecurringBlock({ db }: { db: SupabaseClient }) {
  const [rows, totals, changes, categories] = await Promise.all([recurringCosts(db), recurringTotals(db), priceChanges(db), readCategories(db)]);
  // The month that the database calls the current one.
  const today = houseToday();
  const active = changedFirst(rows.filter((r) => r.is_active), changes);
  const paused = rows.filter((r) => !r.is_active);
  const average = formatMoney(totals.monthly_average);
  const paid = paidNow(totals, today);
  const changed = howManyChanged(changes);
  const line = (r: Recurring) => <CostRow key={r.id} r={r} change={changes.find((c) => c.id === r.id)} today={today} categories={categories} />;
  return (
    <Block
      title="Todo mês"
      opens={{
        label: "Nova",
        form: (
          <NoticeForm action={saveRecurring} submit={<SubmitButton className="self-end">Salvar</SubmitButton>}>
            <CostFields categories={categories} />
          </NoticeForm>
        ),
      }}
    >
      {rows.length === 0 ? <Empty>Nenhuma recorrência cadastrada. Os custos que se repetem todo mês aparecem aqui.</Empty> : null}
      {active.length > 0 ? (
        <div className="@container flex flex-col gap-1 pb-1">
          {totals.monthly_average > 0 ? (
            <p className="flex flex-wrap items-baseline gap-x-3">
              <span style={fitted(average, 2.5)} className={figure}>
                {average}
              </span>
              <span className="text-label text-muted">em um mês médio</span>
            </p>
          ) : null}
          <p className="text-label text-muted">
            {paid.said}
            {paid.amount ? (
              <>
                {" · "}
                <span className="text-[min(0.875rem,6vw)] whitespace-nowrap">{paid.amount}</span>
              </>
            ) : null}
          </p>
          {changed ? <p className="text-label text-warning">{changed}</p> : null}
        </div>
      ) : rows.length > 0 ? (
        <Empty>Todas estão pausadas.</Empty>
      ) : null}
      {active.length > 0 ? (
        <Some all={active} first={FIRST} label={`Ver as ${active.length} recorrências`}>
          {line}
        </Some>
      ) : null}
      {paused.length > 0 ? (
        <Fold list label={paused.length === 1 ? "Ver a pausada" : `Ver as ${paused.length} pausadas`}>
          <Rows>{paused.map(line)}</Rows>
        </Fold>
      ) : null}
    </Block>
  );
}

/** From what to what a price went, and when: an arrow and words, in the colour of a warning when it went up. */
const Went = ({ change, className = "" }: { change: PriceChange; className?: string }) => (
  <span className={`block ${change.went === "up" ? "text-warning" : "text-positive"} ${className}`}>
    <Icon name="up" size={14} stroke={2.6} className={`mr-1 inline-block align-[-2px] ${change.went === "up" ? "" : "rotate-180"}`} />
    {priceWords(change).said}
  </span>
);

function CostRow({ r, change, today, categories }: { r: Recurring; change?: PriceChange; today: string; categories: Category[] }) {
  const month = monthOfRow(r, today);
  const amount = amountOf(r);
  return (
    <Row
      quiet={!r.is_active}
      title={r.name}
      meta={whatOf(r)}
      trail={
        <span className="flex items-center justify-end gap-1">
          <span className={`flex flex-col items-end ${r.is_active ? "" : "text-muted"}`}>
            {amount ? (
              <>
                <span className={`font-bold whitespace-nowrap ${amountSize(amount.value)}`}>{amount.value}</span>
                <span className="text-meta text-muted">{amount.note}</span>
              </>
            ) : (
              <>
                <span aria-hidden>—</span>
                <span className="sr-only">sem valor ainda</span>
              </>
            )}
          </span>
          <Icon name="right" size={18} className="shrink-0 text-muted" />
        </span>
      }
      foot={change ? <Went change={change} className={sentenceSize} /> : null}
      edit={{
        look: "line",
        name: `Abrir: ${r.name}`,
        title: r.name,
        action: saveRecurring,
        about: <About r={r} change={change} today={today} />,
        fields: <CostFields r={r} categories={categories} />,
        turn: { action: setRecurringActive, label: r.is_active ? "Pausar" : "Reativar", said: r.is_active ? "Recorrência pausada." : "Recorrência reativada.", values: { id: r.id, active: r.is_active ? "0" : "1" } },
        remove: { action: deleteRecurring, id: r.id, label: "Apagar", confirmLabel: "Confirmar: apagar", also: "Os lançamentos ficam.", said: "Recorrência apagada." },
      }}
    >
      <span className="text-meta text-muted">
        {month.state === "paid" ? (
          <span className={r.is_active ? "text-positive" : ""}>
            <Icon name="check" size={14} stroke={3} className="mr-1 inline-block align-[-2px]" />
            {month.text}
          </span>
        ) : (
          month.text
        )}
        {month.missed ? <span className={r.is_active ? "text-warning" : ""}> · {month.missed}</span> : null}
      </span>
    </Row>
  );
}

/** What the dialog of a recurring cost says of it, and the two ways out. The keyboard starts on the first of them, so that a phone shows the figures and not its keys. */
function About({ r, change, today }: { r: Recurring; change?: PriceChange; today: string }) {
  const { said, missed } = paidWords(r);
  const figures = [
    ...(r.average !== null ? [{ label: "Em média", value: formatMoney(r.average), beside: "por mês" }] : []),
    ...(r.last_amount !== null && r.last_on ? [{ label: "Último", value: formatMoney(r.last_amount), beside: longDay(r.last_on, today.slice(0, 4)) }] : []),
  ];
  return (
    <div className="flex flex-col gap-3 pb-2">
      {figures.length > 0 ? <Beside figures={figures} most={1.75} /> : null}
      {change ? (
        <p className="flex flex-col">
          <Went change={change} className="text-[min(1rem,7vw)] font-semibold" />
          <span className="text-label text-[min(0.875rem,7vw)] text-muted">{priceWords(change).monthly}</span>
        </p>
      ) : null}
      <p>
        {said}
        {missed ? <span className="text-warning"> {missed}</span> : null}
      </p>
      <div className="flex flex-wrap gap-2 *:relative *:grow *:px-[min(1rem,2.5vw)]!">
        <Link data-focus href={monthsHref(r, today)} className={button.secondary}>
          Ver mês a mês
          <LinkPending />
        </Link>
        <Link href={launchHref(r)} className={button.secondary}>
          Lançar agora
          <LinkPending />
        </Link>
      </div>
    </div>
  );
}

function CostFields({ r, categories }: { r?: Recurring; categories: Category[] }) {
  const options = Object.fromEntries(categoriesOf(categories, "expense", (c) => c.id === r?.category_id).map((c) => [c.id, c.is_active ? c.name : `${c.name} (inativa)`]));
  const hint = `nome-${r?.id ?? "nova"}`;
  return (
    <>
      <input type="hidden" name="id" value={r?.id ?? ""} />
      <div className="flex flex-col gap-1">
        <Field label="Nome">
          <input data-focus={r ? undefined : ""} name="name" defaultValue={r?.name} required maxLength={120} autoComplete="off" aria-describedby={hint} className={inputClass} />
        </Field>
        <p id={hint} className="text-meta text-muted">
          Igual à descrição dos lançamentos: é por ela que o app encontra os pagamentos.
        </p>
      </div>
      <div className={sideClass}>
        <Field label="Categoria">
          <Select name="category_id" options={options} value={r?.category_id ?? null} empty={r ? undefined : "Escolha"} />
        </Field>
        <Field label="Forma de pagamento">
          <Select name="payment_method" options={PAYMENT_METHODS} value={r?.payment_method ?? null} empty={r ? undefined : "Escolha"} />
        </Field>
        <Field label="Valor">
          <Select name="amount_kind" options={AMOUNT_KINDS} value={r?.amount_kind ?? "variable"} />
        </Field>
        <Field label="Dia do mês">
          <input type="number" name="due_day" min={1} max={31} defaultValue={r?.due_day ?? ""} placeholder="No cartão, vazio" className={inputClass} />
        </Field>
      </div>
    </>
  );
}
