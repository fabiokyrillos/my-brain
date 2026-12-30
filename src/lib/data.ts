import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { embed, entryEmbeddingText, toVector } from "@/lib/ai/openai";
import type { ReminderRow } from "@/lib/reminders";

/** Writes shared by the agent's tools and the screens. Every call runs as the caller, so RLS applies. */

type Db = SupabaseClient;

function escapeLike(value: string) {
  return value.replace(/[\\%_]/g, (c) => `\\${c}`);
}

/** The caller's own person with this name (case-insensitive), created when new. */
export async function personId(db: Db, ownerId: string, name: string, visibility: string): Promise<string | null> {
  const clean = name.trim().replace(/\s+/g, " ").slice(0, 80);
  if (!clean) return null;
  const find = () =>
    db.from("people").select("id").eq("owner_id", ownerId).ilike("name", escapeLike(clean)).limit(1).maybeSingle();

  const found = await find();
  if (found.data) return found.data.id as string;

  const created = await db.from("people").insert({ owner_id: ownerId, name: clean, visibility }).select("id").single();
  if (created.data) return created.data.id as string;
  // A concurrent insert won the unique index (owner_id, lower(name)): read it back.
  const again = await find();
  return (again.data?.id as string | undefined) ?? null;
}

/** Replaces the people linked to an entry. */
export async function setEntryPeople(db: Db, ownerId: string, entryId: string, names: string[], visibility: string) {
  await db.from("entry_people").delete().eq("entry_id", entryId);
  const ids = new Set<string>();
  for (const name of names.slice(0, 10)) {
    const id = await personId(db, ownerId, name, visibility);
    if (id) ids.add(id);
  }
  if (ids.size > 0) {
    await db.from("entry_people").insert([...ids].map((person_id) => ({ entry_id: entryId, person_id })));
  }
}

/** Computes the embedding of one entry; leaves it null on failure, for a later backfill. */
export async function embedEntry(db: Db, id: string, summary: string | null, rawText: string) {
  const vectors = await embed([entryEmbeddingText(summary, rawText)]);
  await db
    .from("entries")
    .update({ embedding: vectors ? toVector(vectors[0]) : null })
    .eq("id", id);
  return Boolean(vectors);
}

/** Embeds up to five of the caller's older entries that still have no embedding. */
export async function backfillEmbeddings(db: Db, ownerId: string, exceptIds: string[] = []) {
  let query = db
    .from("entries")
    .select("id, summary, raw_text")
    .eq("owner_id", ownerId)
    .is("embedding", null)
    .order("created_at", { ascending: false })
    .limit(5);
  if (exceptIds.length > 0) query = query.not("id", "in", `(${exceptIds.join(",")})`);
  const { data } = await query;
  if (!data || data.length === 0) return 0;

  const vectors = await embed(data.map((e) => entryEmbeddingText(e.summary, e.raw_text)));
  if (!vectors) return 0;
  await Promise.all(
    data.map((e, i) => db.from("entries").update({ embedding: toVector(vectors[i]) }).eq("id", e.id)),
  );
  return data.length;
}

/** "Criar" on a suggested reminder (the app's card or a "sim" on WhatsApp): creates it, marks the suggestion confirmed. */
export async function confirmSuggestion(db: Db, ownerId: string, id: string) {
  const { data: action } = await db
    .from("pending_actions")
    .select("id, kind, payload, status")
    .eq("id", id)
    .maybeSingle();
  if (!action || action.status !== "proposed" || action.kind !== "reminder") return null;

  const p = action.payload as Record<string, unknown>;
  const { data: reminder } = await db
    .from("reminders")
    .insert({
      owner_id: ownerId,
      visibility: p.visibility === "household" ? "household" : "private",
      title: String(p.title),
      notes: typeof p.notes === "string" ? p.notes : null,
      due_at: String(p.due_at),
      recurrence: typeof p.recurrence === "string" ? p.recurrence : "none",
      entry_id: typeof p.entry_id === "string" ? p.entry_id : null,
    })
    .select("id, title, due_at")
    .single();
  if (!reminder) return null;
  await db
    .from("pending_actions")
    .update({ status: "confirmed", result: { reminder_id: reminder.id }, resolved_at: new Date().toISOString() })
    .eq("id", action.id);
  return reminder as { id: string; title: string; due_at: string };
}

/**
 * "Escolher outro dia" on a suggested reminder: creates what was filled in, in the place of what was suggested. The
 * suggestion is answered first, so that two presses never make two reminders; one that could not be made leaves it as it was.
 */
export async function confirmChanged(db: Db, ownerId: string, id: string, row: ReminderRow) {
  const { data: taken } = await db
    .from("pending_actions")
    .update({ status: "confirmed", resolved_at: new Date().toISOString() })
    .eq("id", id)
    .eq("kind", "reminder")
    .eq("status", "proposed")
    .select("payload")
    .maybeSingle();
  if (!taken) return null;
  const { entry_id } = taken.payload as Record<string, unknown>;
  const { data: reminder } = await db
    .from("reminders")
    .insert({ ...row, owner_id: ownerId, entry_id: typeof entry_id === "string" ? entry_id : null })
    .select("id")
    .single();
  await db
    .from("pending_actions")
    .update(reminder ? { result: { reminder_id: reminder.id } } : { status: "proposed", resolved_at: null })
    .eq("id", id);
  return reminder as { id: string } | null;
}

/** "Dispensar" on a suggested reminder. */
export async function dismissSuggestion(db: Db, id: string) {
  const { data } = await db
    .from("pending_actions")
    .update({ status: "cancelled", resolved_at: new Date().toISOString() })
    .eq("id", id)
    .eq("status", "proposed")
    .select("id, payload");
  return data?.[0] ?? null;
}
