"use client";

import { Field, Select, inputClass, lineClass, pairClass } from "@/components/fields";
import { MoreDetails } from "@/components/more-details";
import { WhoseField } from "@/components/whose-field";
import type { Reminder } from "@/lib/pending";
import { localParts } from "@/lib/time";
import { RECURRENCES, RECURRENCE_KEYS, type Recurrence, type Visibility, oneOf } from "@/lib/vocab";

/** What of "Mais detalhes" was filled in, in words. */
function filled(form: FormData) {
  const recurrence = oneOf(RECURRENCE_KEYS, form.get("recurrence")) ?? "none";
  return [recurrence !== "none" && RECURRENCES[recurrence].toLowerCase(), String(form.get("notes") ?? "").trim() && "com notas"].filter((said): said is string => Boolean(said));
}

/** The fields of a reminder around its moment, which is the `children`: what it is of comes first, and after it what has an answer already. */
export function AroundMoment({ title, notes, recurrence, visibility, children }: { title?: string; notes?: string | null; recurrence: string; visibility: string; children: React.ReactNode }) {
  return (
    <>
      <Field label="Lembrar de quê?">
        <input name="title" defaultValue={title} maxLength={200} required autoComplete="off" className={inputClass} />
      </Field>
      {children}
      <WhoseField value={visibility as Visibility} />
      <MoreDetails of="Repetição e notas" filled={filled} open={recurrence !== "none" || Boolean(notes)}>
        <Field label="Repetição">
          <Select name="recurrence" options={RECURRENCES} value={recurrence as Recurrence} />
        </Field>
        <Field label="Notas">
          <textarea name="notes" defaultValue={notes ?? ""} rows={2} maxLength={1000} className={inputClass} />
        </Field>
      </MoreDetails>
    </>
  );
}

/** What a reminder's dialog edits, its day and its hour as they are. Made in the browser when the dialog opens, so that a list does not carry a form for each line. `focus`: the field that it opens on, when it is not the first. */
export function ReminderFields({ r, tz, focus }: { r: Reminder; tz: string; focus?: "date" }) {
  const local = localParts(r.due_at, tz);
  return (
    <>
      <input type="hidden" name="id" value={r.id} />
      <AroundMoment title={r.title} notes={r.notes} recurrence={r.recurrence} visibility={r.visibility}>
        <div className={pairClass}>
          <Field label="Que dia?">
            <input data-focus={focus ? "" : undefined} type="date" name="date" defaultValue={local.date} required className={lineClass} />
          </Field>
          <Field label="Que horas?">
            <input type="time" name="time" defaultValue={local.time} className={lineClass} />
          </Field>
        </div>
      </AroundMoment>
    </>
  );
}
