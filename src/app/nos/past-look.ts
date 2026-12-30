"use server";

import { cookies } from "next/headers";
import { refresh } from "next/cache";
import { requireSession } from "@/lib/session";
import { type Looked, CARDS_COOKIES } from "@/lib/trip-address";

/** How a list of trips is seen on this device: in cards, or in the list that it is until somebody says so. */
export async function showInCards(of: Looked, cards: boolean) {
  await requireSession();
  if (!Object.hasOwn(CARDS_COOKIES, of)) return;
  const kept = await cookies();
  if (cards === true) kept.set(CARDS_COOKIES[of], "1", { path: "/", maxAge: 400 * 24 * 60 * 60, httpOnly: true, sameSite: "lax" });
  else kept.delete(CARDS_COOKIES[of]);
  refresh();
}
