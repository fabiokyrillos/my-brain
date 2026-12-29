import "server-only";
import { refresh } from "next/cache";
import type { SupabaseClient } from "@supabase/supabase-js";
import { type Before, type Thing, readThing } from "@/lib/put-back";
import type { Done } from "@/components/done-line";
import { putBack } from "./undo-actions";

type Refused = { error: string };
/** What an action of "Nós" answers after a save: what the page says, with its way back, and the page to open, if any. */
export type Kept<T = { id: string }> = { saved: T; done: Done; go?: string };

/**
 * Saves a thing, made or edited (`id`), and answers with what the page says of it and the way back, which `withUndo` leaves
 * as it is: what the thing said is read from its row on each side of the save, never from the page, that may be old. When
 * one of the two cannot be read, it was saved and there is no "Desfazer".
 */
export async function keeping<T extends { id: string }>(
  db: SupabaseClient,
  of: Thing,
  id: string | undefined,
  save: () => Promise<T | Refused>,
  words: (saved: T) => Omit<Done, "undo"> & { go?: string; with?: Pick<Before, "visit" | "city"> } = () => ({ text: "Salvo." }),
): Promise<Kept<T> | Refused> {
  const was = id ? await readThing(db, of, id) : null;
  const saved = await save();
  if ("error" in saved) return saved;
  const now = await readThing(db, of, saved.id);
  refresh();
  const { go, with: more, ...done } = words(saved);
  const known = now && now !== "unread" && was !== "unread" && (!id || was);
  return { saved, go, done: known ? { ...done, undo: putBack.bind(null, { of, id: saved.id, was: was ? was.said : null, now, ...more }) } : done };
}

