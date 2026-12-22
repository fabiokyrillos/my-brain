import type { Reminder } from "@/lib/pending";
import { localParts } from "@/lib/time";
import { RECURRENCES, VISIBILITIES } from "@/lib/vocab";
import { Field, Select, inputClass, pairClass } from "@/components/fields";

/** What a reminder's dialog edits. `focus`: the field that it opens on, when it is not the first. */
export function ReminderFields({ r, tz, focus }: { r: Reminder; tz: string; focus?: "date" }) {
  const local = localParts(r.due_at, tz);
  return (
    <>
      <input type="hidden" name="id" value={r.id} />
      <Field label="Título">
        <input name="title" defaultValue={r.title} required className={inputClass} />
      </Field>
      <Field label="Notas">
        <textarea name="notes" defaultValue={r.notes ?? ""} rows={2} className={inputClass} />
      </Field>
      <div className={pairClass}>
        <Field label="Data">
          <input data-focus={focus ? "" : undefined} type="date" name="date" defaultValue={local.date} required className={inputClass} />
        </Field>
        <Field label="Hora">
          <input type="time" name="time" defaultValue={local.time} className={inputClass} />
        </Field>
        <Field label="Repetição">
          <Select name="recurrence" options={RECURRENCES} value={r.recurrence} />
        </Field>
        <Field label="De quem">
          <Select name="visibility" options={VISIBILITIES} value={r.visibility} />
        </Field>
      </div>
    </>
  );
}
