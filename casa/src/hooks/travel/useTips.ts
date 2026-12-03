import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { signTipPhotoUrls } from '@/lib/tipPhotoUrl';
import { markLocalTipChange } from '@/lib/tipLocalChanges';
import type { Tip, TipFormData, TravelCategory, TravelTag, TipPhoto, TipCost, TipPriority, TipStatus, TipSource, PhotoType } from '@/types/travel';

interface TipsFilter {
  destination_id?: string;
  subdestination_id?: string;
  category_id?: string;
  tag_id?: string;
  status?: TipStatus;
  cost?: TipCost;
  priority?: TipPriority;
  search?: string;
}

export function useTips(filters?: TipsFilter) {
  return useQuery({
    queryKey: ['tips', filters],
    queryFn: async () => {
      let query = supabase
        .from('tips')
        .select('*, destination:destinations(*, country:countries(*)), subdestination:subdestinations(*)')
        .order('created_at', { ascending: false });

      if (filters?.destination_id) query = query.eq('destination_id', filters.destination_id);
      if (filters?.subdestination_id) query = query.eq('subdestination_id', filters.subdestination_id);
      if (filters?.status) query = query.eq('status', filters.status);
      if (filters?.cost) query = query.eq('cost', filters.cost);
      if (filters?.priority) query = query.eq('priority', filters.priority);

      const { data: tips, error } = await query;
      if (error) throw error;

      const tipIds = tips.map(t => t.id);
      if (tipIds.length === 0) return [] as Tip[];

      const [categoriesResult, tagsResult, photosResult] = await Promise.all([
        supabase.from('tip_categories').select('tip_id, category:travel_categories(*)').in('tip_id', tipIds),
        supabase.from('tip_tags').select('tip_id, tag:travel_tags(*)').in('tip_id', tipIds),
        supabase.from('tip_photos').select('*').in('tip_id', tipIds),
      ]);

      const categoriesMap = (categoriesResult.data || []).reduce((acc: Record<string, TravelCategory[]>, item: any) => {
        if (!acc[item.tip_id]) acc[item.tip_id] = [];
        acc[item.tip_id].push(item.category);
        return acc;
      }, {});

      const tagsMap = (tagsResult.data || []).reduce((acc: Record<string, TravelTag[]>, item: any) => {
        if (!acc[item.tip_id]) acc[item.tip_id] = [];
        acc[item.tip_id].push(item.tag);
        return acc;
      }, {});

      const signedPhotos = await signTipPhotoUrls((photosResult.data || []) as TipPhoto[]);
      const photosMap = signedPhotos.reduce((acc: Record<string, TipPhoto[]>, item: any) => {
        if (!acc[item.tip_id]) acc[item.tip_id] = [];
        acc[item.tip_id].push(item);
        return acc;
      }, {});

      let result = tips.map(tip => ({
        ...tip,
        cost: tip.cost as TipCost | null,
        priority: tip.priority as TipPriority,
        status: tip.status as TipStatus,
        source: tip.source as TipSource | null,
        categories: categoriesMap[tip.id] || [],
        tags: tagsMap[tip.id] || [],
        photos: photosMap[tip.id] || [],
      })) as Tip[];

      if (filters?.search) {
        const term = filters.search.toLowerCase();
        result = result.filter(tip =>
          tip.title.toLowerCase().includes(term) ||
          tip.description?.toLowerCase().includes(term) ||
          tip.tags?.some(t => t.name.toLowerCase().includes(term))
        );
      }
      if (filters?.category_id) {
        result = result.filter(tip => tip.categories?.some(c => c.id === filters.category_id));
      }
      if (filters?.tag_id) {
        result = result.filter(tip => tip.tags?.some(t => t.id === filters.tag_id));
      }

      return result;
    },
  });
}

export function useTip(id: string) {
  return useQuery({
    queryKey: ['tip', id],
    queryFn: async () => {
      const { data: tip, error } = await supabase
        .from('tips')
        .select('*, destination:destinations(*, country:countries(*)), subdestination:subdestinations(*)')
        .eq('id', id).single();
      if (error) throw error;

      const [categoriesResult, tagsResult, photosResult] = await Promise.all([
        supabase.from('tip_categories').select('category:travel_categories(*)').eq('tip_id', id),
        supabase.from('tip_tags').select('tag:travel_tags(*)').eq('tip_id', id),
        supabase.from('tip_photos').select('*').eq('tip_id', id),
      ]);

      const signedPhotos = await signTipPhotoUrls((photosResult.data || []) as TipPhoto[]);
      return {
        ...tip,
        cost: tip.cost as TipCost | null,
        priority: tip.priority as TipPriority,
        status: tip.status as TipStatus,
        source: tip.source as TipSource | null,
        categories: (categoriesResult.data || []).map((c: any) => c.category) as TravelCategory[],
        tags: (tagsResult.data || []).map((t: any) => t.tag) as TravelTag[],
        photos: signedPhotos,
      } as Tip;
    },
    enabled: !!id,
  });
}

export function useCreateTip() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ category_ids, tag_ids, photo_urls, ...tipData }: TipFormData & { created_by: string; household_id?: string }) => {
      const { data: tip, error } = await supabase.from('tips').insert(tipData as any).select().single();
      if (error) throw error;

      if (category_ids.length > 0) {
        await supabase.from('tip_categories').insert(category_ids.map(category_id => ({ tip_id: tip.id, category_id })));
      }
      if (tag_ids && tag_ids.length > 0) {
        await supabase.from('tip_tags').insert(tag_ids.map(tag_id => ({ tip_id: tip.id, tag_id })));
      }
      if (photo_urls && photo_urls.length > 0) {
        await supabase.from('tip_photos').insert(photo_urls.map(url => ({
          tip_id: tip.id, type: 'external' as PhotoType, url, uploaded_by: tipData.created_by,
        })));
      }
      return tip;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tips'] });
      queryClient.invalidateQueries({ queryKey: ['destinations'] });
    },
  });
}

export function useUpdateTip() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, category_ids, tag_ids, photo_urls, ...tipData }: TipFormData & { id: string; created_by: string }) => {
      markLocalTipChange(id);
      await supabase.from('tips').update(tipData).eq('id', id);
      await supabase.from('tip_categories').delete().eq('tip_id', id);
      if (category_ids.length > 0) await supabase.from('tip_categories').insert(category_ids.map(category_id => ({ tip_id: id, category_id })));
      await supabase.from('tip_tags').delete().eq('tip_id', id);
      if (tag_ids && tag_ids.length > 0) await supabase.from('tip_tags').insert(tag_ids.map(tag_id => ({ tip_id: id, tag_id })));
      await supabase.from('tip_photos').delete().eq('tip_id', id);
      if (photo_urls && photo_urls.length > 0) {
        await supabase.from('tip_photos').insert(photo_urls.map(url => ({
          tip_id: id, type: 'external' as PhotoType, url, uploaded_by: tipData.created_by,
        })));
      }
      return { id };
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['tips'] });
      queryClient.invalidateQueries({ queryKey: ['tip', variables.id] });
    },
  });
}

export function useDeleteTip() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      markLocalTipChange(id);
      const { error } = await supabase.from('tips').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tips'] });
      queryClient.invalidateQueries({ queryKey: ['destinations'] });
    },
  });
}
