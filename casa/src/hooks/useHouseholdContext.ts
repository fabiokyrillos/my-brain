import { supabase } from "@/integrations/supabase/client";

export interface HouseholdContext {
  userId: string;
  householdId: string;
  displayName: string;
}

/**
 * Gets the current user's household context for inserts.
 * Returns userId, householdId, and displayName.
 */
export async function getHouseholdContext(): Promise<HouseholdContext> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Usuário não autenticado");

  const { data: membership } = await (supabase as any)
    .from("household_members")
    .select("household_id")
    .eq("user_id", user.id)
    .eq("status", "active")
    .maybeSingle();

  if (!membership?.household_id) throw new Error("Household não encontrado");

  const { data: profile } = await (supabase as any)
    .from("profiles")
    .select("display_name")
    .eq("user_id", user.id)
    .maybeSingle();

  return {
    userId: user.id,
    householdId: membership.household_id,
    displayName: profile?.display_name || user.email?.split("@")[0] || "Usuário",
  };
}
