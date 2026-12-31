import "server-only";
import { cache } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { readChores, rows } from "@/lib/house";
import type { Session } from "@/lib/session";
import { daysBetween, isStale, localParts, todayLocal } from "@/lib/time";

/** What waits for a decision ("Pendências"), and the two reads it shares with the lists that leave those things out. */

export type Reminder = {
  id: string;
  title: string;
  notes: string | null;
  due_at: string;
  recurrence: string;
  visibility: string;
  done_at: string | null;
};
export const REMINDER = "id, title, notes, due_at, recurrence, visibility, done_at";

export type Proposal = { id: string; payload: { title: string; due_at: string; notes?: string | null; recurrence?: string; visibility?: string }; created_at: string; conversations: { id: string; channel: string } | null };

// Once per request: the layout counts what the page lists.

export const activeChores = cache((db: SupabaseClient) => readChores(db));

/** How far back what is done is read: more than the longest day of any time zone. */
const JUST_DONE = 36 * 60 * 60 * 1000;
/** The reminders that the member sees, the open ones first and the oldest of them before, and with them, in the one read of a page, those done just now (`doneReminders`). */
const readReminders = cache((db: SupabaseClient) =>
  rows<Reminder>(
    db.from("reminders").select(REMINDER).or(`done_at.is.null,done_at.gte.${new Date(new Date().getTime() - JUST_DONE).toISOString()}`).order("done_at", { nullsFirst: true }).order("due_at").limit(500),
    "open reminders",
  ),
);

/** The open reminders that the member sees, the oldest first. */
export const openReminders = async (db: SupabaseClient) => (await readReminders(db)).filter((r) => r.done_at === null);

/** Those that were done on a day of the member, the latest first. One that repeats leaves nothing that says it: only its next day moves. */
export const doneReminders = async (db: SupabaseClient, day: string, timezone: string) =>
  (await readReminders(db)).filter((r) => r.done_at !== null && localParts(r.done_at, timezone).date === day).sort((a, b) => b.done_at!.localeCompare(a.done_at!));

/** Whether a reminder has been open for too long, by the member's own days. */
export const isOld = (r: Pick<Reminder, "due_at">, timezone: string) => isStale(daysBetween(todayLocal(timezone), localParts(r.due_at, timezone).date));

export const readPending = cache(async ({ supabase: db, timezone }: Session) => {
  const at = new Date().getTime();
  const [chores, reminders, proposals] = await Promise.all([
    activeChores(db),
    openReminders(db),
    rows<Proposal>(
      db.from("pending_actions").select("id, payload, created_at, conversations(id, channel)").eq("status", "proposed").eq("kind", "reminder").order("created_at").limit(100),
      "proposals",
    ),
  ]);
  const stale = { chores: chores.filter((c) => isStale(c.days_until)), reminders: reminders.filter((r) => isOld(r, timezone)), proposals };
  return { ...stale, count: stale.chores.length + stale.reminders.length + proposals.length, at };
});
