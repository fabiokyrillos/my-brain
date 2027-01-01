"use client";

import { useMemo, useState } from "react";
import { Block, Empty } from "@/components/block";
import { button } from "@/components/button";
import { idForm } from "@/components/delete-form";
import { type Edit, EditDialog } from "@/components/edit-dialog";
import { Icon } from "@/components/icons";
import { bodyLook, cell, headLook, lineLook, openMark, quiet, tableLook } from "@/components/list-table";
import { NoticeForm, type NoticeAction } from "@/components/notice-form";
import { leavePane } from "@/components/pane";
import { usePaneList } from "@/components/pane-list";
import { Reach } from "@/components/reach";
import { Opener } from "@/components/sheet";
import { SortHead } from "@/components/sort-head";
import { SubmitButton } from "@/components/submit-button";
import { COSTS_BY, type CostHead, type CostSort, costHead, monthShortly, readCostSort, sortCosts, wasWords } from "@/lib/commitments";
import { formatMoney, methodLabel, monthName } from "@/lib/finance";
import { openLabel } from "@/lib/folds";
import { MONTHLY, type PriceChange, type Recurring, type RecurringTotals, amountOf, changedCount, paidNow, priceWords } from "@/lib/recurring";
import { deleteRecurring, saveRecurring } from "../actions";
import { useHere } from "./here";

export type CostLine = Recurring & { edit: Edit & { name: string } };

const WORDS = { previous: "Recorrência anterior", next: "Próxima recorrência", left: "A recorrência saiu desta lista." };
const HEADS: [CostHead, string][] = [
  ["Nome", "w-full max-w-0"],
  ["Categoria", ""],
  ["Dia", ""],
  ["Mês", ""],
  ["Valor", "text-right"],
];

/** A new one: what is said of it has its way back, which deletes it. */
const create: NoticeAction = async (previous, typed) => {
  const answer = await saveRecurring(previous, typed);
  if (answer === null || typeof answer === "string" || !answer.id) return answer;
  const { id, done } = answer;
  return { done: { ...done, made: id, undo: () => deleteRecurring(null, idForm(id)) } };
};

const NewCost = ({ fields }: { fields: React.ReactNode }) => (
  <NoticeForm action={create} submit={<SubmitButton className="self-end">Salvar</SubmitButton>}>
    {fields}
  </NoticeForm>
);

/** Where nothing comes back every month yet, on a phone and on a computer. */
export const NoCost = ({ fields, instead }: { fields: React.ReactNode; instead?: (from: HTMLElement | null) => boolean }) => (
  <Empty title="Nenhuma recorrência ainda." opens={{ label: "Nova recorrência", look: "button", dock: null, instead, form: <NewCost fields={fields} /> }}>
    Aluguel, escola, assinaturas: o que se repete todo mês fica aqui, com o que já foi pago e o que falta.
  </Empty>
);

/**
 * "Todo mês". Where there is room for a table: one line each, in the order of the head that was pressed, opened beside it
 * (`usePaneList`). A phone has `CostList` in its place, and from here only the way to a new one, in its "⋯". `fields`:
 * those of a new one; `today`: the day that the database calls the current one.
 */
