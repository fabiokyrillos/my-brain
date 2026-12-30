"use server";

import { refresh } from "next/cache";
import { requireSession } from "@/lib/session";
import { isId } from "@/lib/text";
import { BY_DAY, type BackPart, WHOLE, sayPart, undoPart } from "@/lib/trip-parts";

/** What was done: how many purchases say it now, how many had left the trip, and how "Desfazer" leaves each. */
export type SaidPart = { error: string } | { done: number; left: number; back: BackPart[] };

const FAILED = "Não consegui salvar. Tente de novo.";
const isSaid = (to: unknown): to is string => typeof to === "string" && (to === WHOLE || to === BY_DAY || isId(to));

/** Says of what city of a trip some of its purchases are, or that they are of the whole trip, or of their day again. */
export async function setPart(trip: string, purchases: string[], to: string): Promise<SaidPart> {
  const { supabase } = await requireSession();
  const ids = (Array.isArray(purchases) ? purchases : []).filter((id) => typeof id === "string" && isId(id));
  if (!isId(String(trip)) || ids.length === 0 || !isSaid(to)) return { error: FAILED };
  const done = await sayPart(supabase, trip, ids, to).catch(() => ({ error: FAILED }));
  refresh();
  return "error" in done || done.done > 0 ? done : { error: ids.length === 1 ? "Essa compra não está mais nesta viagem." : "Essas compras não estão mais nesta viagem." };
}

/** "Desfazer": null, or why it could not. */
export async function putPartBack(trip: string, asked: BackPart[]): Promise<string | null> {
  const { supabase } = await requireSession();
  const list = (Array.isArray(asked) ? asked : []).filter((b) => typeof b?.id === "string" && isId(b.id) && isSaid(b.said) && isSaid(b.to));
  if (!isId(String(trip)) || list.length === 0) return FAILED;
  const problem = await undoPart(supabase, trip, list).catch(() => FAILED);
  refresh();
  return problem;
}
