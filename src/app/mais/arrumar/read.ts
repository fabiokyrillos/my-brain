import "server-only";
import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { TidyRow } from "@/lib/tidy";

/** The most rows that one answer of the API has. */
const PAGE = 1000;

/**
 * Everything that asks to be put in order, in the order of `finance_tidy`. `stamp`: what the page says of a row in the
 * place of its ids, which may be thousands; it is another one as soon as anything of the row is.
 */
export async function readTidy(db: SupabaseClient): Promise<(TidyRow & { stamp: string })[]> {
  const rows: TidyRow[] = [];
  for (;;) {
    const { data, error } = await db.rpc("finance_tidy").range(rows.length, rows.length + PAGE - 1);
    if (error) throw new Error(`finance_tidy failed: ${error.message}`);
    rows.push(...(data as TidyRow[]));
    if (data.length < PAGE) break;
  }
  return rows.map((r) => ({ ...r, stamp: createHash("sha256").update(JSON.stringify([r.part, r.key, r.ids, "choices" in r && r.choices])).digest("hex") }));
}