export function Costs({ lines, changes, totals, today, fields }: { lines: CostLine[]; changes: PriceChange[]; totals: RecurringTotals; today: string; fields: React.ReactNode }) {
  const { params, to } = useHere();
  const order = readCostSort(params.get(COSTS_BY));
  const [unfolded, setUnfolded] = useState(false);
  const active = useMemo(() => sortCosts(lines.filter((r) => r.is_active), order, changes), [lines, order, changes]);
  const paused = useMemo(() => sortCosts(lines.filter((r) => !r.is_active), order, changes), [lines, order, changes]);
  const { box, id, stop, roomy, press, create: createHere, walk, pane } = usePaneList({
    rows: useMemo(() => (unfolded ? [...active, ...paused] : active), [unfolded, active, paused]),
    folded: paused,
    at: order,
    words: WORDS,
    fresh: { title: "Nova recorrência", action: create, fields },
  });
  const shown = unfolded || paused.some((r) => r.id === id);
  /** Another order is another list: what is open beside it is left first. */
  const put = (next: CostSort) => leavePane(() => window.history.replaceState(null, "", to({ [COSTS_BY]: next === "dia" ? "" : next })));

  const paid = paidNow(totals, today);
  const fold = paused.length === 1 ? "Ver a pausada" : `Ver as ${paused.length} pausadas`;
  const month = monthName(today);

  return (
    <div ref={box} className="min-w-0">
      {lines.length > 0 ? (
        // Its place is in the frame, on a phone too, where the table is not.
        <Opener label="Nova recorrência" dock="more" instead={createHere}>
          <NewCost fields={fields} />
        </Opener>
      ) : null}
      <div className="untabled:hidden">
      <Block
        id={MONTHLY}
        title="Todo mês"
        figure={active.length > 0 && totals.monthly_average > 0 ? formatMoney(totals.monthly_average) : null}
        under={
          active.length > 0 ? (
            <>
              {totals.monthly_average > 0 ? "em um mês médio · " : null}
              {paid.said}
              {paid.amount ? (
                <>
                  , <span className="whitespace-nowrap">{paid.amount}</span>
                </>
              ) : null}
              {changes.length > 0 ? (
                <>
                  {" · "}
                  <button type="button" aria-pressed={order === "mudou"} title={changedCount(changes.length)} onClick={() => put(order === "mudou" ? "dia" : "mudou")} className="press relative font-semibold whitespace-nowrap text-warning after:absolute after:-inset-1 hover:underline aria-pressed:underline">
                    {changedCount(changes.length).replace(/ nos últimos meses$/, "")}
                    <span className="sr-only"> nos últimos meses</span>
                  </button>
                </>
              ) : null}
            </>
          ) : null
        }
        action={
          paused.length > 0 ? (
            <button
              type="button"
              aria-expanded={shown}
              className={button.tonal}
              onClick={() => {
                const shut = () => setUnfolded(false);
                if (!shown) setUnfolded(true);
                else if (paused.some((r) => r.id === id)) leavePane(shut);
                else shut();
              }}
            >
              {shown ? openLabel(fold) : fold}
            </button>
          ) : null
        }
      >
        <Reach id={MONTHLY} />
        {lines.length === 0 ? (
          <NoCost fields={fields} instead={createHere} />
        ) : active.length === 0 ? (
          <Empty>Todas estão pausadas.</Empty>
        ) : null}
        {active.length > 0 || shown ? (
          <table className={tableLook}>
            <thead>
              <tr>
                {HEADS.map(([name, look]) => {
                  const label = name === "Mês" ? month.charAt(0).toUpperCase() + month.slice(1) : name;
                  const { next, ...says } = costHead(name, order, label);
                  return <SortHead key={name} label={label} {...says} press={() => put(next)} end={name === "Valor"} className={`${cell} ${headLook.alone} ${look}`} />;
                })}
              </tr>
            </thead>
            <tbody className={bodyLook} {...walk}>
              {(shown ? [...active, ...paused] : active).map((r) => (
                <CostRow key={r.id} r={r} change={changes.find((c) => c.id === r.id)} today={today} stop={r.id === stop} open={r.id === id} roomy={roomy} press={press} />
              ))}
            </tbody>
          </table>
        ) : null}
      </Block>
      </div>
      {pane}
    </div>
  );
}

function CostRow({ r, change, today, stop, open, roomy, press }: { r: CostLine; change?: PriceChange; today: string; stop: boolean; open: boolean; roomy: boolean; press: (id: string) => boolean }) {
  const month = monthShortly(r, today);
  const amount = amountOf(r);
  const up = change?.went === "up";
  const on = r.is_active;
  return (
    <tr data-row={r.id} data-follow="" className={`${lineLook(open)} ${on ? "" : "text-muted"}`}>
      <td className={`${cell} w-full max-w-0 ${openMark(open)}`}>
        <span className="flex items-baseline gap-2 *:first:min-w-0">
          <EditDialog {...r.edit} look="line" instead={() => press(r.id)} own={{ tabIndex: stop ? 0 : -1, "aria-current": open ? "true" : undefined, "aria-haspopup": roomy ? undefined : "dialog" }}>
            <span title={`${r.name} · ${methodLabel(r.payment_method)}`} className="block truncate font-semibold">
              {r.name}
            </span>
          </EditDialog>
          {on ? null : <span className={`shrink-0 ${quiet}`}>pausada</span>}
          {change ? (
            <span title={priceWords(change)} className={`shrink-0 text-meta font-semibold whitespace-nowrap ${up ? "text-warning" : "text-positive"}`}>
              <span aria-hidden>
                <Icon name="up" size={12} stroke={2.6} className={`mr-0.5 inline-block align-[-1px] ${up ? "" : "rotate-180"}`} />
                {wasWords(change)}
              </span>
              <span className="sr-only">{priceWords(change)}</span>
            </span>
          ) : null}
        </span>
      </td>
      <td className={`${cell} text-muted`}>
        <span title={r.category} className="block max-w-32 truncate">
          {r.category}
        </span>
      </td>
      <td className={`${cell} text-muted`}>{r.due_day ?? <None>{r.payment_method === "credit_card" ? "no cartão" : "sem dia"}</None>}</td>
      <td className={`${cell} text-meta whitespace-nowrap text-muted`}>
        <span className={on && month.state === "paid" ? "text-positive" : ""}>
          {month.state === "paid" ? <Icon name="check" size={14} stroke={3} className="mr-1 inline-block align-[-2px]" /> : null}
          {month.text}
          <span className="sr-only">{month.rest}</span>
        </span>
        {month.missed ? <span className={on ? "text-warning" : ""}> · {month.missed}</span> : null}
      </td>
      <td className={`${cell} text-right whitespace-nowrap`}>
        {amount ? (
          <>
            {r.amount_kind === "fixed" ? null : <span className={quiet}>média </span>}
            <span className="font-semibold">{amount.value}</span>
            <span className="sr-only">, {amount.note}</span>
          </>
        ) : (
          <None>sem valor ainda</None>
        )}
      </td>
    </tr>
  );
}

/** A dash, and its words for a screen reader. */
const None = ({ children }: { children: string }) => (
  <>
    <span aria-hidden title={children}>—</span>
    <span className="sr-only">{children}</span>
  </>
);
