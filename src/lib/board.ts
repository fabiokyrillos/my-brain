import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { dayText, rows } from "@/lib/house";
import { daysBetween, localParts, relativeDay, todayLocal } from "@/lib/time";

/**
 * The board ("Mural"): short notes of the household on the first page, shared by the page, the agent's tools and the
 * chips. Plain reads and writes under RLS; `done_at` null means that the note is still on the board.
 */

type Db = SupabaseClient;
type Refused = { error: string };
type By = { display_name: string } | null;

export type Note = { id: string; content: string; created_at: string; done_at: string | null; done_by: string | null; author: By; ticked_by: By };

export const NOTE_MAX = 500;
/** How many ticked notes the page shows. */
export const DONE_SHOWN = 50;

const NOTE = "id, content, created_at, done_at, done_by, author:members!created_by(display_name), ticked_by:members!done_by(display_name)";

// Reads.

/** The notes still on the board, newest first. */
export const readBoard = (db: Db) =>
  rows<Note>(db.from("board_notes").select(NOTE).is("done_at", null).order("created_at", { ascending: false }).order("id"), "board");

/** The ticked notes, the latest ticked first, and how many there are in all. */
export async function readTicked(db: Db, limit = 1000) {
  const { data, count, error } = await db
    .from("board_notes")
    .select(NOTE, { count: "exact" })
    .not("done_at", "is", null)
    .order("done_at", { ascending: false })
    .order("id")
    .limit(limit);
  if (error) throw new Error(`ticked notes failed: ${error.message}`);
  return { notes: data as unknown as Note[], count: count ?? 0 };
}

// Words.

/** "hoje", "ontem", "há 12 dias"; the day itself once a month has passed. */
function whenText(at: string, timezone: string) {
  const day = localParts(at, timezone).date;
  const today = todayLocal(timezone);
  return daysBetween(day, today) > 30 ? dayText(day) : relativeDay(day, today);
}

/** Who wrote the note, or who ticked it, and when: "Ana, ontem". */
export const signed = (n: Note, timezone: string) =>
  [(n.done_at ? n.ticked_by : n.author)?.display_name, whenText(n.done_at ?? n.created_at, timezone)].filter(Boolean).join(", ");

/** The note on one line, cut when it is long. */
export function short(content: string, max = 80) {
  const line = content.replace(/\s+/g, " ").trim();
  return line.length > max ? `${line.slice(0, max - 1).trimEnd()}…` : line;
}

// Writes.

/** Writes a new note, or changes the text of the one with `id`. */
export async function saveNote(db: Db, said: string, o: { id?: string; source?: "app" | "whatsapp" } = {}): Promise<{ id: string } | Refused> {
  const content = said.trim();
  if (!content) return { error: "Escreva a nota." };
  if (content.length > NOTE_MAX) return { error: `Uma nota tem no máximo ${NOTE_MAX} caracteres.` };
  const table = db.from("board_notes");
  const { data } = await (o.id ? table.update({ content }).eq("id", o.id) : table.insert({ content, source: o.source ?? "app" })).select("id").maybeSingle();
  return data ? { id: data.id as string } : { error: "Não consegui salvar a nota." };
}

/** Ticks a note (`by`, now unless `at` is given) or puts it back (null). Its text when it changed; throws when the write failed. */
export async function tickNote(db: Db, id: string, tick: { by: string | null; at?: string } | null) {
  const write = db
    .from("board_notes")
    .update(tick ? { done_at: tick.at ?? new Date().toISOString(), done_by: tick.by } : { done_at: null, done_by: null })
    .eq("id", id);
  const [note] = await rows<{ content: string }>((tick ? write.is("done_at", null) : write.not("done_at", "is", null)).select("content"), "tick of a note");
  return note?.content ?? null;
}

/** Deletes a note. Its text when it was there. */
export async function deleteNote(db: Db, id: string) {
  const [note] = await rows<{ content: string }>(db.from("board_notes").delete().eq("id", id).select("content"), "delete of a note");
  return note?.content ?? null;
}

// What a turn of the assistant did here, kept in `messages.data.us`, and its undo.

export type NoteDone =
  | { did: "note" | "note_tick"; id: string }
  /** Put back on the board: who had ticked it, and when. */
  | { did: "note_back"; id: string; by: string | null; at: string };

export const isNoteDone = (d: { did: string }): d is NoteDone => ["note", "note_tick", "note_back"].includes(d.did);

/** Undoes one thing. What was undone, in words, or null when it was already gone. */
export async function undoNote(db: Db, d: NoteDone): Promise<string | null> {
  const content = d.did === "note" ? await deleteNote(db, d.id) : await tickNote(db, d.id, d.did === "note_back" ? { by: d.by, at: d.at } : null);
  return content && `${{ note: "Nota apagada", note_tick: "De volta ao mural", note_back: "Concluída de novo" }[d.did]}: ${short(content)}`;
}

/** The chip of each thing done, like `tripChips`. */
export async function noteChips(db: Db, done: NoteDone[]) {
  const { data } = done.length ? await db.from("board_notes").select("id, content, done_at").in("id", done.map((d) => d.id)) : { data: [] };
  const notes = new Map((data ?? []).map((n) => [n.id as string, n as Pick<Note, "content" | "done_at">]));
  return (d: NoteDone): { text: string; href: string } | { undone: string } => {
    const n = notes.get(d.id);
    if (!n) return { undone: "Nota desfeita." };
    const text = short(n.content);
    if (d.did !== "note" && Boolean(n.done_at) !== (d.did === "note_tick")) return { undone: `${d.did === "note_tick" ? "De volta ao mural" : "Concluída de novo"}: ${text}` };
    return { text: `${{ note: "No mural", note_tick: "Tirada do mural", note_back: "De volta ao mural" }[d.did]}: ${text}`, href: "/#mural" };
  };
}
