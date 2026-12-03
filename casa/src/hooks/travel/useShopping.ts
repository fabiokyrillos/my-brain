import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { getHouseholdContext } from '@/hooks/useHouseholdContext';
import { toast } from 'sonner';
import type { ShoppingItem, Store, StorePrice, ShoppingItemWithPrices } from '@/types/shopping';

export function useShoppingItems(destinationId?: string) {
  return useQuery({
    queryKey: ['shopping-items', destinationId],
    queryFn: async () => {
      let query = supabase.from('shopping_items').select('*').order('product_name');
      if (destinationId) {
        const { data: itemIds } = await supabase.from('shopping_item_destinations').select('shopping_item_id').eq('destination_id', destinationId);
        if (itemIds && itemIds.length > 0) {
          query = query.in('id', itemIds.map(i => i.shopping_item_id));
        } else { return []; }
      }
      const { data, error } = await query;
      if (error) throw error;
      return data as ShoppingItem[];
    },
  });
}

export function useShoppingItemsWithPrices(destinationId: string) {
  return useQuery({
    queryKey: ['shopping-items-with-prices', destinationId],
    queryFn: async () => {
      const { data: itemDests } = await supabase.from('shopping_item_destinations').select('shopping_item_id').eq('destination_id', destinationId);
      if (!itemDests || itemDests.length === 0) return [];
      const itemIds = itemDests.map(i => i.shopping_item_id);
      const { data: items, error } = await supabase.from('shopping_items').select('*').in('id', itemIds).order('product_name');
      if (error) throw error;
      const { data: prices } = await supabase.from('store_prices').select('*, store:stores(*)').in('shopping_item_id', itemIds).eq('destination_id', destinationId);

      return (items || []).map(item => {
        const itemPrices = (prices || []).filter(p => p.shopping_item_id === item.id);
        const minPrice = itemPrices.length > 0 ? Math.min(...itemPrices.map(p => Number(p.price))) : undefined;
        const bestPriceEntry = itemPrices.find(p => Number(p.price) === minPrice);
        const maxPrice = itemPrices.length > 0 ? Math.max(...itemPrices.map(p => Number(p.price))) : undefined;
        return {
          ...item,
          priority: item.priority as ShoppingItem['priority'],
          prices: itemPrices as StorePrice[],
          min_price: minPrice,
          best_store: bestPriceEntry?.store as Store | undefined,
          savings: minPrice && maxPrice ? maxPrice - minPrice : undefined,
          savings_percent: minPrice && maxPrice && maxPrice > 0 ? ((maxPrice - minPrice) / maxPrice) * 100 : undefined,
        };
      }) as ShoppingItemWithPrices[];
    },
    enabled: !!destinationId,
  });
}

export function useStores() {
  return useQuery({
    queryKey: ['stores'],
    queryFn: async () => {
      const { data, error } = await supabase.from('stores').select('*').order('store_name');
      if (error) throw error;
      return data as Store[];
    },
  });
}

export function useCreateShoppingItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: { product_name: string; category?: string; image_url?: string; notes?: string; priority?: string; destination_ids: string[] }) => {
      const ctx = await getHouseholdContext();
      const { data: item, error } = await supabase.from('shopping_items').insert({
        product_name: data.product_name, category: data.category || null, image_url: data.image_url || null,
        notes: data.notes || null, priority: data.priority || 'medium', created_by: ctx.userId, household_id: ctx.householdId,
      } as any).select().single();
      if (error) throw error;
      if (data.destination_ids.length > 0) {
        await supabase.from('shopping_item_destinations').insert(data.destination_ids.map(destId => ({ shopping_item_id: item.id, destination_id: destId })));
      }
      return item;
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['shopping-items'] }); toast.success('Produto criado!'); },
    onError: (error) => { toast.error('Erro: ' + error.message); },
  });
}

export function useCreateStore() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: { store_name: string; logo_url?: string; website_url?: string; notes?: string }) => {
      const ctx = await getHouseholdContext();
      const { data: store, error } = await supabase.from('stores').insert({
        store_name: data.store_name, logo_url: data.logo_url || null, website_url: data.website_url || null,
        notes: data.notes || null, created_by: ctx.userId, household_id: ctx.householdId,
      } as any).select().single();
      if (error) throw error;
      return store;
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['stores'] }); toast.success('Loja criada!'); },
    onError: (error) => { toast.error('Erro: ' + error.message); },
  });
}

