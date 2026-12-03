import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { startOfMonth, format } from "date-fns";
import { getHouseholdContext } from "@/hooks/useHouseholdContext";

export interface Budget {
  id: string;
  category: string;
  amount: number;
  month: string;
  created_at: string;
  updated_at: string;
}

export function useBudgets(month?: Date, endMonth?: Date) {
  const queryClient = useQueryClient();
  const monthDate = month ? format(startOfMonth(month), "yyyy-MM-dd") : null;
  const endMonthDate = endMonth ? format(startOfMonth(endMonth), "yyyy-MM-dd") : null;

  const { data: budgets = [], isLoading } = useQuery({
    queryKey: ["budgets", monthDate, endMonthDate],
    queryFn: async () => {
      let query = supabase.from("budgets").select("*");
      if (monthDate && endMonthDate && monthDate !== endMonthDate) {
        query = query.gte("month", monthDate).lte("month", endMonthDate);
      } else if (monthDate) {
        query = query.eq("month", monthDate);
      }
      const { data, error } = await query.order("category");
      if (error) throw error;
      return data as Budget[];
    },
  });

  const createBudget = useMutation({
    mutationFn: async (budget: { category: string; amount: number; month: Date }) => {
      const ctx = await getHouseholdContext();
      const { data, error } = await supabase
        .from("budgets")
        .insert({
          category: budget.category,
          amount: budget.amount,
          month: format(startOfMonth(budget.month), "yyyy-MM-dd"),
          user_id: ctx.userId,
          household_id: ctx.householdId,
        } as any)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["budgets"] }); toast.success("Orçamento criado com sucesso!"); },
    onError: (error: any) => {
      if (error.code === "23505") toast.error("Já existe um orçamento para esta categoria neste mês");
      else toast.error("Erro ao criar orçamento");
    },
  });

  const updateBudget = useMutation({
    mutationFn: async ({ id, amount }: { id: string; amount: number }) => {
      const { data, error } = await supabase.from("budgets").update({ amount }).eq("id", id).select().single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["budgets"] }); toast.success("Orçamento atualizado!"); },
    onError: () => { toast.error("Erro ao atualizar orçamento"); },
  });

  const deleteBudget = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("budgets").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["budgets"] }); toast.success("Orçamento removido!"); },
    onError: () => { toast.error("Erro ao remover orçamento"); },
  });

  return { budgets, isLoading, createBudget, updateBudget, deleteBudget };
}
