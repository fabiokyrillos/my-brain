import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { format } from "date-fns";
import { getHouseholdContext } from "@/hooks/useHouseholdContext";

export interface MealPlan {
  id: string;
  user_id: string;
  date: string;
  meal_type: string;
  description: string;
  created_at: string;
  created_by_name?: string | null;
}

export const useMealPlans = (weekStart: Date, weekEnd: Date) => {
  const startStr = format(weekStart, "yyyy-MM-dd");
  const endStr = format(weekEnd, "yyyy-MM-dd");

  return useQuery({
    queryKey: ["meal_plans", startStr, endStr],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("meal_plans" as any)
        .select("*")
        .gte("date", startStr)
        .lte("date", endStr)
        .order("date", { ascending: true });
      if (error) throw error;
      return data as unknown as MealPlan[];
    },
  });
};

export const useUpsertMealPlan = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { date: string; meal_type: string; description: string; existingId?: string }) => {
      const ctx = await getHouseholdContext();

      if (input.existingId) {
        const { error } = await supabase
          .from("meal_plans" as any)
          .update({ description: input.description } as any)
          .eq("id", input.existingId);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from("meal_plans" as any)
          .insert({ date: input.date, meal_type: input.meal_type, description: input.description, user_id: ctx.userId, household_id: ctx.householdId, created_by_name: ctx.displayName } as any);
        if (error) throw error;
      }
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["meal_plans"] }),
  });
};

export const useDeleteMealPlan = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("meal_plans" as any)
        .delete()
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["meal_plans"] }),
  });
};
