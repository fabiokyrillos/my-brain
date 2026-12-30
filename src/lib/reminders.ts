import { shiftMonth } from "./finance.ts";
import { isDate, zonedInstant } from "./time.ts";
import { RECURRENCE_KEYS, type Recurrence, type Visibility, isCardInstalment, oneOf, visibilityOf } from "./vocab.ts";

/** The rules of a reminder that is made, by the conversation or by a page. Tested in reminders.test.ts. */

type Asked = { title?: string | null; notes?: string | null; date?: unknown; time?: string | null; visibility?: unknown; recurrence?: unknown };
export type ReminderRow = { owner_id: string; visibility: Visibility; title: string; notes: string | null; due_at: string; recurrence: Recurrence };

/** The row of a reminder of the member: private unless said, at nine in the morning of their zone when no hour was said. */
export function reminderRow(member: { userId: string; timezone: string }, { title, notes = null, date, time, visibility, recurrence }: Asked): { error: string } | { row: ReminderRow } {
  if (!title || !isDate(date)) return { error: "A reminder needs a title and a date." };
  if (isCardInstalment(`${title} ${notes ?? ""}`)) return { error: "Reminders to pay a card instalment are never created." };
  return {
    row: {
      owner_id: member.userId,
      visibility: visibilityOf(visibility),
      title,
      notes,
      due_at: zonedInstant(date, time ?? "09:00", member.timezone).toISOString(),
      recurrence: oneOf(RECURRENCE_KEYS, recurrence) ?? "none",
    },
  };
}

/** Said of a new one whose moment has passed. The conversation has its own words for it. */
export const PASSED = "Essa hora já passou. Escolha outra.";

/** The first day of the month after that of `date`, both "YYYY-MM-DD". */
export const firstOfNextMonth = (date: string) => `${shiftMonth(date.slice(0, 7), 1)}-01`;
