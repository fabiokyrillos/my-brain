import "server-only";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { DEFAULT_TIMEZONE } from "@/lib/time";

export type Session = Awaited<ReturnType<typeof requireSession>>;

/** The caller's Supabase client (RLS applies) and member profile; sends anyone without a session to /login. */
export async function requireSession() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) redirect("/login");

  const { data: member } = await supabase
    .from("members")
    .select("display_name, timezone")
    .eq("id", userId)
    .maybeSingle();

  return {
    supabase,
    userId,
    timezone: (member?.timezone as string | undefined) ?? DEFAULT_TIMEZONE,
    displayName: (member?.display_name as string | undefined) ?? (data.claims.email as string | undefined) ?? "",
  };
}