export function useCreateStorePrice() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: { shopping_item_id: string; store_id: string; destination_id: string; price: number; currency: string; link?: string; notes?: string; last_checked_date?: string }) => {
      const ctx = await getHouseholdContext();
      const { data: price, error } = await supabase.from('store_prices').upsert({
        ...data, link: data.link || null, notes: data.notes || null,
        last_checked_date: data.last_checked_date || new Date().toISOString().split('T')[0],
        created_by: ctx.userId, household_id: ctx.householdId,
      } as any, { onConflict: 'shopping_item_id,store_id,destination_id' }).select().single();
      if (error) throw error;
      return price;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['store-prices'] });
      queryClient.invalidateQueries({ queryKey: ['shopping-items-with-prices'] });
      toast.success('Preço salvo!');
    },
    onError: (error) => { toast.error('Erro: ' + error.message); },
  });
}

export function useStorePrices(shoppingItemId: string, destinationId: string) {
  return useQuery({
    queryKey: ['store-prices', shoppingItemId, destinationId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('store_prices')
        .select('*, store:stores(*)')
        .eq('shopping_item_id', shoppingItemId)
        .eq('destination_id', destinationId)
        .order('price');
      if (error) throw error;
      return data as (StorePrice & { store: Store })[];
    },
    enabled: !!shoppingItemId && !!destinationId,
  });
}

export function useUpdateShoppingItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: { id: string; product_name: string; category?: string | null; image_url?: string | null; notes?: string | null; priority?: string | null }) => {
      const { data: item, error } = await supabase
        .from('shopping_items')
        .update({ product_name: data.product_name, category: data.category, image_url: data.image_url, notes: data.notes, priority: data.priority })
        .eq('id', data.id)
        .select()
        .single();
      if (error) throw error;
      return item;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['shopping-items'] });
      queryClient.invalidateQueries({ queryKey: ['shopping-items-with-prices'] });
      queryClient.invalidateQueries({ queryKey: ['shopping-item'] });
      toast.success('Produto atualizado!');
    },
    onError: (error) => { toast.error('Erro: ' + error.message); },
  });
}

export function useUpdateStorePrice() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: { id: string; price: number; currency: string; link?: string; notes?: string; last_checked_date?: string }) => {
      const { data: price, error } = await supabase
        .from('store_prices')
        .update({ price: data.price, currency: data.currency, link: data.link || null, notes: data.notes || null, last_checked_date: data.last_checked_date || null })
        .eq('id', data.id)
        .select()
        .single();
      if (error) throw error;
      return price;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['store-prices'] });
      queryClient.invalidateQueries({ queryKey: ['shopping-items-with-prices'] });
      toast.success('Preço atualizado!');
    },
    onError: (error) => { toast.error('Erro: ' + error.message); },
  });
}

export function useDeleteStorePrice() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (priceId: string) => {
      const { error } = await supabase.from('store_prices').delete().eq('id', priceId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['store-prices'] });
      queryClient.invalidateQueries({ queryKey: ['shopping-items-with-prices'] });
      toast.success('Preço removido!');
    },
  });
}

export function useDeleteShoppingItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (itemId: string) => {
      await supabase.from('shopping_item_destinations').delete().eq('shopping_item_id', itemId);
      await supabase.from('store_prices').delete().eq('shopping_item_id', itemId);
      const { error } = await supabase.from('shopping_items').delete().eq('id', itemId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['shopping-items'] });
      queryClient.invalidateQueries({ queryKey: ['shopping-items-with-prices'] });
      toast.success('Produto removido!');
    },
  });
}

export function useStoreProducts(storeId: string, destinationId: string) {
  return useQuery({
    queryKey: ['store-products', storeId, destinationId],
    queryFn: async () => {
      const { data: storePrices, error } = await supabase
        .from('store_prices')
        .select('*, shopping_item:shopping_items(*)')
        .eq('store_id', storeId)
        .eq('destination_id', destinationId);
      if (error) throw error;
      const itemIds = (storePrices || []).map(p => p.shopping_item_id);
      if (itemIds.length === 0) return [];
      const { data: allPrices } = await supabase
        .from('store_prices')
        .select('shopping_item_id, price')
        .in('shopping_item_id', itemIds)
        .eq('destination_id', destinationId);
      const minPrices: Record<string, number> = {};
      (allPrices || []).forEach(p => {
        const price = Number(p.price);
        if (!minPrices[p.shopping_item_id] || price < minPrices[p.shopping_item_id]) {
          minPrices[p.shopping_item_id] = price;
        }
      });
      return (storePrices || []).map(sp => ({
        ...sp,
        is_cheapest: Number(sp.price) === minPrices[sp.shopping_item_id],
        min_price: minPrices[sp.shopping_item_id],
        savings: Number(sp.price) - minPrices[sp.shopping_item_id],
      }));
    },
    enabled: !!storeId && !!destinationId,
  });
}
