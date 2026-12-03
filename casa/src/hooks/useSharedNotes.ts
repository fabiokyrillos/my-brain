import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { getHouseholdContext } from "@/hooks/useHouseholdContext";

export interface SharedNote {
  id: string;
  user_id: string;
  content: string;
  is_done: boolean;
  created_at: string;
  profiles?: {
    display_name: string | null;
    avatar_url: string | null;
  } | null;
}

export const useSharedNotes = () => {
  return useQuery({
    queryKey: ["shared_notes"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("shared_notes" as any)
        .select("*, profiles!shared_notes_user_id_profiles_fkey(display_name, avatar_url)")
        .order("created_at", { ascending: false });
      if (error) {
        // Fallback without join if FK doesn't exist
        const { data: fallback, error: err2 } = await supabase
          .from("shared_notes" as any)
          .select("*")
          .order("created_at", { ascending: false });
        if (err2) throw err2;
        return fallback as unknown as SharedNote[];
      }
      return data as unknown as SharedNote[];
    },
  });
};

export const useCreateSharedNote = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (content: string) => {
      const ctx = await getHouseholdContext();
      const { error } = await supabase
        .from("shared_notes" as any)
        .insert({ content, user_id: ctx.userId, household_id: ctx.householdId } as any);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["shared_notes"] }),
  });
};

export const useToggleSharedNote = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, is_done }: { id: string; is_done: boolean }) => {
      const { error } = await supabase
        .from("shared_notes" as any)
        .update({ is_done } as any)
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["shared_notes"] }),
  });
};

export const useDeleteSharedNote = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("shared_notes" as any)
        .delete()
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["shared_notes"] }),
  });
};
