import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { getHouseholdContext } from '@/hooks/useHouseholdContext';

export type TripDetailType = 'flight' | 'hotel' | 'transfer' | 'car_rental' | 'insurance' | 'restaurant' | 'activity' | 'other';

export interface TripDetail {
  id: string;
  visit_id: string;
  type: TripDetailType;
  title: string;
  content: string | null;
  confirmation_code: string | null;
  start_datetime: string | null;
  end_datetime: string | null;
  location: string | null;
  link: string | null;
  household_id: string | null;
  user_id: string;
  created_at: string;
  updated_at: string;
}

export const useTripDetails = (visitId?: string) => {
  return useQuery({
    queryKey: ['trip-details', visitId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('trip_details' as any)
        .select('*')
        .eq('visit_id', visitId!)
        .order('start_datetime', { ascending: true, nullsFirst: false });
      if (error) throw error;
      return (data || []) as unknown as TripDetail[];
    },
    enabled: !!visitId,
  });
};

export const useTripDetailsByVisitIds = (visitIds: string[]) => {
  return useQuery({
    queryKey: ['trip-details-multi', visitIds],
    queryFn: async () => {
      if (visitIds.length === 0) return [];
      const { data, error } = await supabase
        .from('trip_details' as any)
        .select('*')
        .in('visit_id', visitIds)
        .order('start_datetime', { ascending: true, nullsFirst: false });
      if (error) throw error;
      return (data || []) as unknown as TripDetail[];
    },
    enabled: visitIds.length > 0,
  });
};

export const useCreateTripDetail = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (detail: Omit<TripDetail, 'id' | 'created_at' | 'updated_at' | 'household_id' | 'user_id'>) => {
      const ctx = await getHouseholdContext();
      const { data, error } = await supabase
        .from('trip_details' as any)
        .insert({ ...detail, user_id: ctx.userId, household_id: ctx.householdId } as any)
        .select()
        .single();
      if (error) throw error;
      return data as unknown as TripDetail;
    },
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ['trip-details', vars.visit_id] });
      qc.invalidateQueries({ queryKey: ['trip-details-multi'] });
    },
  });
};

export const useUpdateTripDetail = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...updates }: Partial<TripDetail> & { id: string }) => {
      const { error } = await supabase
        .from('trip_details' as any)
        .update({ ...updates, updated_at: new Date().toISOString() } as any)
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['trip-details'] });
      qc.invalidateQueries({ queryKey: ['trip-details-multi'] });
    },
  });
};

export const useDeleteTripDetail = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('trip_details' as any)
        .delete()
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['trip-details'] });
      qc.invalidateQueries({ queryKey: ['trip-details-multi'] });
    },
  });
};
