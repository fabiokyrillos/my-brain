import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { getHouseholdContext } from "@/hooks/useHouseholdContext";

export interface ImportantDate {
  id: string;
  user_id: string;
  title: string;
  event_date: string;
  is_recurring: boolean;
  category: string;
  created_at: string;
}

export const useImportantDates = () => {
  return useQuery({
    queryKey: ["important_dates"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("important_dates" as any)
        .select("*")
        .order("event_date", { ascending: true });
      if (error) throw error;
      return data as unknown as ImportantDate[];
    },
  });
};

export const useCreateImportantDate = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { title: string; event_date: string; is_recurring: boolean; category: string }) => {
      const ctx = await getHouseholdContext();
      const { error } = await supabase
        .from("important_dates" as any)
        .insert({ ...input, user_id: ctx.userId, household_id: ctx.householdId } as any);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["important_dates"] }),
  });
};

export const useUpdateImportantDate = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { id: string; title: string; event_date: string; is_recurring: boolean; category: string }) => {
      const { id, ...updates } = input;
      const { error } = await supabase
        .from("important_dates" as any)
        .update(updates as any)
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["important_dates"] }),
  });
};

export const useDeleteImportantDate = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("important_dates" as any)
        .delete()
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["important_dates"] }),
  });
};
