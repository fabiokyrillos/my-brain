import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { getHouseholdContext } from '@/hooks/useHouseholdContext';
import type { TravelCountry, Destination } from '@/types/travel';

export function useCountries() {
  return useQuery({
    queryKey: ['travel-countries'],
    queryFn: async () => {
      const { data, error } = await supabase.from('countries').select('*').order('name');
      if (error) throw error;
      return data as TravelCountry[];
    },
    staleTime: 1000 * 60 * 30,
  });
}

export function useDestinations() {
  return useQuery({
    queryKey: ['destinations'],
    queryFn: async () => {
      const { data: destinations, error } = await supabase
        .from('destinations').select('*, country:countries(*)').order('name');
      if (error) throw error;

      const { data: tipCounts } = await supabase.from('tips').select('destination_id');
      const countMap = (tipCounts || []).reduce((acc: Record<string, number>, tip: any) => {
        acc[tip.destination_id] = (acc[tip.destination_id] || 0) + 1;
        return acc;
      }, {});

      return destinations.map(dest => ({ ...dest, tips_count: countMap[dest.id] || 0 })) as Destination[];
    },
  });
}

export function useDestination(id: string) {
  return useQuery({
    queryKey: ['destination', id],
    queryFn: async () => {
      const { data, error } = await supabase.from('destinations').select('*, country:countries(*)').eq('id', id).single();
      if (error) throw error;
      return data as Destination;
    },
    enabled: !!id,
  });
}

export function useCreateDestination() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: { name: string; country_id: string; description?: string; cover_image_url?: string }) => {
      const ctx = await getHouseholdContext();
      const { data: result, error } = await supabase
        .from('destinations').insert({ ...data, user_id: ctx.userId, household_id: ctx.householdId } as any).select().single();
      if (error) throw error;
      return result;
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['destinations'] }); },
  });
}

export function useUpdateDestination() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...data }: { id: string; name?: string; description?: string; is_active?: boolean; cover_image_url?: string | null }) => {
      const { data: result, error } = await supabase.from('destinations').update(data).eq('id', id).select().single();
      if (error) throw error;
      return result;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['destinations'] });
      queryClient.invalidateQueries({ queryKey: ['destination', variables.id] });
    },
  });
}

export function useDeleteDestination() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('destinations').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['destinations'] }); },
  });
}

export function useDestinationVisits(destinationId?: string) {
  return useQuery({
    queryKey: ['destination-visits', destinationId],
    queryFn: async () => {
      const { data, error } = await supabase.from('destination_visits').select('*').eq('destination_id', destinationId!).order('start_date', { ascending: false });
      if (error) throw error;
      return data;
    },
    enabled: !!destinationId,
  });
}

export function useCreateDestinationVisit() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: { destination_id: string; start_date: string; end_date?: string; notes?: string }) => {
      const ctx = await getHouseholdContext();
      const { data: result, error } = await supabase.from('destination_visits').insert({ ...data, user_id: ctx.userId, household_id: ctx.householdId } as any).select().single();
      if (error) throw error;
      return result;
    },
    onSuccess: (_, variables) => { queryClient.invalidateQueries({ queryKey: ['destination-visits', variables.destination_id] }); },
  });
}

export function useUpdateDestinationVisit() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, destinationId, ...updates }: { id: string; destinationId: string; start_date?: string; end_date?: string | null; notes?: string | null }) => {
      const { error } = await supabase.from('destination_visits').update(updates).eq('id', id);
      if (error) throw error;
      return destinationId;
    },
    onSuccess: (destinationId) => {
      queryClient.invalidateQueries({ queryKey: ['destination-visits', destinationId] });
      queryClient.invalidateQueries({ queryKey: ['next-trip'] });
    },
  });
}

export function useDeleteDestinationVisit() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, destinationId }: { id: string; destinationId: string }) => {
      const { error } = await supabase.from('destination_visits').delete().eq('id', id);
      if (error) throw error;
      return destinationId;
    },
    onSuccess: (destinationId) => {
      queryClient.invalidateQueries({ queryKey: ['destination-visits', destinationId] });
      queryClient.invalidateQueries({ queryKey: ['next-trip'] });
    },
  });
}
