"use server";

import { cookies } from "next/headers";
import { refresh } from "next/cache";
import { requireSession } from "@/lib/session";
import { CARDS_COOKIE } from "@/lib/trip-address";

/** How "Já fizemos" is seen on this device: in cards, or in the list that it is until somebody says so. */
export async function showPastInCards(cards: boolean) {
  await requireSession();
  const kept = await cookies();
  if (cards === true) kept.set(CARDS_COOKIE, "1", { path: "/", maxAge: 400 * 24 * 60 * 60, httpOnly: true, sameSite: "lax" });
  else kept.delete(CARDS_COOKIE);
  refresh();
}
