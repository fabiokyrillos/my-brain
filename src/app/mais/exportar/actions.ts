"use server";

import { refresh } from "next/cache";
import { EXPORT_REMINDER } from "@/lib/export";
import { idFrom } from "@/lib/ids";
import { firstOfNextMonth, reminderRow } from "@/lib/reminders";
import { requireMember } from "@/lib/session";
import { todayLocal } from "@/lib/time";
import { hasExportReminder } from "./read";

const NOT_MADE = { error: "Não consegui criar o lembrete. Tente de novo." };

/**
 * "Lembrar todo mês": one reminder of the member, unless they have one open with that title. Two presses at once give the
 * same id to the row, so the database keeps one; an id that a reminder already done holds gives way to the next.
 */
export async function remindMonthly(): Promise<{ error: string } | { id: string } | { has: true }> {
  const { supabase: db, userId, timezone } = await requireMember();
  const date = firstOfNextMonth(todayLocal(timezone));
  const made = reminderRow({ userId, timezone }, { title: EXPORT_REMINDER, date, visibility: "private", recurrence: "monthly" });
  if ("error" in made) return NOT_MADE;

  let id = idFrom(`${userId} ${EXPORT_REMINDER} ${date}`);
  for (let tries = 0; tries < 12; tries++) {
    const has = await hasExportReminder(db, userId);
    if (has === null) return NOT_MADE;
    if (has) {
      refresh();
      return { has };
    }
    const { error } = await db.from("reminders").insert({ id, ...made.row });
    if (!error) {
      refresh();
      return { id };
    }
    if (error.code !== "23505") return NOT_MADE;
    id = idFrom(id);
  }
  return NOT_MADE;
}
