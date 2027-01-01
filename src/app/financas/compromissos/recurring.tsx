import Link from "next/link";
import type { SupabaseClient } from "@supabase/supabase-js";
import { button } from "@/components/button";
import { Field, Select, inputClass, sideClass } from "@/components/fields";
import { Figures } from "@/components/figure";
import { Icon } from "@/components/icons";
import { LinkPending } from "@/components/link-pending";
import type { Edit } from "@/components/edit-dialog";
import { type Category, categoriesOf, formatMoney, readCategories } from "@/lib/finance";
import { houseToday } from "@/lib/house";
import {
  AMOUNT_KINDS,
  type PriceChange,
  type Recurring,
  differenceWords,
  launchHref,
  monthsHref,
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
import type { CostList } from "./cost-list";
import type { Costs } from "./costs";

/** What "Todo mês" shows. */
export async function readRecurring(db: SupabaseClient) {
  const [rows, changes, totals, categories] = await Promise.all([recurringCosts(db), recurringChanges(db), recurringTotals(db), readCategories(db)]);
  return { rows, changes, totals, categories };
}

/** "Todo mês": what comes back every month, with what each costs, whether it is paid this month, whether one is missing and whether its price changed. `List`: the table of a computer, or the list of a phone. */
export function RecurringBlock({ List, rows, changes, totals, categories }: { List: typeof Costs | typeof CostList } & Awaited<ReturnType<typeof readRecurring>>) {
  // The month that the database calls the current one.
  const today = houseToday();
  return <List lines={rows.map((r) => ({ ...r, edit: editOf(r, changes.find((c) => c.id === r.id), today, categories) }))} changes={changes} totals={totals} today={today} fields={<CostFields categories={categories} />} />;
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
      <p className="text-label font-normal text-muted">{whatOf(r)}</p>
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
