import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { getHouseholdContext } from '@/hooks/useHouseholdContext';
import { toast } from 'sonner';

export interface ShoppingList {
  id: string;
  name: string;
  destination_id: string | null;
  description: string | null;
  is_completed: boolean;
  created_by: string;
  created_at: string;
  updated_at: string;
  destination?: {
    id: string;
    name: string;
    country?: { flag_emoji: string | null };
  };
  items_count?: number;
  checked_count?: number;
}

export interface ShoppingListItem {
  id: string;
  shopping_list_id: string;
  shopping_item_id: string | null;
  custom_name: string | null;
  quantity: number;
  is_checked: boolean;
  notes: string | null;
  priority: number;
  created_at: string;
  updated_at: string;
  shopping_item?: {
    id: string;
    product_name: string;
    category: string | null;
    image_url: string | null;
  };
}

export function useShoppingLists(destinationId?: string) {
  return useQuery({
    queryKey: ['travel-shopping-lists', destinationId],
    queryFn: async () => {
      let query = supabase
        .from('travel_shopping_lists')
        .select('*, destination:destinations(id, name, country:countries(flag_emoji))')
        .order('created_at', { ascending: false });
      if (destinationId) query = query.eq('destination_id', destinationId);
      const { data, error } = await query;
      if (error) throw error;

      const listsWithCounts = await Promise.all(
        (data || []).map(async (list) => {
          const { count: itemsCount } = await supabase
            .from('travel_shopping_list_items')
            .select('*', { count: 'exact', head: true })
            .eq('shopping_list_id', list.id);
          const { count: checkedCount } = await supabase
            .from('travel_shopping_list_items')
            .select('*', { count: 'exact', head: true })
            .eq('shopping_list_id', list.id)
            .eq('is_checked', true);
          return { ...list, items_count: itemsCount || 0, checked_count: checkedCount || 0 };
        })
      );
      return listsWithCounts as ShoppingList[];
    },
  });
}

export function useShoppingListItems(listId: string) {
  return useQuery({
    queryKey: ['travel-shopping-list-items', listId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('travel_shopping_list_items')
        .select('*, shopping_item:shopping_items(id, product_name, category, image_url)')
        .eq('shopping_list_id', listId)
        .order('is_checked', { ascending: true })
        .order('priority', { ascending: false })
        .order('created_at', { ascending: true });
      if (error) throw error;
      return data as ShoppingListItem[];
    },
    enabled: !!listId,
  });
}

export function useCreateShoppingList() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: { name: string; destination_id?: string; description?: string }) => {
      const ctx = await getHouseholdContext();
      const { data: list, error } = await supabase
        .from('travel_shopping_lists')
        .insert({ name: data.name, destination_id: data.destination_id || null, description: data.description || null, created_by: ctx.userId } as any)
        .select().single();
      if (error) throw error;
      return list;
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['travel-shopping-lists'] }); toast.success('Lista criada!'); },
    onError: (error) => { toast.error('Erro: ' + error.message); },
  });
}

export function useDeleteShoppingList() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (listId: string) => {
      await supabase.from('travel_shopping_list_items').delete().eq('shopping_list_id', listId);
      const { error } = await supabase.from('travel_shopping_lists').delete().eq('id', listId);
      if (error) throw error;
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['travel-shopping-lists'] }); toast.success('Lista removida!'); },
  });
}

export function useAddListItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: { shopping_list_id: string; shopping_item_id?: string; custom_name?: string; quantity?: number; notes?: string; priority?: number }) => {
      const { data: item, error } = await supabase
        .from('travel_shopping_list_items')
        .insert({ shopping_list_id: data.shopping_list_id, shopping_item_id: data.shopping_item_id || null, custom_name: data.custom_name || null, quantity: data.quantity || 1, notes: data.notes || null, priority: data.priority || 0 })
        .select().single();
      if (error) throw error;
      return item;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['travel-shopping-list-items', variables.shopping_list_id] });
      queryClient.invalidateQueries({ queryKey: ['travel-shopping-lists'] });
      toast.success('Item adicionado!');
    },
    onError: (error) => { toast.error('Erro: ' + error.message); },
  });
}

export function useUpdateListItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: { id: string; listId: string; custom_name?: string | null; shopping_item_id?: string | null; quantity?: number; notes?: string | null; priority?: number }) => {
      const { error } = await supabase
        .from('travel_shopping_list_items')
        .update({
          custom_name: data.custom_name,
          shopping_item_id: data.shopping_item_id,
          quantity: data.quantity,
          notes: data.notes,
          priority: data.priority,
        })
        .eq('id', data.id);
      if (error) throw error;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['travel-shopping-list-items', variables.listId] });
      queryClient.invalidateQueries({ queryKey: ['travel-shopping-lists'] });
      toast.success('Item atualizado!');
    },
    onError: (error) => { toast.error('Erro: ' + error.message); },
  });
}

export function useToggleListItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: { id: string; is_checked: boolean; listId: string }) => {
      const { error } = await supabase.from('travel_shopping_list_items').update({ is_checked: data.is_checked }).eq('id', data.id);
      if (error) throw error;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['travel-shopping-list-items', variables.listId] });
      queryClient.invalidateQueries({ queryKey: ['travel-shopping-lists'] });
    },
  });
}

export function useDeleteListItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: { id: string; listId: string }) => {
      const { error } = await supabase.from('travel_shopping_list_items').delete().eq('id', data.id);
      if (error) throw error;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['travel-shopping-list-items', variables.listId] });
      queryClient.invalidateQueries({ queryKey: ['travel-shopping-lists'] });
      toast.success('Item removido!');
    },
  });
}
