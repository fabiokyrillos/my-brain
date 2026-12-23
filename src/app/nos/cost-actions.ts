"use server";

import { refresh } from "next/cache";
import { requireSession } from "@/lib/session";
import { isId } from "@/lib/text";
import { addPurchases, addedWords, takePurchases, takenWords } from "@/lib/trip-costs";

/** What was done, in words, and the purchases that "Desfazer" puts back. */
export type Changed = { error: string } | { text: string; ids: string[] };

const FAILED = "Não consegui salvar. Tente de novo.";
const listOf = (ids: unknown) => (Array.isArray(ids) ? ids.filter((id): id is string => typeof id === "string" && isId(id)) : []);

/** Gives purchases to a trip: from the sheet, or the "Desfazer" of one that was taken from it. */
export async function giveToTrip(trip: string, purchases: string[]): Promise<Changed> {
  const { supabase } = await requireSession();
  const done = await addPurchases(supabase, String(trip), listOf(purchases)).catch(() => ({ error: FAILED }));
  refresh();
  if ("error" in done) return done;
  const text = addedWords({ added: done.added.length, already: done.already, left: done.left });
  return done.added.length + done.already > 0 ? { text, ids: done.added } : { error: `${text || FAILED}.` };
}

/** Takes back what was given to the trip by hand: one purchase, or the "Desfazer" of the sheet. */
export async function takeFromTrip(trip: string, purchases: string[]): Promise<Changed> {
  const { supabase } = await requireSession();
  const ids = listOf(purchases);
  const done = await takePurchases(supabase, String(trip), ids).catch(() => ({ error: FAILED }));
  refresh();
  if ("error" in done) return done;
  if (done.taken.length === 0) return { text: "Já tinha saído da viagem", ids: [] };
  return { text: ids.length === 1 ? await takenWords(supabase, String(trip), ids[0]).catch(() => "Compra tirada da viagem") : "Compras tiradas da viagem", ids: done.taken };
}
