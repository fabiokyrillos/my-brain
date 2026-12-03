import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { getHouseholdContext } from '@/hooks/useHouseholdContext';
import { signTipPhotoUrls } from '@/lib/tipPhotoUrl';
import type { TipPhoto, TipPhotoGroup } from '@/types/travel';

// Default groups always available (not stored per-household until user customizes)
export const DEFAULT_GROUPS: { slug: string; name: string; color: string; icon: string }[] = [
  { slug: 'avaliando', name: 'Avaliando', color: '#64748b', icon: '🤔' },
  { slug: 'comprados', name: 'Comprados', color: '#22c55e', icon: '✅' },
  { slug: 'nao_comprados', name: 'Não comprados', color: '#ef4444', icon: '❌' },
];

export function getGroupMeta(slug: string, customGroups: TipPhotoGroup[] = []) {
  const custom = customGroups.find(g => g.slug === slug);
  if (custom) return { slug: custom.slug, name: custom.name, color: custom.color, icon: custom.icon || '📷' };
  const def = DEFAULT_GROUPS.find(g => g.slug === slug);
  if (def) return def;
  return { slug, name: slug, color: '#64748b', icon: '📷' };
}

export function useTipPhotoGroups() {
  return useQuery({
    queryKey: ['tip-photo-groups'],
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from('tip_photo_groups')
        .select('*')
        .order('sort_order', { ascending: true });
      if (error) throw error;
      return (data || []) as TipPhotoGroup[];
    },
  });
}

export function useCreateTipPhotoGroup() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ name, color, icon }: { name: string; color?: string; icon?: string }) => {
      const ctx = await getHouseholdContext();
      const slug = `custom_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const { data, error } = await (supabase as any)
        .from('tip_photo_groups')
        .insert({
          household_id: ctx.householdId,
          user_id: ctx.userId,
          name,
          slug,
          color: color || '#3b82f6',
          icon: icon || '📷',
        })
        .select()
        .single();
      if (error) throw error;
      return data as TipPhotoGroup;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['tip-photo-groups'] }),
  });
}

export function useDeleteTipPhotoGroup() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await (supabase as any).from('tip_photo_groups').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['tip-photo-groups'] });
      qc.invalidateQueries({ queryKey: ['tip'] });
      qc.invalidateQueries({ queryKey: ['tips'] });
      qc.invalidateQueries({ queryKey: ['destination-photos'] });
    },
  });
}

export function useUpdateTipPhotos() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      photoIds,
      changes,
    }: {
      photoIds: string[];
      changes: { photo_group?: string; is_archived?: boolean };
    }) => {
      if (photoIds.length === 0) return;
      const { error } = await (supabase as any)
        .from('tip_photos')
        .update(changes)
        .in('id', photoIds);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['tip'] });
      qc.invalidateQueries({ queryKey: ['tips'] });
      qc.invalidateQueries({ queryKey: ['destination-photos'] });
    },
  });
}

export function useDeleteTipPhotos() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (photoIds: string[]) => {
      if (photoIds.length === 0) return;
      const { error } = await (supabase as any).from('tip_photos').delete().in('id', photoIds);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['tip'] });
      qc.invalidateQueries({ queryKey: ['tips'] });
      qc.invalidateQueries({ queryKey: ['destination-photos'] });
    },
  });
}

// Aggregated gallery for a destination — all photos across all tips of that destination
export function useDestinationPhotos(destinationId?: string) {
  return useQuery({
    queryKey: ['destination-photos', destinationId],
    enabled: !!destinationId,
    queryFn: async () => {
      const { data: tips, error: tipsErr } = await supabase
        .from('tips')
        .select('id, title')
        .eq('destination_id', destinationId!);
      if (tipsErr) throw tipsErr;
      const tipIds = (tips || []).map(t => t.id);
      if (tipIds.length === 0) return [] as (TipPhoto & { tip_title: string })[];
      const { data: photos, error: phErr } = await (supabase as any)
        .from('tip_photos')
        .select('*')
        .in('tip_id', tipIds)
        .order('created_at', { ascending: false });
      if (phErr) throw phErr;
      const titleMap = new Map((tips || []).map(t => [t.id, t.title]));
      const signed = await signTipPhotoUrls((photos || []) as TipPhoto[]);
      return signed.map(p => ({
        ...p,
        tip_title: titleMap.get(p.tip_id) || '',
      }));
    },
  });
}
