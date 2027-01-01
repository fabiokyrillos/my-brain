"use client";

import { useRef, useState } from "react";
import { putBack, putOffChore, putOffReminder } from "@/app/put-off";
import { COMPUTER } from "@/lib/computer";
import { type PutOffKind, choices, dayWords, firstDay, lastDay, putOffSaid } from "@/lib/put-off";
import { FIT } from "@/lib/sheet-heights";
import { button } from "./button";
import { useCloseSheet } from "./dialog";
import { type Edit, useEdit } from "./edit-dialog";
import { Field, lineClass } from "./fields";
import { iconButton } from "./icon-button";
import { Icon } from "./icons";
import { inPlace } from "./over";
import { useProblems } from "./problems";
import { useRowAction } from "./row-action";
import { LOOKS, Sheet, type Under, sheetBody, useSheet } from "./sheet";

const ACTIONS = { reminder: putOffReminder, chore: putOffChore };
/** The room that the panel of a computer asks for under its control, with the field of a day in it. */
const ROOM = 330;

/** `time`: the hour that a reminder keeps. `today`: of the member for a reminder, of the house for a chore. */
export type PutOffThing = { kind: PutOffKind; id: string; title: string; today: string; time?: string };

/** Under its control on a computer, or over it when there is no room: 19rem wide, with its right edge, or its left one (`from`). Null on a phone, where it is a sheet. */
function underOf(control: HTMLElement, from: "left" | "right"): Under | null {
  if (!matchMedia(COMPUTER).matches) return null;
  const at = control.getBoundingClientRect();
  const up = innerHeight - at.bottom < ROOM && at.top > innerHeight - at.bottom;
  const wide = 19 * parseFloat(getComputedStyle(document.documentElement).fontSize);
  return { x: (from === "left" ? at.left : at.right - wide) + scrollX, y: (up ? at.top : at.bottom) + scrollY, small: true, up };
}

/** What puts a thing off to a day: its line goes, and the page says so with "Desfazer". */
function usePutOff({ kind, id, today }: PutOffThing, control: React.RefObject<HTMLElement | null>, inside = false) {
  const day = useRef("");
  const { pending, press, problem } = useRowAction(control, {
    id,
    inside,
    said: "Adiado.",
    run: async () => {
      const to = day.current;
      const done = await ACTIONS[kind](id, to);
      return "error" in done ? done : { said: putOffSaid(to, today), undo: () => putBack(kind, id, done) };
    },
  });
  const choose = (to: string) => {
    day.current = to;
    press();
  };
  return { pending, choose, problem };
}

/**
 * The clock of a reminder or a chore that is late or of today: one press on a day puts it off, says so with "Desfazer", and
 * its line goes. A sheet on a phone, a small panel under the control on a computer. `words`: with its word, in the "⋯" of its line.
 */
export function PutOff({ words = false, ...thing }: PutOffThing & { words?: boolean }) {
  const { title } = thing;
  const { open, opener, show, closed } = useSheet();
  const [under, setUnder] = useState<Under | null>(null);
  const { pending, choose, problem } = usePutOff(thing, opener, words);
  const showUnder = (from: HTMLElement) => {
    if (pending) return;
    setUnder(underOf(from, "right"));
    show(from);
  };
  return (
    <>
      <button ref={opener} type="button" aria-haspopup="dialog" aria-label={`Adiar: ${title}`} aria-disabled={pending} aria-busy={pending} onClick={(e) => showUnder(e.currentTarget)} className={words ? button.tonal : `relative z-over ${iconButton.bare} text-muted`}>
        <Icon name="clock" size={words ? 18 : 22} />
        {words ? "Adiar" : null}
      </button>
      {open ? (
        <Sheet title="Adiar" size={FIT} field under={under} closed={closed} opener={opener}>
          <Days {...thing} onChoose={choose} />
        </Sheet>
      ) : null}
      {problem}
    </>
  );
}

/** The name of a reminder or a chore, which answers for its whole line: what it opens has its days to be put off to and "Editar", which takes its place. `note`: what else there is to say of it, under its name. */
export function NameToPutOff({ edit, note, children, ...thing }: PutOffThing & { edit: Edit; note?: string; children: React.ReactNode }) {
  const { opener, show: showEdit, dialog } = useEdit(edit);
  const { open, show, closed } = useSheet();
  const [under, setUnder] = useState<Under | null>(null);
  const { pending, choose, problem } = usePutOff(thing, opener);
  return (
    <>
      <button
        ref={opener}
        type="button"
        aria-haspopup="dialog"
        aria-busy={pending}
        onClick={(e) => {
          if (pending) return;
          setUnder(underOf(e.currentTarget, "left"));
          show();
        }}
        className={LOOKS.line}
      >
        {children}
      </button>
      {open ? (
        <Sheet title={<span className="line-clamp-3 wrap-anywhere">{thing.title}</span>} size={FIT} field under={under} closed={closed} opener={opener}>
          <Days {...thing} onChoose={choose} named note={note}>
            <li>
              <button type="button" aria-haspopup="dialog" onClick={() => inPlace(() => showEdit())} className={`${line} font-semibold`}>
                Editar
              </button>
            </li>
          </Days>
        </Sheet>
      ) : null}
      {dialog}
      {problem}
    </>
  );
}

const line = "press flex min-h-row w-full flex-wrap items-center justify-between gap-x-3 py-1 text-left";

/** The days that are offered, and any other in a field that comes in the place of its line. `named`: the sheet has the name of the thing, and here is what the days are for; `children`: what else is done to it. */
function Days({ title, today, time, onChoose, named = false, note, children }: PutOffThing & { onChoose: (day: string) => void; named?: boolean; note?: string; children?: React.ReactNode }) {
  const close = useCloseSheet();
  const [other, setOther] = useState(false);
  const { check, said } = useProblems();
  const choose = (day: string) => {
    close();
    onChoose(day);
  };
  return (
    <form
      noValidate
      className={sheetBody}
      onSubmit={(e) => {
        e.preventDefault();
        if (check(e)) choose(String(new FormData(e.currentTarget).get("day")));
      }}
    >
      {note ? <p className="-mt-2 shrink-0 text-label font-normal wrap-anywhere text-muted">{note}</p> : null}
      <p className="line-clamp-3 shrink-0 text-meta wrap-anywhere text-muted">{named ? "Adiar para" : title}</p>
      <ul className="-mt-2 shrink-0 divide-y divide-line">
        {choices(today).map(({ label, day }, i) => (
          <li key={day}>
            <button type="button" data-focus={i === 0 ? "" : undefined} onClick={() => choose(day)} className={line}>
              <span className="font-semibold">{label}</span>
              <span className="text-label font-normal text-muted">{dayWords(day, today, time)}</span>
            </button>
          </li>
        ))}
        <li>
          {other ? (
            <div className="flex flex-wrap items-end gap-3 pt-3">
              <div className="min-w-0 flex-1 basis-40">
                <Field label="Dia">
                  <input autoFocus type="date" name="day" required min={firstDay(today)} max={lastDay(today)} defaultValue={firstDay(today)} className={lineClass} />
                </Field>
              </div>
              <button type="submit" className={`${button.primary} min-h-field!`}>
                Adiar
              </button>
            </div>
          ) : (
            <button type="button" aria-expanded={false} onClick={() => setOther(true)} className={`${line} font-semibold`}>
              Escolher dia…
            </button>
          )}
        </li>
        {children}
      </ul>
      {said}
    </form>
  );
}
