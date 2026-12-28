import Link from "next/link";
import type { SupabaseClient } from "@supabase/supabase-js";
import { amountSize } from "@/components/amount-row";
import { Row, Rows } from "@/components/block";
import { button } from "@/components/button";
import { Fold } from "@/components/fold";
import { Field, Select, inputClass, sideClass } from "@/components/fields";
import { Figure, Figures } from "@/components/figure";
import { Icon } from "@/components/icons";
import { LinkPending } from "@/components/link-pending";
import type { Edit } from "@/components/edit-dialog";
import { type Category, categoriesOf, formatMoney, readCategories } from "@/lib/finance";
import { houseToday } from "@/lib/house";
import {
  AMOUNT_KINDS,
  type PriceChange,
  type Recurring,
  amountOf,
  changedCount,
  changedFirst,
  differenceWords,
  launchHref,
  monthOfRow,
  monthsHref,
  paidNow,
  paidWords,
  priceWords,
  recurringChanges,
  recurringCosts,
  recurringTotals,
  whatOf,
} from "@/lib/recurring";
import { longDay } from "@/lib/time";
import { PAYMENT_METHODS } from "@/lib/vocab";
import { deleteRecurring, saveRecurring, setRecurringActive } from "../actions";
import { Costs } from "./costs";
import { Some } from "./some";

/** The costs that stand before the fold. */
const FIRST = 8;

/** What `RecurringBlock` shows. */
export async function readRecurring(db: SupabaseClient) {
  const [rows, changes, totals, categories] = await Promise.all([recurringCosts(db), recurringChanges(db), recurringTotals(db), readCategories(db)]);
  return { rows, changes, totals, categories };
}

/** "Todo mês": what comes back every month, with what each costs, whether it is paid this month, whether a month is missing and whether its price changed. */
export function RecurringBlock({ rows, changes, totals, categories }: Awaited<ReturnType<typeof readRecurring>>) {
  // The month that the database calls the current one.
  const today = houseToday();
  const active = changedFirst(rows.filter((r) => r.is_active), changes);
  const paused = rows.filter((r) => !r.is_active);
  const average = formatMoney(totals.monthly_average);
  const paid = paidNow(totals, today);
  const changeOf = (r: Recurring) => changes.find((c) => c.id === r.id);
  const line = (r: Recurring) => <CostRow key={r.id} r={r} change={changeOf(r)} today={today} edit={edits.get(r.id)!} />;
  const edits = new Map(rows.map((r) => [r.id, editOf(r, changeOf(r), today, categories)]));
  return (
    <Costs lines={rows.map((r) => ({ ...r, edit: edits.get(r.id)! }))} changes={changes} totals={totals} today={today} fields={<CostFields categories={categories} />}>
      {active.length > 0 ? (
        <div className="flex flex-col gap-1 pb-1">
          {totals.monthly_average > 0 ? <Figure as="words" value={average} beside="em um mês médio" /> : null}
          <p className="text-label text-muted">
            {paid.said}
            {paid.amount ? (
              <>
                {" · "}
                <span className="fit-label/6 whitespace-nowrap">{paid.amount}</span>
              </>
            ) : null}
          </p>
          {changes.length > 0 ? <p className="text-label text-warning">{changedCount(changes.length)}</p> : null}
        </div>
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
    </Costs>
  );
}

/** What its dialog has, and what is open beside the table of a computer. A save is undone by sending `before`. */
const editOf = (r: Recurring, change: PriceChange | undefined, today: string, categories: Category[]): Edit & { name: string } => ({
  name: `Abrir: ${r.name}`,
  title: r.name,
  action: saveRecurring,
  about: <About r={r} change={change} today={today} />,
  fields: <CostFields r={r} categories={categories} />,
  before: { id: r.id, name: r.name, category_id: r.category_id, payment_method: r.payment_method, amount_kind: r.amount_kind, due_day: r.due_day === null ? "" : String(r.due_day) },
  turn: {
    action: setRecurringActive,
    label: r.is_active ? "Pausar" : "Reativar",
    said: r.is_active ? "Recorrência pausada." : "Recorrência reativada.",
    values: { id: r.id, active: r.is_active ? "0" : "1" },
    back: { id: r.id, active: r.is_active ? "1" : "0" },
  },
  remove: { action: deleteRecurring, id: r.id, label: "Apagar", confirmLabel: "Confirmar: apagar", also: "Os lançamentos ficam.", said: "Recorrência apagada." },
});

function CostRow({ r, change, today, edit }: { r: Recurring; change?: PriceChange; today: string; edit: Edit & { name: string } }) {
  const month = monthOfRow(r, today);
  const amount = amountOf(r);
  return (
    <Row
      quiet={!r.is_active}
      foot={change ? <Price change={change} /> : null}
      title={r.name}
      meta={whatOf(r)}
      trail={
        <span className={`flex flex-col items-end ${r.is_active ? "" : "text-muted"}`}>
          {amount ? (
            <>
              <span className={`font-semibold whitespace-nowrap ${amountSize(amount.value)}`}>{amount.value}</span>
              <span className="text-meta text-muted">{amount.note}</span>
            </>
          ) : (
            <>
              <span aria-hidden>—</span>
              <span className="sr-only">sem valor ainda</span>
            </>
          )}
        </span>
      }
      edit={{ ...edit, look: "line" }}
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

/** From what to what its price went, and when: the arrow and the words say it, not the colour alone. */
function Price({ change }: { change: PriceChange }) {
  const up = change.went === "up";
  return (
    <p className={`fit-meta/5.5 leading-(--text-meta--line-height) ${up ? "text-warning" : "text-positive"}`}>
      <Icon name="up" size={14} stroke={2.6} className={`mr-1 inline-block align-[-2px] ${up ? "" : "rotate-180"}`} />
      {priceWords(change)}
    </p>
  );
}

/** What the dialog of a recurring cost says of it, and the two ways out. The keyboard starts on the first of them, so that a phone shows the figures and not its keys. */
function About({ r, change, today }: { r: Recurring; change?: PriceChange; today: string }) {
  const { said, missed } = paidWords(r);
  const figures = [
    ...(r.average !== null ? [{ label: "Em média", value: formatMoney(r.average), note: "por mês" }] : []),
    ...(r.last_amount !== null && r.last_on ? [{ label: "Último", value: formatMoney(r.last_amount), note: longDay(r.last_on, today.slice(0, 4)) }] : []),
  ];
  return (
    <div className="flex flex-col gap-3 pb-2">
      {figures.length > 0 ? <Figures size="m" figures={figures} /> : null}
      {change ? (
        <div>
          <Price change={change} />
          <p className="fit-body/5.5 font-semibold">{differenceWords(change)}</p>
        </div>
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
