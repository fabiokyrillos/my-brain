"use server";

import { refresh } from "next/cache";
import { type Before, putThingBack } from "@/lib/put-back";
import { requireSession } from "@/lib/session";

/** "Desfazer" of a save in "Nós": a line when it did not. */
export async function putBack(before: Before): Promise<string | null> {
  const { supabase } = await requireSession();
  const problem = await putThingBack(supabase, before);
  refresh();
  return problem;
}
