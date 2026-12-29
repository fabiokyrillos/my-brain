"use client";

import { useRef, useState } from "react";
import { putBack, putOffChore, putOffReminder } from "@/app/put-off";
import { COMPUTER } from "@/lib/computer";
import { type PutOffKind, choices, dayWords, firstDay, lastDay, putOffSaid } from "@/lib/put-off";
import { FIT } from "@/lib/sheet-heights";
import { button } from "./button";
import { useCloseSheet } from "./dialog";
import { Field, lineClass } from "./fields";
import { iconButton } from "./icon-button";
import { Icon } from "./icons";
import { useProblems } from "./problems";
import { useRowAction } from "./row-action";
import { Sheet, type Under, sheetBody, useSheet } from "./sheet";

const ACTIONS = { reminder: putOffReminder, chore: putOffChore };
/** The room that the panel of a computer asks for under its control, with the field of a day in it. */
const ROOM = 330;

/** `time`: the hour that a reminder keeps. `today`: of the member for a reminder, of the house for a chore. */
type Thing = { kind: PutOffKind; id: string; title: string; today: string; time?: string };

/**
 * The clock of a reminder or a chore that is late or of today: one press on a day puts it off, says so with "Desfazer", and
 * its line goes. A sheet on a phone, a small panel under the control on a computer. `words`: with its word, in the "⋯" of its line.
 */
export function PutOff({ words = false, ...thing }: Thing & { words?: boolean }) {
  const { kind, id, title, today } = thing;
  const { open, opener, show, closed } = useSheet();
  const [under, setUnder] = useState<Under | null>(null);
  const day = useRef("");
  const { pending, press, problem } = useRowAction(opener, {
    id,
    inside: words,
    said: "Adiado.",
    run: async () => {
      const to = day.current;
      const done = await ACTIONS[kind](id, to);
      return "error" in done ? done : { said: putOffSaid(to, today), undo: () => putBack(kind, id, done) };
    },
  });
  const showUnder = (from: HTMLElement) => {
    if (pending) return;
    const at = from.getBoundingClientRect();
    const up = innerHeight - at.bottom < ROOM && at.top > innerHeight - at.bottom;
    // Its right edge is that of the control, 19rem wide.
    const wide = 19 * parseFloat(getComputedStyle(document.documentElement).fontSize);
    setUnder(matchMedia(COMPUTER).matches ? { x: at.right + scrollX - wide, y: (up ? at.top : at.bottom) + scrollY, small: true, up } : null);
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
          <Days
            {...thing}
            onChoose={(to) => {
              day.current = to;
              press();
            }}
          />
        </Sheet>
      ) : null}
      {problem}
    </>
  );
}

const line = "press flex min-h-row w-full flex-wrap items-center justify-between gap-x-3 py-1 text-left";

/** The days that are offered, and any other in a field that comes in the place of its line. */
function Days({ title, today, time, onChoose }: Thing & { onChoose: (day: string) => void }) {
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
      <p className="line-clamp-3 shrink-0 text-meta wrap-anywhere text-muted">{title}</p>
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
      </ul>
      {said}
    </form>
  );
}
