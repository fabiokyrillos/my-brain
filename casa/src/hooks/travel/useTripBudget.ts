import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { getHouseholdContext } from '@/hooks/useHouseholdContext';

export interface BudgetCategory {
  id: string;
  visit_id: string;
  name: string;
  estimated_amount: number;
  currency: string;
  household_id: string | null;
  user_id: string;
  created_at: string;
  updated_at: string;
  expenses?: BudgetExpense[];
  total_spent?: number;
}

export interface BudgetExpense {
  id: string;
  category_id: string;
  description: string;
  amount: number;
  expense_date: string;
  household_id: string | null;
  user_id: string;
  created_at: string;
}

export function useTripBudgetCategories(visitId: string) {
  return useQuery({
    queryKey: ['trip-budget-categories', visitId],
    queryFn: async () => {
      const { data: categories, error } = await supabase
        .from('trip_budget_categories')
        .select('*')
        .eq('visit_id', visitId)
        .order('created_at');
      if (error) throw error;

      const catIds = categories.map(c => c.id);
      if (catIds.length === 0) return categories.map(c => ({ ...c, expenses: [], total_spent: 0 })) as BudgetCategory[];

      const { data: expenses } = await supabase
        .from('trip_budget_expenses')
        .select('*')
        .in('category_id', catIds)
        .order('expense_date', { ascending: false });

      const expMap: Record<string, BudgetExpense[]> = {};
      for (const exp of (expenses || [])) {
        if (!expMap[exp.category_id]) expMap[exp.category_id] = [];
        expMap[exp.category_id].push(exp as BudgetExpense);
      }

      return categories.map(c => ({
        ...c,
        expenses: expMap[c.id] || [],
        total_spent: (expMap[c.id] || []).reduce((sum, e) => sum + Number(e.amount), 0),
      })) as BudgetCategory[];
    },
    enabled: !!visitId,
  });
}

export function useCreateBudgetCategory() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (data: { visit_id: string; name: string; estimated_amount: number; currency?: string }) => {
      const ctx = await getHouseholdContext();
      const { data: cat, error } = await supabase.from('trip_budget_categories').insert({
        ...data,
        user_id: ctx.userId,
        household_id: ctx.householdId,
      }).select().single();
      if (error) throw error;
      return cat;
    },
    onSuccess: (_, vars) => qc.invalidateQueries({ queryKey: ['trip-budget-categories', vars.visit_id] }),
  });
}

export function useDeleteBudgetCategory() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, visitId }: { id: string; visitId: string }) => {
      const { error } = await supabase.from('trip_budget_categories').delete().eq('id', id);
      if (error) throw error;
      return visitId;
    },
    onSuccess: (visitId) => qc.invalidateQueries({ queryKey: ['trip-budget-categories', visitId] }),
  });
}

export function useAddBudgetExpense() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (data: { category_id: string; description: string; amount: number; expense_date?: string; visitId: string }) => {
      const ctx = await getHouseholdContext();
      const { visitId, ...rest } = data;
      const { error } = await supabase.from('trip_budget_expenses').insert({
        ...rest,
        user_id: ctx.userId,
        household_id: ctx.householdId,
      });
      if (error) throw error;
      return visitId;
    },
    onSuccess: (visitId) => qc.invalidateQueries({ queryKey: ['trip-budget-categories', visitId] }),
  });
}

export function useDeleteBudgetExpense() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, visitId }: { id: string; visitId: string }) => {
      const { error } = await supabase.from('trip_budget_expenses').delete().eq('id', id);
      if (error) throw error;
      return visitId;
    },
    onSuccess: (visitId) => qc.invalidateQueries({ queryKey: ['trip-budget-categories', visitId] }),
  });
}
