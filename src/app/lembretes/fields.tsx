import type { Edit } from "@/components/edit-dialog";
import type { Reminder } from "@/lib/pending";
import { localParts } from "@/lib/time";
import { updateReminder } from "./actions";
import { ReminderFields } from "./reminder-fields";
import { removeReminder } from "./remove";

/** The dialog of a reminder, wherever it opens: its fields, how a save is undone, and how it is deleted. */
export function reminderEdit(r: Reminder, tz: string, focus?: "date"): Edit {
  const { date, time } = localParts(r.due_at, tz);
  return {
    title: "Editar lembrete",
    action: updateReminder,
    fields: <ReminderFields r={r} tz={tz} focus={focus} />,
    before: { id: r.id, title: r.title, notes: r.notes ?? "", date, time, recurrence: r.recurrence, visibility: r.visibility },
    remove: { action: removeReminder, id: r.id },
  };
}
