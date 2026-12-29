"use client";

import { useId, useState } from "react";
import { pill } from "@/components/button";
import { making } from "@/components/delete-form";
import { Checked, lineClass } from "@/components/fields";
import { NoticeForm, type NoticeAction } from "@/components/notice-form";
import { SubmitButton } from "@/components/submit-button";
import { clock, dayOffers, hasPassed, hourOffers, remindWords } from "@/lib/reminder-days";
import { PASSED } from "@/lib/reminders";
import { addDays, localParts } from "@/lib/time";
import { createReminder, deleteReminder } from "./actions";
import { AroundMoment } from "./reminder-fields";

const make = making(createReminder, deleteReminder);
/** What a new one begins with, when it is not with nothing: what was suggested. */
export type Begun = { title: string; notes: string | null; time: string; recurrence: string; visibility: string };

/** "Novo lembrete": three questions, of which two have an answer already, and a button that says what it does. `action`: what makes it, when it is an answer to something. */
export function NewReminder({ tz, begun, action = make }: { tz: string; begun?: Begun; action?: NoticeAction }) {
  // eslint-disable-next-line react-hooks/purity -- the clock is of the browser, and the form is only made when it is opened
  const now = Date.now();
  const today = localParts(new Date(now), tz).date;
  const [day, setDay] = useState(() => addDays(today, 1));
  const [time, setTime] = useState(begun?.time ?? "09:00");
  const save: NoticeAction = async (previous, form) => {
    const [date, hour] = [String(form.get("date") ?? ""), String(form.get("time") ?? "")];
    return date && hour && hasPassed(date, hour, tz, Date.now()) ? PASSED : action(previous, form);
  };
  const hours = hourOffers(day, tz, now);
  const move = (to: string) => {
    setDay(to);
    // An hour that is gone for that day gives way to the first that is not.
    if (to && time && hasPassed(to, time, tz, Date.now())) setTime(hourOffers(to, tz, Date.now())[0] ?? "");
  };
  return (
    <NoticeForm
      action={save}
      submit={
        <SubmitButton className="self-end whitespace-normal">
          {remindWords(day, time, today)}
        </SubmitButton>
      }
    >
      <AroundMoment title={begun?.title} notes={begun?.notes} recurrence={begun?.recurrence ?? "none"} visibility={begun?.visibility ?? "private"}>
        <Pick name="date" type="date" question="Que dia?" other="Outro dia" field="Outro dia" value={day} min={today} offers={dayOffers(today).map((o) => ({ label: o.label, value: o.day }))} choose={move} />
        <Pick name="time" type="time" question="Que horas?" other="Outra" field="Outra hora" value={time} offers={hours.map((value) => ({ label: clock(value), value }))} choose={setTime} />
      </AroundMoment>
    </NoticeForm>
  );
}

/** A question with a few answers as pills, and any other in a field of its own, which the last pill opens. */
function Pick({ name, type, question, other, field, value, min, offers, choose }: { name: string; type: "date" | "time"; question: string; other: string; field: string; value: string; min?: string; offers: { label: string; value: string }[]; choose: (value: string) => void }) {
  const id = useId();
  const [own, setOwn] = useState(false);
  const [pressed, setPressed] = useState(false);
  // What is none of the offers has nowhere else to be seen.
  const open = own || !offers.some((o) => o.value === value);
  return (
    <div role="group" aria-labelledby={id} className="flex min-w-0 flex-col gap-1.5">
      <span id={id} className="text-label">
        {question}
      </span>
      <div className="flex flex-wrap gap-2">
        {offers.map((o) => (
          <button
            key={o.label}
            type="button"
            aria-pressed={!open && o.value === value}
            onClick={() => {
              setOwn(false);
              choose(o.value);
            }}
            className={pill(!open && o.value === value)}
          >
            {o.label}
          </button>
        ))}
        <button
          type="button"
          aria-pressed={open}
          aria-expanded={open}
          onClick={() => {
            setOwn(true);
            setPressed(true);
          }}
          className={pill(open)}
        >
          {other}
        </button>
      </div>
      {open ? (
        <Checked>
          <input type={type} name={name} aria-label={field} autoFocus={pressed} value={value} min={min} required onChange={(e) => choose(e.target.value)} className={lineClass} />
        </Checked>
      ) : (
        <input type="hidden" name={name} value={value} />
      )}
    </div>
  );
}
