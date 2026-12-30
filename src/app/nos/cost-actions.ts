"use server";

import { refresh } from "next/cache";
import { requireSession } from "@/lib/session";
import { isId } from "@/lib/text";
import { type Back, addPurchases, addedWords, putBack, takeOut } from "@/lib/trip-costs";
import { WHOLE } from "@/lib/trip-parts";

/** What was done, in words, and how "Desfazer" leaves each purchase. */
export type Changed = { error: string } | { text: string; back: Back[] };

const FAILED = "Não consegui salvar. Tente de novo.";
const listOf = (ids: unknown) => (Array.isArray(ids) ? ids.filter((id): id is string => typeof id === "string" && isId(id)) : []);

/** Gives purchases to a trip, from the sheet. */
export async function giveToTrip(trip: string, purchases: string[]): Promise<Changed> {
  const { supabase } = await requireSession();
  const done = await addPurchases(supabase, String(trip), listOf(purchases)).catch(() => ({ error: FAILED }));
  refresh();
  if ("error" in done) return done;
  const text = addedWords({ added: done.added.length, already: done.already, left: done.left });
  return done.added.length + done.already > 0 ? { text, back: done.added } : { error: `${text || FAILED}.` };
}

/** The "x" of a purchase. */
export async function takeFromTrip(trip: string, purchase: string): Promise<Changed> {
  const { supabase } = await requireSession();
  if (!isId(String(trip)) || !isId(String(purchase))) return { error: FAILED };
  const done = await takeOut(supabase, trip, purchase).catch(() => ({ error: FAILED }));
  refresh();
  return "error" in done ? done : { text: done.text, back: done.back ? [done.back] : [] };
}

/** What had been said of the purchase comes back from the browser: nothing, or a trip and one of its cities, or all of it. */
const isSaidIn = (said: Back["said"]) => said == null || (isId(String(said.trip)) && (said.part === WHOLE || isId(String(said.part))));

/** "Desfazer" of either: null, or why it could not. */
export async function undoTrip(trip: string, asked: Back[]): Promise<string | null> {
  const { supabase } = await requireSession();
  const list = (Array.isArray(asked) ? asked : []).filter((b) => typeof b?.id === "string" && isId(b.id) && ["hand", "none", "dates"].includes(b.to) && isSaidIn(b.said));
  if (!isId(String(trip)) || list.length === 0) return FAILED;
  const done = await putBack(supabase, trip, list).catch(() => ({ error: FAILED }));
  refresh();
  if (typeof done === "object") return done.error;
  return done ? null : `${list.length === 1 ? "Essa compra já é de outra viagem, ou não existe" : "Essas compras já são de outra viagem, ou não existem"} mais.`;
}
