import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

interface PriceHistoryEntry {
  id: string;
  store_price_id: string;
  shopping_item_id: string;
  store_id: string;
  destination_id: string;
  price: number;
  currency: string;
  recorded_at: string;
  store?: {
    id: string;
    store_name: string;
    logo_url: string | null;
  };
}

export function usePriceHistory(
  shoppingItemId: string,
  destinationId: string,
  storeId?: string
) {
  return useQuery({
    queryKey: ['price-history', shoppingItemId, destinationId, storeId],
    queryFn: async () => {
      let query = supabase
        .from('price_history')
        .select('*, store:stores(id, store_name, logo_url)')
        .eq('shopping_item_id', shoppingItemId)
        .eq('destination_id', destinationId)
        .order('recorded_at', { ascending: true });

      if (storeId) {
        query = query.eq('store_id', storeId);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data as PriceHistoryEntry[];
    },
    enabled: !!shoppingItemId && !!destinationId,
  });
}

export function useProductPriceHistory(shoppingItemId: string, destinationId: string) {
  return useQuery({
    queryKey: ['product-price-history', shoppingItemId, destinationId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('price_history')
        .select('*, store:stores(id, store_name, logo_url)')
        .eq('shopping_item_id', shoppingItemId)
        .eq('destination_id', destinationId)
        .order('recorded_at', { ascending: true });

      if (error) throw error;

      const byStore = new Map<string, PriceHistoryEntry[]>();
      (data || []).forEach((entry: PriceHistoryEntry) => {
        const storeId = entry.store_id;
        if (!byStore.has(storeId)) {
          byStore.set(storeId, []);
        }
        byStore.get(storeId)!.push(entry);
      });

      return {
        entries: data as PriceHistoryEntry[],
        byStore: Object.fromEntries(byStore),
      };
    },
    enabled: !!shoppingItemId && !!destinationId,
  });
}
