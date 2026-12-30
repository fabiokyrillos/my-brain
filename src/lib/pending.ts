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

/** The open reminders that the member sees, the oldest first. */
export const openReminders = cache((db: SupabaseClient) =>
  rows<Reminder>(db.from("reminders").select(REMINDER).is("done_at", null).order("due_at").limit(500), "open reminders"),
);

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
