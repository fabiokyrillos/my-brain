"use server";

import { refresh } from "next/cache";
import { headers } from "next/headers";
import { feedAddress } from "@/lib/calendar";
import { memberName, requireSession } from "@/lib/session";

const NOT_MADE = "Não consegui criar o link. Tente de novo.";
const HAS_ONE = "Você já tem um link. Se precisar de outro, use “Trocar o link”.";

/**
 * A new secret link for the member, whose address goes to the page in this answer and nowhere else. With no `replace` it
 * makes only the first one: a page left open since before must not stop, without a word, a link that is in use.
 */
export async function makeLink(replace: boolean): Promise<{ address: string } | { error: string }> {
  const { supabase, userId } = await requireSession();
  const host = (await headers()).get("host");
  if (!host || (await memberName()) === null) return { error: NOT_MADE };

  if (replace !== true) {
    const { data, error } = await supabase.from("calendar_links").select("member_id").eq("member_id", userId);
    if (error) return { error: NOT_MADE };
    if (data.length > 0) {
      refresh();
      return { error: HAS_ONE };
    }
  }
  const { data: secret, error } = await supabase.rpc("calendar_link_new");
  if (error || typeof secret !== "string") {
    console.error("calendar_link_new failed", error?.code);
    return { error: NOT_MADE };
  }
  refresh();
  return { address: feedAddress(host, secret) };
}

/** Deletes the member's link: its address stops working at once. Answers with a line when it could not. */
export async function deleteLink(): Promise<string | null> {
  const { supabase, userId } = await requireSession();
  const { error } = await supabase.from("calendar_links").delete().eq("member_id", userId);
  if (error) return "Não consegui apagar o link. Tente de novo.";
  refresh();
  return null;
}
