"use server";

import { cookies } from "next/headers";
import { refresh } from "next/cache";
import { requireSession } from "@/lib/session";
import { LIST_COOKIE } from "@/lib/where-map";

/** How "Para onde foi" is seen on this device: as the list, or as the map that it is until somebody says so. */
export async function showWhereInList(list: boolean) {
  await requireSession();
  const kept = await cookies();
  if (list === true) kept.set(LIST_COOKIE, "1", { path: "/", maxAge: 400 * 24 * 60 * 60, httpOnly: true, sameSite: "lax" });
  else kept.delete(LIST_COOKIE);
  refresh();
}
