import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { getHouseholdContext } from "@/hooks/useHouseholdContext";

export interface Shortcut {
  id: string;
  shortcut_key: string;
  label: string;
  icon: string;
  route: string;
  section: string;
  sort_order: number;
  created_at: string;
}

export const useShortcuts = () => {
  const queryClient = useQueryClient();

  const { data: shortcuts = [], isLoading } = useQuery({
    queryKey: ["user-shortcuts"],
    queryFn: async () => {
      const { data, error } = await supabase.from("user_shortcuts").select("*").order("sort_order", { ascending: true });
      if (error) throw error;
      return data as Shortcut[];
    },
  });

  const addShortcut = useMutation({
    mutationFn: async (shortcut: Omit<Shortcut, "id" | "created_at">) => {
      const ctx = await getHouseholdContext();
      const { error } = await supabase.from("user_shortcuts").insert([{ ...shortcut, user_id: ctx.userId, household_id: ctx.householdId } as any]);
      if (error) throw error;
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["user-shortcuts"] }); toast.success("Atalho adicionado!"); },
  });

  const removeShortcut = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("user_shortcuts").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["user-shortcuts"] }); toast.success("Atalho removido!"); },
  });

  return { shortcuts, isLoading, addShortcut, removeShortcut };
};
