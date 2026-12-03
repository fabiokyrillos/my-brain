import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { getCurrentUserId } from "@/hooks/useAuth";

export const useHousehold = () => {
  return useQuery({
    queryKey: ["household"],
    queryFn: async () => {
      const userId = await getCurrentUserId();
      const { data, error } = await (supabase as any)
        .from("household_members")
        .select("household_id, status, households(id, name, owner_id)")
        .eq("user_id", userId)
        .eq("status", "active")
        .maybeSingle();
      if (error) throw error;
      return data ? { householdId: data.household_id, household: data.households, isOwner: data.households?.owner_id === userId } : null;
    },
  });
};

export const useHouseholdMembers = () => {
  return useQuery({
    queryKey: ["household_members"],
    queryFn: async () => {
      const userId = await getCurrentUserId();
      // Get user's household first
      const { data: membership } = await (supabase as any)
        .from("household_members")
        .select("household_id")
        .eq("user_id", userId)
        .eq("status", "active")
        .maybeSingle();
      if (!membership) return [];
      
      const { data: members, error } = await (supabase as any)
        .from("household_members")
        .select("*")
        .eq("household_id", membership.household_id)
        .eq("status", "active");
      if (error) throw error;
      if (!members || members.length === 0) return [];

      // Fetch profiles separately (no FK between household_members and profiles)
      const userIds = members.map((m: any) => m.user_id);
      const { data: profiles } = await (supabase as any)
        .from("profiles")
        .select("user_id, display_name, avatar_url")
        .in("user_id", userIds);

      // Merge profiles into members
      return members.map((m: any) => {
        const profile = (profiles || []).find((p: any) => p.user_id === m.user_id);
        return { ...m, profiles: profile || { display_name: null, avatar_url: null } };
      });
    },
  });
};

export const useHouseholdInvites = () => {
  return useQuery({
    queryKey: ["household_invites"],
    queryFn: async () => {
      const userId = await getCurrentUserId();
      const { data: membership } = await (supabase as any)
        .from("household_members")
        .select("household_id")
        .eq("user_id", userId)
        .eq("status", "active")
        .maybeSingle();
      if (!membership) return [];

      const { data, error } = await (supabase as any)
        .from("household_invites")
        .select("*")
        .eq("household_id", membership.household_id)
        .eq("status", "pending");
      if (error) throw error;
      return data || [];
    },
  });
};

export const useSendInvite = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ email, displayName }: { email: string; displayName?: string }) => {
      const userId = await getCurrentUserId();
      const { data: membership } = await (supabase as any)
        .from("household_members")
        .select("household_id")
        .eq("user_id", userId)
        .eq("status", "active")
        .maybeSingle();
      if (!membership) throw new Error("Você não pertence a nenhum grupo");

      const insertData: any = {
        household_id: membership.household_id,
        invited_email: email.toLowerCase().trim(),
        invited_by: userId,
      };
      if (displayName) insertData.display_name = displayName;

      const { data, error } = await (supabase as any)
        .from("household_invites")
        .insert(insertData)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["household_invites"] });
    },
  });
};
export const useDeleteInvite = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (inviteId: string) => {
      const { error } = await (supabase as any)
        .from("household_invites")
        .delete()
        .eq("id", inviteId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["household_invites"] });
    },
  });
};

export const usePendingInvites = () => {
  return useQuery({
    queryKey: ["pending_invites_for_me"],
    queryFn: async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user?.email) return [];

      const { data, error } = await (supabase as any)
        .from("household_invites")
        .select("*, households(name)")
        .eq("invited_email", user.email.toLowerCase())
        .eq("status", "pending");
      if (error) throw error;
      return data || [];
    },
  });
};

export const useAcceptInvite = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (inviteId: string) => {
      const { data, error } = await (supabase as any).rpc("accept_household_invite", {
        _invite_id: inviteId,
      });
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["household"] });
      queryClient.invalidateQueries({ queryKey: ["household_members"] });
      queryClient.invalidateQueries({ queryKey: ["pending_invites_for_me"] });
      // Invalidate all data queries so they re-fetch with new household
      queryClient.invalidateQueries();
    },
  });
};

export const useHouseholdId = () => {
  const { data } = useHousehold();
  return data?.householdId as string | undefined;
};
