"use client";

import { memo, useCallback, useEffect, useEffectEvent, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { type Done, useSay } from "@/components/done-line";
import { EditDialog } from "@/components/edit-dialog";
import { EditPane } from "@/components/edit-pane";
import { light } from "@/components/motion";
import { askPane, isRoomy, leavePane, useRoomy } from "@/components/pane";
import { type Sort, SortHead } from "@/components/sort-head";
import { TickButton } from "@/components/tick";
import { hasUnsaved } from "@/components/unsaved";
import { methodLabel } from "@/lib/finance";
import type { SortedBy } from "@/lib/money-views";
import { shortDay } from "@/lib/time";
import { type Choice, type Line, amountOf, bankOf, payerOf, toneOf } from "./line";

const cell = "px-2 py-1";
const quiet = "text-meta text-muted";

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
    <tr
      data-line={t.id}
      className={`answers relative h-9 scroll-mt-[calc(var(--top)+2.25rem)] scroll-mb-16 ${open ? "bg-card" : "focus-within:bg-sunken hover:bg-sunken"} [&_button]:scroll-mt-[calc(var(--top)+3rem)] [&_button]:scroll-mb-16`}
    >
      {toggle ? (
        <td className="pl-1">
          <TickButton wide tabIndex={tabIndex} title={t.description} name={`Escolher: ${t.description}, ${amountOf(t)}`} checked={on} onPress={() => toggle(t.id)} />
        </td>
      ) : null}
      <td className={`${cell} whitespace-nowrap text-muted ${open ? "shadow-[inset_3px_0_0_var(--color-sun)]" : ""}`}>{shortDay(t.occurred_on, year)}</td>
      <td className={cell}>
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
        <span className="flex items-baseline gap-2">
          <span className="max-w-full shrink-0 truncate">{t.category}</span>
          {t.subcategory ? <span className={`min-w-0 truncate ${quiet}`}>{t.subcategory}</span> : null}
        </span>
      </td>
      <td className={`${cell} truncate`}>{[methodLabel(t.payment_method), bankOf(t)].filter(Boolean).join(" · ")}</td>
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
  const box = useRef<HTMLDivElement>(null);
  const say = useSay();
  const roomy = useRoomy();
  const [picked, setPicked] = useState<{ id: string; at: string } | null>(null);
  const [held, setHeld] = useState<string | null>(null);
  const id = picked?.at === at ? picked.id : null;
  const place = rows.findIndex((t) => t.id === id);

  /** The line that is open, as it was last seen, and where: a save may take it off the list. */
  const [last, setLast] = useState<{ line: Line; place: number } | null>(null);
  if (place >= 0 && (last?.line !== rows[place] || last.place !== place)) setLast({ line: rows[place], place });
  const open = id === null ? null : place >= 0 ? rows[place] : last?.line.id === id ? last.line : null;

  const buttonOf = (line: string | undefined) => (line ? box.current?.querySelector<HTMLElement>(`[data-line="${line}"] button`) : null);
  /** The answer to a save, until the list that comes with it is here. */
  const saved = useRef<Done | null>(null);

  const show = useCallback((line: string) => setPicked({ id: line, at }), [at]);
  const press = useCallback(
    (line: string) => {
      if (!isRoomy()) return false;
      if (line === id) document.querySelector<HTMLElement>("[data-pane] form :is(input:not([type=hidden]), select)")?.focus();
      else if (id) askPane(() => show(line));
      else leavePane(() => show(line));
      return true;
    },
    [id, show],
  );
  const closed = (back: boolean) => {
    flushSync(() => setPicked(null));
    if (back && open) (buttonOf(open.id) ?? buttonOf(rows[Math.min(last?.place ?? 0, rows.length - 1)]?.id))?.focus();
  };

  useEffect(() => {
    if (id && place >= 0) box.current?.querySelector(`[data-line="${id}"]`)?.scrollIntoView({ block: "nearest", behavior: "instant" });
    // Where it is now, when it is opened or the page has another width.
  }, [id, place, roomy]);

  /** The list that came does not have the line that is open. */
  const missed = useEffectEvent(() => {
    // Something was typed since: it stays, and its save says what became of it.
    if (!saved.current && hasUnsaved(document.querySelector("[data-pane]"))) return;
    const done = saved.current;
    saved.current = null;
    if (!done?.removed) say(done ? { ...done, text: "Salvo. O lançamento saiu desta lista." } : { text: "O lançamento saiu desta lista." });
    flushSync(() => setPicked(null));
    const next = buttonOf(rows[Math.min(last?.place ?? 0, rows.length - 1)]?.id) ?? box.current?.closest("section")?.querySelector<HTMLElement>("h2");
    next?.focus();
  });
  const arrived = useEffectEvent(() => {
    if (id === null) return;
    // After what is being drawn now.
    if (place < 0) return void queueMicrotask(() => missed());
    if (!saved.current) return;
    saved.current = null;
    const row = box.current?.querySelector<HTMLElement>(`[data-line="${id}"]`);
    if (row) light(row);
  });
  useEffect(() => arrived(), [rows, id]);

  const stop = rows.some((t) => t.id === held) ? held : id && place >= 0 ? id : rows[0]?.id;

  return (
    <div ref={box} className="contents">
      {rows.length > 0 ? (
        <table className="w-full table-fixed border-separate border-spacing-0 text-left untabled:hidden">
          <thead>
            <tr>
              {choice ? (
                <th scope="col" className={`w-11 ${headLook}`}>
                  <span className="sr-only">Escolher</span>
                </th>
              ) : null}
              {HEADS.map(([name, look]) => {
                const className = `${cell} ${headLook} ${name === "Data" ? (year ? "w-27" : "w-18") : look}`;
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
          <tbody
            className="[&>tr>td]:border-b [&>tr>td]:border-line"
            onFocus={(e) => {
              const line = e.target.closest<HTMLElement>("[data-line]")?.dataset.line;
              if (line) setHeld(line);
            }}
            onKeyDown={(e) => {
              const from = e.target instanceof HTMLElement && e.target.matches("button") ? e.target.closest<HTMLElement>("[data-line]") : null;
              if (!from || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
              const now = rows.findIndex((t) => t.id === from.dataset.line);
              const to = { ArrowDown: now + 1, ArrowUp: now - 1, Home: 0, End: rows.length - 1 }[e.key];
              if (to === undefined) return;
              e.preventDefault();
              buttonOf(rows[to]?.id)?.focus();
            }}
          >
            {rows.map((t) => (
              <TableLine key={t.id} t={t} year={year} later={later} on={choice?.chosen.has(t.id) ?? false} toggle={choice?.toggle} stop={t.id === stop} open={t.id === id} roomy={roomy} press={press} />
            ))}
          </tbody>
        </table>
      ) : null}
      {open?.edit ? (
        <EditPane
          of={open.id}
          edit={open.edit}
          previous={place > 0 ? () => show(rows[place - 1].id) : null}
          next={place >= 0 && place < rows.length - 1 ? () => show(rows[place + 1].id) : null}
          closed={closed}
          saved={(done) => {
            const { before, action } = open.edit!;
            // As the form was before it was changed, by the same action.
            const undo = done.removed || !before ? undefined : async () => ((await action(null, formOf(before))) as string | null);
            const said = { ...done, undo };
            saved.current = said;
            say(said);
          }}
        />
      ) : null}
    </div>
  );
}

const formOf = (values: Record<string, string>) => {
  const data = new FormData();
  for (const [name, value] of Object.entries(values)) data.set(name, value);
  return data;
};

const headLook = "sticky top-(--top) z-peek h-9 border-b border-line bg-paper text-label text-muted";
/** The columns, and their widths where a page is as narrow as it gets, 640 px. */
const HEADS: [SortedBy, string][] = [
  ["Data", ""],
  ["Descrição", ""],
  ["Categoria", "w-[21%]"],
  ["Forma", "w-35"],
  ["Valor", "w-29 text-right"],
];
