import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";
import { getHouseholdContext } from "@/hooks/useHouseholdContext";

export interface RecurringCost {
  id: string;
  expense_name: string;
  expense_category: string;
  due_day: number;
  cost_type: "fixed" | "variable";
  is_credit_card: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export const useRecurringCosts = () => {
  const queryClient = useQueryClient();

  const { data: recurringCosts = [], isLoading } = useQuery({
    queryKey: ["recurring-costs"],
    queryFn: async () => {
      const { data, error } = await supabase.from("recurring_costs").select("*").eq("is_active", true).order("due_day", { ascending: true });
      if (error) throw error;
      return data as RecurringCost[];
    },
  });

  const addRecurringCost = useMutation({
    mutationFn: async (cost: Omit<RecurringCost, "id" | "created_at" | "updated_at" | "is_active">) => {
      const ctx = await getHouseholdContext();
      const { data, error } = await supabase.from("recurring_costs").insert({ ...cost, user_id: ctx.userId, household_id: ctx.householdId } as any).select().single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["recurring-costs"] }); toast({ title: "Custo recorrente adicionado", description: "O custo foi adicionado com sucesso." }); },
    onError: () => { toast({ title: "Erro ao adicionar", description: "Não foi possível adicionar o custo recorrente.", variant: "destructive" }); },
  });

  const updateRecurringCost = useMutation({
    mutationFn: async ({ id, ...updates }: Partial<RecurringCost> & { id: string }) => {
      console.log("Updating recurring cost:", id, updates);
      const { data, error } = await supabase.from("recurring_costs").update(updates as any).eq("id", id).select().single();
      if (error) { console.error("Update error:", error); throw error; }
      return data;
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["recurring-costs"] }); toast({ title: "Custo atualizado", description: "O custo foi atualizado com sucesso." }); },
    onError: (err) => { console.error("Mutation error:", err); toast({ title: "Erro ao atualizar", description: "Não foi possível atualizar o custo recorrente.", variant: "destructive" }); },
  });

  const deleteRecurringCost = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("recurring_costs").update({ is_active: false }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["recurring-costs"] }); toast({ title: "Custo removido", description: "O custo foi removido do acompanhamento." }); },
    onError: () => { toast({ title: "Erro ao remover", description: "Não foi possível remover o custo recorrente.", variant: "destructive" }); },
  });

  return { recurringCosts, isLoading, addRecurringCost, updateRecurringCost, deleteRecurringCost };
};
