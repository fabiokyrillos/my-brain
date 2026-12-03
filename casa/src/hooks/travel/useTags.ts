import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { getHouseholdContext } from '@/hooks/useHouseholdContext';
import type { TravelTag } from '@/types/travel';

export function useTravelTags() {
  return useQuery({
    queryKey: ['travel-tags'],
    queryFn: async () => {
      const { data, error } = await supabase.from('travel_tags').select('*').order('name');
      if (error) throw error;
      return data as TravelTag[];
    },
  });
}

export function useCreateTravelTag() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: { name: string; color?: string }) => {
      const ctx = await getHouseholdContext();
      const { data: result, error } = await supabase
        .from('travel_tags').insert({ ...data, color: data.color || '#8b5cf6', user_id: ctx.userId, household_id: ctx.householdId } as any).select().single();
      if (error) throw error;
      return result;
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['travel-tags'] }); },
  });
}
