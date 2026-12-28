"use client";

import { Field, Select, inputClass, pairClass } from "@/components/fields";
import type { Reminder } from "@/lib/pending";
import { localParts } from "@/lib/time";
import { RECURRENCES, VISIBILITIES } from "@/lib/vocab";

/** What a reminder's dialog edits; with no `r`, a new one, which is for nine in the morning unless said. Made in the browser when the dialog opens, so that a list does not carry a form for each line. `focus`: the field that it opens on, when it is not the first. */
export function ReminderFields({ r, tz, focus }: { r?: Reminder; tz: string; focus?: "date" }) {
  const local = r ? localParts(r.due_at, tz) : { date: undefined, time: "09:00" };
  return (
    <>
      {r ? <input type="hidden" name="id" value={r.id} /> : null}
      <Field label="Título">
        <input name="title" defaultValue={r?.title} maxLength={200} required className={inputClass} />
      </Field>
      <Field label="Notas">
        <textarea name="notes" defaultValue={r?.notes ?? ""} rows={2} maxLength={1000} className={inputClass} />
      </Field>
      <div className={pairClass}>
        <Field label="Data">
          <input data-focus={focus ? "" : undefined} type="date" name="date" defaultValue={local.date} required className={inputClass} />
        </Field>
        <Field label="Hora">
          <input type="time" name="time" defaultValue={local.time} className={inputClass} />
        </Field>
        <Field label="Repetição">
          <Select name="recurrence" options={RECURRENCES} value={r?.recurrence ?? "none"} />
        </Field>
        <Field label="De quem">
          <Select name="visibility" options={VISIBILITIES} value={r?.visibility ?? "private"} />
        </Field>
      </div>
    </>
  );
}
