"use client";

import { memo } from "react";
import { EditDialog } from "@/components/edit-dialog";
import { bodyLook, cell, headLook, lineLook, openMark, quiet, tableLook } from "@/components/list-table";
import { usePaneList } from "@/components/pane-list";
import { type Sort, SortHead } from "@/components/sort-head";
import { TickButton } from "@/components/tick";
import { methodLabel } from "@/lib/finance";
import type { SortedBy } from "@/lib/money-views";
import { shortDay } from "@/lib/time";
import { type Choice, type Line, amountOf, bankOf, payerOf, toneOf } from "./line";

type LineProps = {
  t: Line;
  year?: string;
  later: boolean;
  /** Chosen, in a list to choose from. */
  on: boolean;
  toggle?: (id: string) => void;
  /** The stop of the keyboard, of all the lines. */
  stop: boolean;
  /** Open beside the list. */
  open: boolean;
  roomy: boolean;
  press: (id: string) => boolean;
};

/** One line, of one height whatever it says: what does not fit is cut, the description first, and is whole for a screen reader. */
const TableLine = memo(function TableLine({ t, year, later, on, toggle, stop, open, roomy, press }: LineProps) {
  const payer = payerOf(t);
  const title = <span className="block truncate font-semibold">{t.description}</span>;
  const tabIndex = stop ? 0 : -1;
  return (
    <tr data-row={t.id} className={lineLook(open)}>
      {toggle ? (
        <td className="pl-1">
          <TickButton wide tabIndex={tabIndex} title={t.description} name={`Escolher: ${t.description}, ${amountOf(t)}`} checked={on} onPress={() => toggle(t.id)} />
        </td>
      ) : null}
      <td className={`${cell} whitespace-nowrap text-muted ${openMark(open)}`}>{shortDay(t.occurred_on, year)}</td>
      <td className={`${cell} w-full max-w-0`}>
        <span className="flex items-baseline gap-2 *:first:min-w-0">
          {t.edit ? (
            <EditDialog {...t.edit} instead={() => press(t.id)} own={{ tabIndex, "aria-current": open ? "true" : undefined, "aria-haspopup": roomy ? undefined : "dialog" }}>
              {title}
            </EditDialog>
          ) : (
            title
          )}
          {t.installment ? <span className={`shrink-0 ${quiet}`}>{t.installment}</span> : null}
          {payer ? <span className={`max-w-1/2 shrink-0 truncate ${quiet}`}>de {payer}</span> : null}
          {later ? <span className={`shrink-0 ${quiet}`}>por vir</span> : null}
        </span>
      </td>
      <td className={cell}>
        <span className="flex max-w-54 items-baseline gap-2 broad:max-w-80">
          <span className="max-w-full shrink-0 truncate">{t.category}</span>
          {t.subcategory ? <span className={`min-w-0 truncate ${quiet}`}>{t.subcategory}</span> : null}
        </span>
      </td>
      <td className={`${cell} max-w-35 truncate`}>{[methodLabel(t.payment_method), bankOf(t)].filter(Boolean).join(" · ")}</td>
      <td className={`${cell} text-right font-semibold whitespace-nowrap tabular-nums ${toneOf(t)}`}>{amountOf(t)}</td>
    </tr>
  );
});

/**
 * The table of a computer. Its heads stay in view under the bar and put it in another order (`sorts`). All its lines are
 * one stop of the keyboard, walked with the arrows, Home and End. Where the window has the room, a line opens beside the
 * list (`EditPane`), and else its dialog; with `choice`, it is chosen or let go. `at`: what the list was asked for; when
 * that changes, what was open is closed. With no rows it is still there, so that it can say what became of the last one.
 */
export function Table({ rows, year, later = false, choice, sorts, at }: { rows: Line[]; year?: string; later?: boolean; choice?: Choice; sorts?: Record<SortedBy, Sort>; at: string }) {
  const { box, id, stop, roomy, press, walk, pane } = usePaneList({ rows, at, words: WORDS });
  return (
    <div ref={box} className="contents">
      {rows.length > 0 ? (
        <table className={`${tableLook} untabled:hidden`}>
          <thead>
            <tr>
              {choice ? (
                <th scope="col" className={`min-w-11 ${headLook.always}`}>
                  <span className="sr-only">Escolher</span>
                </th>
              ) : null}
              {HEADS.map(([name, look]) => {
                const className = `${cell} ${headLook.always} ${name === "Data" ? (year ? "min-w-27" : "min-w-18") : look}`;
                const sort = sorts?.[name];
                return sort ? (
                  <SortHead key={name} label={name} {...sort} end={name === "Valor"} className={className} />
                ) : (
                  <th key={name} scope="col" className={className}>
                    {name}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className={bodyLook} {...walk}>
            {rows.map((t) => (
              <TableLine key={t.id} t={t} year={year} later={later} on={choice?.chosen.has(t.id) ?? false} toggle={choice?.toggle} stop={t.id === stop} open={t.id === id} roomy={roomy} press={press} />
            ))}
          </tbody>
        </table>
      ) : null}
      {pane}
    </div>
  );
}

const WORDS = { previous: "Lançamento anterior", next: "Próximo lançamento", left: "O lançamento saiu desta lista." };

/** The columns. Each is as wide as what it says, and the description has what they leave. */
const HEADS: [SortedBy, string][] = [
  ["Data", ""],
  ["Descrição", "w-full max-w-0"],
  ["Categoria", ""],
  ["Forma", "min-w-35"],
  ["Valor", "min-w-29 text-right"],
];
