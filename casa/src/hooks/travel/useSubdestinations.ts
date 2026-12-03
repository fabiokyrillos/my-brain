import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { getHouseholdContext } from '@/hooks/useHouseholdContext';
import type { Subdestination } from '@/types/travel';

export function useSubdestinations(destinationId?: string) {
  return useQuery({
    queryKey: ['subdestinations', destinationId],
    queryFn: async () => {
      let query = supabase.from('subdestinations').select('*').order('name');
      if (destinationId) query = query.eq('destination_id', destinationId);
      const { data, error } = await query;
      if (error) throw error;

      const { data: tipCounts } = await supabase.from('tips').select('subdestination_id');
      const countMap = (tipCounts || []).reduce((acc: Record<string, number>, tip: any) => {
        if (tip.subdestination_id) acc[tip.subdestination_id] = (acc[tip.subdestination_id] || 0) + 1;
        return acc;
      }, {});

      return data.map(sub => ({ ...sub, tips_count: countMap[sub.id] || 0 })) as Subdestination[];
    },
  });
}

export function useSubdestinationChildren(parentId: string) {
  return useQuery({
    queryKey: ['subdestination-children', parentId],
    queryFn: async () => {
      const { data, error } = await supabase.from('subdestinations').select('*').eq('parent_subdestination_id', parentId).order('name');
      if (error) throw error;

      const { data: tipCounts } = await supabase.from('tips').select('subdestination_id');
      const countMap = (tipCounts || []).reduce((acc: Record<string, number>, tip: any) => {
        if (tip.subdestination_id) acc[tip.subdestination_id] = (acc[tip.subdestination_id] || 0) + 1;
        return acc;
      }, {});

      return data.map(sub => ({ ...sub, tips_count: countMap[sub.id] || 0 })) as Subdestination[];
    },
    enabled: !!parentId,
  });
}

export function useSubdestination(id: string) {
  return useQuery({
    queryKey: ['subdestination', id],
    queryFn: async () => {
      const { data, error } = await supabase.from('subdestinations').select('*, destination:destinations(*, country:countries(*))').eq('id', id).single();
      if (error) throw error;

      if (data.parent_subdestination_id) {
        const { data: parent } = await supabase.from('subdestinations').select('*, destination:destinations(*, country:countries(*))').eq('id', data.parent_subdestination_id).single();
        return { ...data, parent } as Subdestination;
      }
      return data as Subdestination;
    },
    enabled: !!id,
  });
}

export function useCreateSubdestination() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: { name: string; destination_id?: string; parent_subdestination_id?: string; description?: string; cover_image_url?: string }) => {
      const ctx = await getHouseholdContext();
      const { data: result, error } = await supabase
        .from('subdestinations').insert({ ...data, user_id: ctx.userId, household_id: ctx.householdId } as any).select().single();
      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['subdestinations'] });
      queryClient.invalidateQueries({ queryKey: ['subdestination-children'] });
    },
  });
}

export function useDeleteSubdestination() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('subdestinations').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['subdestinations'] });
      queryClient.invalidateQueries({ queryKey: ['subdestination-children'] });
    },
  });
}
