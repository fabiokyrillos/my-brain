import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { getHouseholdContext } from "@/hooks/useHouseholdContext";

export const useOrganizationRecords = (organizationId?: string) => {
  return useQuery({
    queryKey: ["organization_records", organizationId],
    queryFn: async () => {
      let query = supabase.from("organization_records").select("*").order("completed_date", { ascending: false });
      if (organizationId) query = query.eq("organization_id", organizationId);
      const { data, error } = await query;
      if (error) throw error;
      return data;
    },
    enabled: organizationId !== undefined || organizationId === undefined,
  });
};

export const useCreateOrganizationRecord = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (values: { organization_id: string; completed_date: string; completed_by: string; notes?: string }) => {
      const ctx = await getHouseholdContext();
      const { data, error } = await supabase.from("organization_records").insert({ ...values, user_id: ctx.userId, household_id: ctx.householdId, created_by_name: ctx.displayName } as any).select().single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["organization_records"] }); },
  });
};
