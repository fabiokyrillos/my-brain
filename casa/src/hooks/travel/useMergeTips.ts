import { useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import type { Tip, TipCost, TipPriority, TipStatus, TipSource } from '@/types/travel';

export interface MergeFieldValues {
  title: string;
  description: string | null;
  personal_notes: string | null;
  destination_id: string;
  subdestination_id: string | null;
  cost: TipCost | null;
  priority: TipPriority;
  status: TipStatus;
  is_touristic: boolean;
  is_must_see: boolean;
  source: TipSource | null;
  source_url: string | null;
  maps_url: string | null;
}

interface MergeTipsParams {
  primaryTip: Tip;
  absorbedTips: Tip[];
  mergedFields: MergeFieldValues;
  categoryIds: string[];
  tagIds: string[];
  photoIds: string[];
}

export function useMergeTips() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ primaryTip, absorbedTips, mergedFields, categoryIds, tagIds, photoIds }: MergeTipsParams) => {
      const primaryId = primaryTip.id;
      const absorbedIds = absorbedTips.map(t => t.id);

      const { error: updErr } = await supabase
        .from('tips')
        .update({
          title: mergedFields.title,
          description: mergedFields.description,
          personal_notes: mergedFields.personal_notes,
          destination_id: mergedFields.destination_id,
          subdestination_id: mergedFields.subdestination_id,
          cost: mergedFields.cost,
          priority: mergedFields.priority,
          status: mergedFields.status,
          is_touristic: mergedFields.is_touristic,
          is_must_see: mergedFields.is_must_see,
          source: mergedFields.source,
          source_url: mergedFields.source_url,
          maps_url: mergedFields.maps_url,
        })
        .eq('id', primaryId);
      if (updErr) throw updErr;

      const photosToMove = photoIds.filter(pid => {
        const owner = [primaryTip, ...absorbedTips].find(t => t.photos?.some(p => p.id === pid));
        return owner && owner.id !== primaryId;
      });
      if (photosToMove.length > 0) {
        const { error: photoErr } = await supabase
          .from('tip_photos')
          .update({ tip_id: primaryId })
          .in('id', photosToMove);
        if (photoErr) throw photoErr;
      }

      await supabase.from('tip_categories').delete().eq('tip_id', primaryId);
      if (categoryIds.length > 0) {
        await supabase.from('tip_categories').insert(
          categoryIds.map(category_id => ({ tip_id: primaryId, category_id }))
        );
      }

      await supabase.from('tip_tags').delete().eq('tip_id', primaryId);
      if (tagIds.length > 0) {
        await supabase.from('tip_tags').insert(
          tagIds.map(tag_id => ({ tip_id: primaryId, tag_id }))
        );
      }

      if (absorbedIds.length > 0) {
        const { error: delErr } = await supabase.from('tips').delete().in('id', absorbedIds);
        if (delErr) throw delErr;
      }

      return { primaryId, absorbedCount: absorbedIds.length };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tips'] });
      queryClient.invalidateQueries({ queryKey: ['tip'] });
      queryClient.invalidateQueries({ queryKey: ['destinations'] });
    },
  });
}
