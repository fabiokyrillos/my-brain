import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { getHouseholdContext } from '@/hooks/useHouseholdContext';
import type { TravelCategory } from '@/types/travel';

const EMOJI_MAP: Record<string, string> = {
  restaurante: '🍽️', café: '☕', bar: '🍸', praia: '🏖️', museu: '🏛️',
  natureza: '🌿', compras: '🛍️', passeio: '🎯', hotel: '🏨', transporte: '🚗',
  aeroporto: '✈️', parque: '🎡', mercado: '🛒', loja: '🛒', foto: '📸',
  fotos: '📸', dica: '💡', dicas: '💡', experiência: '✨', experiências: '✨',
  disney: '🏰', universal: '🌐', cabelo: '💇', make: '💅', cosméticos: '💄',
  guloseimas: '😋', dirigir: '🚗', hospedagem: '🏨', show: '🎶', cinema: '🎬',
  teatro: '🎭', esporte: '⚽', spa: '💆', farmácia: '💊', souvenir: '🎁',
  noite: '🌙', aventura: '🧗', cruzeiro: '🚢', outlet: '🏬', mala: '🧳',
};

function autoEmoji(name: string): string {
  const lower = name.toLowerCase().trim();
  for (const [key, emoji] of Object.entries(EMOJI_MAP)) {
    if (lower.includes(key)) return emoji;
  }
  return '📌';
}

export function useTravelCategories() {
  return useQuery({
    queryKey: ['travel-categories'],
    queryFn: async () => {
      const { data, error } = await supabase.from('travel_categories').select('*').order('name');
      if (error) throw error;
      return data as TravelCategory[];
    },
  });
}

export function useCreateTravelCategory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: { name: string; color: string; icon?: string }) => {
      const ctx = await getHouseholdContext();
      const icon = data.icon || autoEmoji(data.name);
      const { data: result, error } = await supabase
        .from('travel_categories').insert({ ...data, icon, user_id: ctx.userId, household_id: ctx.householdId } as any).select().single();
      if (error) throw error;
      return result;
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['travel-categories'] }); },
  });
}
