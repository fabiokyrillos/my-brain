import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { getHouseholdContext } from "@/hooks/useHouseholdContext";

export interface ShoppingList {
  id: string;
  name: string;
  status: string;
  created_at: string;
  completed_at: string | null;
}

export interface ShoppingListItem {
  id: string;
  list_id: string;
  name: string;
  category: string;
  quantity: string | null;
  estimated_price: number | null;
  is_checked: boolean;
  consumption_days: number | null;
  purchased_at: string | null;
  created_at: string;
  created_by_name?: string | null;
  checked_by_name?: string | null;
}

export const SHOPPING_CATEGORIES = [
  { name: "Frutas e Verduras", emoji: "🥬" },
  { name: "Carnes e Frios", emoji: "🥩" },
  { name: "Laticínios", emoji: "🧀" },
  { name: "Padaria", emoji: "🍞" },
  { name: "Bebidas", emoji: "🥤" },
  { name: "Limpeza", emoji: "🧹" },
  { name: "Higiene", emoji: "🧴" },
  { name: "Outros", emoji: "📦" },
];

export function useShoppingLists() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const listsQuery = useQuery({
    queryKey: ["shopping-lists"],
    queryFn: async () => {
      const { data, error } = await supabase.from("shopping_lists").select("*").order("created_at", { ascending: false });
      if (error) throw error;
      return data as ShoppingList[];
    },
  });

  const activeList = listsQuery.data?.find((l) => l.status === "active") ?? null;
  const completedLists = listsQuery.data?.filter((l) => l.status === "completed") ?? [];

  const itemsQuery = useQuery({
    queryKey: ["shopping-list-items", activeList?.id],
    queryFn: async () => {
      if (!activeList) return [];
      const { data, error } = await supabase.from("shopping_list_items").select("*").eq("list_id", activeList.id).order("created_at", { ascending: true });
      if (error) throw error;
      return data as ShoppingListItem[];
    },
    enabled: !!activeList,
  });

  const useListItems = (listId: string | null) => {
    return useQuery({
      queryKey: ["shopping-list-items", listId],
      queryFn: async () => {
        if (!listId) return [];
        const { data, error } = await supabase.from("shopping_list_items").select("*").eq("list_id", listId).order("created_at", { ascending: true });
        if (error) throw error;
        return data as ShoppingListItem[];
      },
      enabled: !!listId,
    });
  };

  const createList = useMutation({
    mutationFn: async (name: string) => {
      const ctx = await getHouseholdContext();
      const { data, error } = await supabase.from("shopping_lists").insert({ name, status: "active", user_id: ctx.userId, household_id: ctx.householdId } as any).select().single();
      if (error) throw error;
      return data as ShoppingList;
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["shopping-lists"] }); toast({ title: "Lista criada!" }); },
  });

  const updateList = useMutation({
    mutationFn: async ({ id, name }: { id: string; name: string }) => {
      const { error } = await supabase.from("shopping_lists").update({ name }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["shopping-lists"] }); toast({ title: "Lista atualizada!" }); },
  });

  const completeList = useMutation({
    mutationFn: async (listId: string) => {
      const { error } = await supabase.from("shopping_lists").update({ status: "completed", completed_at: new Date().toISOString() }).eq("id", listId);
      if (error) throw error;
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["shopping-lists"] }); queryClient.invalidateQueries({ queryKey: ["shopping-list-items"] }); toast({ title: "Lista finalizada!" }); },
  });

  const deleteList = useMutation({
    mutationFn: async (listId: string) => {
      const { error } = await supabase.from("shopping_lists").delete().eq("id", listId);
      if (error) throw error;
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["shopping-lists"] }); toast({ title: "Lista excluída!" }); },
  });

  const addItem = useMutation({
    mutationFn: async (item: { list_id: string; name: string; category: string; quantity?: string; estimated_price?: number; consumption_days?: number }) => {
      const ctx = await getHouseholdContext();
      const { error } = await supabase.from("shopping_list_items").insert({ ...item, user_id: ctx.userId, household_id: ctx.householdId, created_by_name: ctx.displayName } as any);
      if (error) throw error;
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["shopping-list-items"] }); },
  });

  const updateItem = useMutation({
    mutationFn: async (item: { id: string; name: string; category: string; quantity?: string | null; estimated_price?: number | null; consumption_days?: number | null }) => {
      const { error } = await supabase.from("shopping_list_items").update({ name: item.name, category: item.category, quantity: item.quantity ?? null, estimated_price: item.estimated_price ?? null, consumption_days: item.consumption_days ?? null }).eq("id", item.id);
      if (error) throw error;
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["shopping-list-items"] }); toast({ title: "Item atualizado!" }); },
  });

  const toggleItem = useMutation({
    mutationFn: async ({ id, is_checked }: { id: string; is_checked: boolean }) => {
      const ctx = await getHouseholdContext();
      const update: { is_checked: boolean; purchased_at?: string | null; checked_by_name?: string | null } = { is_checked };
      if (is_checked) {
        update.purchased_at = new Date().toISOString();
        update.checked_by_name = ctx.displayName;
      } else {
        update.purchased_at = null;
        update.checked_by_name = null;
      }
      const { error } = await supabase.from("shopping_list_items").update(update).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["shopping-list-items"] }); },
  });

  const deleteItem = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("shopping_list_items").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["shopping-list-items"] }); },
  });

  const copyList = useMutation({
    mutationFn: async ({ sourceListId, newName }: { sourceListId: string; newName: string }) => {
      const ctx = await getHouseholdContext();
      const { data: items, error: fetchErr } = await supabase.from("shopping_list_items").select("name, category, quantity, estimated_price, consumption_days").eq("list_id", sourceListId);
      if (fetchErr) throw fetchErr;

      const { data: newList, error: createErr } = await supabase.from("shopping_lists").insert({ name: newName, status: "active", user_id: ctx.userId, household_id: ctx.householdId } as any).select().single();
      if (createErr) throw createErr;

      if (items && items.length > 0) {
        const newItems = items.map((item) => ({ list_id: (newList as ShoppingList).id, name: item.name, category: item.category, quantity: item.quantity, estimated_price: item.estimated_price, consumption_days: item.consumption_days, user_id: ctx.userId, household_id: ctx.householdId, created_by_name: ctx.displayName }));
        const { error: insertErr } = await supabase.from("shopping_list_items").insert(newItems as any);
        if (insertErr) throw insertErr;
      }
      return newList;
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["shopping-lists"] }); queryClient.invalidateQueries({ queryKey: ["shopping-list-items"] }); toast({ title: "Lista copiada!" }); },
  });

  const suggestionsQuery = useQuery({
    queryKey: ["repurchase-suggestions"],
    queryFn: async () => {
      const { data, error } = await supabase.from("shopping_list_items").select("*").not("consumption_days", "is", null).not("purchased_at", "is", null).eq("is_checked", true);
      if (error) throw error;
      const now = new Date();
      const suggestions: ShoppingListItem[] = [];
      const seen = new Set<string>();
      for (const item of (data as ShoppingListItem[])) {
        if (!item.purchased_at || !item.consumption_days) continue;
        const purchasedDate = new Date(item.purchased_at);
        const expiryDate = new Date(purchasedDate.getTime() + item.consumption_days * 86400000);
        const daysUntilExpiry = (expiryDate.getTime() - now.getTime()) / 86400000;
        const key = `${item.name.toLowerCase()}-${item.category}`;
        if (daysUntilExpiry <= 3 && !seen.has(key)) { seen.add(key); suggestions.push(item); }
      }
      return suggestions;
    },
  });

  return {
    lists: listsQuery.data ?? [], activeList, completedLists, items: itemsQuery.data ?? [], isLoading: listsQuery.isLoading, suggestions: suggestionsQuery.data ?? [],
    createList, updateList, completeList, deleteList, addItem, updateItem, toggleItem, deleteItem, copyList, useListItems,
  };
}
