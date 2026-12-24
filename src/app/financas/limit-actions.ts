"use server";

import { refresh } from "next/cache";
import { NO_AMOUNT } from "@/lib/finance";
import { limitChanges } from "@/lib/limits";
import { requireSession } from "@/lib/session";
import { isId } from "@/lib/text";

/** "Tetos por categoria": writes the limits that were changed, and takes away the ones that were emptied. */
export async function saveLimits(_: string | null, form: FormData): Promise<string | { done: { text: string } }> {
  const { supabase } = await requireSession();
  const [ids, was, now] = ["category_id", "was", "limit"].map((name) => form.getAll(name).map(String));
  const failed = "Não consegui salvar os tetos. Tente de novo.";
  if (ids.length !== now.length || ids.length !== was.length || !ids.every(isId)) return failed;
  const changes = limitChanges(ids.map((id, i) => ({ id, was: was[i], now: now[i] })));
  if (!changes) return NO_AMOUNT;

  const { set, remove } = changes;
  const saved = set.length > 0 ? await supabase.from("category_limits").upsert(set) : null;
  const gone = remove.length > 0 && !saved?.error ? await supabase.from("category_limits").delete().in("category_id", remove) : null;
  refresh();
  // The category went meanwhile: the dialog is drawn again without it.
  if (saved?.error?.code === "23514") return "Uma das categorias não existe mais, e nada foi salvo. Confira os tetos e salve de novo.";
  if (saved?.error) return failed;
  if (gone?.error) return set.length > 0 ? "Salvei os valores, mas não consegui tirar os tetos que você deixou vazios. Tente de novo." : failed;
  return { done: { text: "Tetos salvos." } };
}
