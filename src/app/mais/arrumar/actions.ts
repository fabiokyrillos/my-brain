"use server";

import { refresh } from "next/cache";
import type { SupabaseClient } from "@supabase/supabase-js";
import { MANY } from "@/lib/bulk";
import { requireSession } from "@/lib/session";
import { countWords, sent } from "@/lib/tidy";
import { type Before, type Stopped, changeMany } from "../../financas/many-actions";
import { changesOf } from "../../financas/many-changes";
import { readTidy } from "./read";

/** What "Para arrumar" says beside its name, asked for when that is on the screen. */
export async function tidyWords() {
  const { supabase } = await requireSession();
  const { data, error } = await supabase.rpc("finance_tidy_count");
  return error ? null : countWords(data);
}

const CHANGED: Stopped = { changed: true };
const FAILED: Stopped = { error: "Não consegui mudar os lançamentos. Nada foi alterado." };
const NOT_SAID: Stopped = { error: "Não consegui salvar. Tente de novo." };
const failed = (what: string, error: unknown) => console.error(`${what} failed`, error && typeof error === "object" && "code" in error ? error.code : "");

/** The key that nothing in "Para arrumar" has: while it is there, a member is settling a row. */
const SETTLING = "settling";
/** One left behind by an answer that never ended is taken away after this long. */
const STALE = 30_000;

/**
 * One row settled at a time, whoever settles it: what is read in `work` is still so when it is changed. Without it, two
 * members who choose two spellings of one description at once would each change the other's transactions, and neither
 * would be told. Null when the other one took too long.
 */
async function oneAtATime<T>(db: SupabaseClient, work: () => Promise<T>): Promise<T | null> {
  const table = () => db.from("tidy_dismissed");
  for (let tries = 0; tries < 25; tries++) {
    const { data, error } = await table().insert({ key: SETTLING }).select("created_at").single();
    if (data) {
      try {
        return await work();
      } finally {
        await table().delete().eq("key", SETTLING).eq("created_at", data.created_at);
      }
    }
    if (error.code !== "23505") throw error;
    await table().delete().eq("key", SETTLING).lt("created_at", new Date(Date.now() - STALE).toISOString());
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  return null;
}

/**
 * Puts a row in order, by the change of many transactions, with its rules. `stamp`: the row, as the page showed it: when it
 * is no longer so, nothing is changed. `choice`: what `sent` takes.
 */
export async function settle(stamp: string, choice: string): Promise<{ before: Before } | Stopped> {
  const { supabase } = await requireSession();
  try {
    const answer = await oneAtATime(supabase, async () => {
      const row = (await readTidy(supabase)).find((r) => r.stamp === stamp);
      if (!row) return CHANGED;
      const what = sent(row, String(choice));
      if (!what || what.ids.length > MANY) return FAILED;
      const changes = await changesOf(supabase, what.ticked, { only: row.kind, category: row.part === "subcategory" ? row.category : null, instalments: 0 });
      return "error" in changes ? { error: changes.error as string } : changeMany(what.ids, what.ids.length, changes);
    });
    return answer ?? FAILED;
  } catch (error) {
    failed("settle", error);
    return FAILED;
  } finally {
    refresh();
  }
}

/** "Está certo assim", "Não é repetido": the row is not shown again, to either member. */
export async function dismiss(stamp: string): Promise<{ key: string } | Stopped> {
  const { supabase } = await requireSession();
  try {
    const answer = await oneAtATime(supabase, async () => {
      const key = (await readTidy(supabase)).find((r) => r.stamp === stamp)?.key;
      if (!key) return CHANGED;
      const { error } = await supabase.from("tidy_dismissed").insert({ key });
      if (error) throw error;
      return { key };
    });
    return answer ?? NOT_SAID;
  } catch (error) {
    failed("dismiss", error);
    return NOT_SAID;
  } finally {
    refresh();
  }
}

/** Its "Desfazer": the row is shown again. */
export async function showAgain(key: string): Promise<string | null> {
  const { supabase } = await requireSession();
  const { error } = await supabase.from("tidy_dismissed").delete().eq("key", String(key));
  if (error) failed("showAgain", error);
  refresh();
  return error ? "Não consegui desfazer. Tente de novo." : null;
}
