import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { getHouseholdContext } from "@/hooks/useHouseholdContext";
import { format, startOfMonth } from "date-fns";

interface SavingsGoal {
  id: string;
  user_id: string;
  title: string;
  target_amount: number;
  current_amount: number;
  month: string;
  created_at: string;
  updated_at: string;
}

export const useSavingsGoals = (currentDate: Date) => {
  const monthStr = format(startOfMonth(currentDate), "yyyy-MM-dd");
  const queryClient = useQueryClient();

  const { data: goals = [], isLoading } = useQuery({
    queryKey: ["savings_goals", monthStr],
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("savings_goals")
        .select("*")
        .eq("month", monthStr)
        .order("created_at", { ascending: true });
      if (error) throw error;
      return data as SavingsGoal[];
    },
  });

  const createGoal = useMutation({
    mutationFn: async (values: { title: string; target_amount: number }) => {
      const ctx = await getHouseholdContext();
      const { error } = await (supabase as any)
        .from("savings_goals")
        .insert({ ...values, user_id: ctx.userId, household_id: ctx.householdId, month: monthStr });
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["savings_goals"] }),
  });

  const updateGoal = useMutation({
    mutationFn: async (values: { id: string; current_amount?: number; target_amount?: number }) => {
      const { id, ...rest } = values;
      const { error } = await (supabase as any)
        .from("savings_goals")
        .update({ ...rest, updated_at: new Date().toISOString() })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["savings_goals"] }),
  });

  const deleteGoal = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await (supabase as any)
        .from("savings_goals")
        .delete()
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["savings_goals"] }),
  });

  return { goals, isLoading, createGoal, updateGoal, deleteGoal };
};
