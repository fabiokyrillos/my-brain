import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { getHouseholdContext } from "@/hooks/useHouseholdContext";

export interface TripChecklistItem {
  id: string;
  visit_id: string;
  title: string;
  category: string;
  is_checked: boolean;
  checked_by_name: string | null;
  sort_order: number;
  created_at: string;
}

export interface TripChecklistTemplate {
  id: string;
  name: string;
  items: { title: string; category: string }[];
  created_at: string;
}

const CHECKLIST_CATEGORIES = [
  "Documentos",
  "Saúde",
  "Bagagem",
  "Financeiro",
  "Reservas",
  "Apps",
  "Conectividade",
  "Cruzeiro",
  "Disney",
  "Outlets",
  "Mala",
  "Compras",
  "Semana Antes",
  "Geral",
] as const;

export { CHECKLIST_CATEGORIES };

export function useTripChecklist(visitId: string | undefined) {
  const queryClient = useQueryClient();

  const itemsQuery = useQuery({
    queryKey: ["trip-checklist", visitId],
    queryFn: async () => {
      if (!visitId) return [];
      const { data, error } = await (supabase as any)
        .from("trip_checklist_items")
        .select("*")
        .eq("visit_id", visitId)
        .order("category")
        .order("sort_order");
      if (error) throw error;
      return data as TripChecklistItem[];
    },
    enabled: !!visitId,
  });

  const addItem = useMutation({
    mutationFn: async ({ title, category }: { title: string; category: string }) => {
      const ctx = await getHouseholdContext();
      const { error } = await (supabase as any).from("trip_checklist_items").insert({
        visit_id: visitId,
        title,
        category,
        user_id: ctx.userId,
        household_id: ctx.householdId,
      });
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["trip-checklist", visitId] }),
  });

  const toggleItem = useMutation({
    mutationFn: async ({ id, is_checked }: { id: string; is_checked: boolean }) => {
      const ctx = await getHouseholdContext();
      const { error } = await (supabase as any)
        .from("trip_checklist_items")
        .update({
          is_checked,
          checked_by_name: is_checked ? ctx.displayName : null,
          updated_at: new Date().toISOString(),
        })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["trip-checklist", visitId] }),
  });

  const deleteItem = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await (supabase as any).from("trip_checklist_items").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["trip-checklist", visitId] }),
  });

  const addFromTemplate = useMutation({
    mutationFn: async (items: { title: string; category: string }[]) => {
      const ctx = await getHouseholdContext();
      const rows = items.map((item, i) => ({
        visit_id: visitId,
        title: item.title,
        category: item.category,
        sort_order: i,
        user_id: ctx.userId,
        household_id: ctx.householdId,
      }));
      const { error } = await (supabase as any).from("trip_checklist_items").insert(rows);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["trip-checklist", visitId] }),
  });

  // Query other trips that have checklist items (for import)
  const otherTripsQuery = useQuery({
    queryKey: ["trip-checklist-other-trips", visitId],
    queryFn: async () => {
      if (!visitId) return [];
      const { data, error } = await (supabase as any)
        .from("trip_checklist_items")
        .select("visit_id, destination_visits!inner(id, start_date, destinations!inner(name))")
        .neq("visit_id", visitId)
        .order("created_at", { ascending: false });
      if (error) throw error;

      // Group by visit_id
      const map = new Map<string, { destination_name: string; start_date: string; count: number }>();
      for (const row of data || []) {
        if (!map.has(row.visit_id)) {
          const visit = row.destination_visits;
          map.set(row.visit_id, {
            destination_name: visit?.destinations?.name ?? "Viagem",
            start_date: visit?.start_date ?? "",
            count: 0,
          });
        }
        map.get(row.visit_id)!.count++;
      }
      return Array.from(map.entries()).map(([visit_id, info]) => ({
        visit_id,
        destination_name: info.destination_name,
        start_date: info.start_date,
        items_count: info.count,
      }));
    },
    enabled: !!visitId,
  });

  const importFromTrip = useMutation({
    mutationFn: async (sourceVisitId: string) => {
      const ctx = await getHouseholdContext();
      // Fetch items from source trip
      const { data, error } = await (supabase as any)
        .from("trip_checklist_items")
        .select("title, category, sort_order")
        .eq("visit_id", sourceVisitId)
        .order("category")
        .order("sort_order");
      if (error) throw error;
      if (!data || data.length === 0) return;
      const rows = data.map((item: any, i: number) => ({
        visit_id: visitId,
        title: item.title,
        category: item.category,
        sort_order: item.sort_order ?? i,
        user_id: ctx.userId,
        household_id: ctx.householdId,
      }));
      const { error: insertError } = await (supabase as any).from("trip_checklist_items").insert(rows);
      if (insertError) throw insertError;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["trip-checklist", visitId] }),
  });

  return {
    items: itemsQuery.data ?? [],
    isLoading: itemsQuery.isLoading,
    otherTrips: otherTripsQuery.data ?? [],
    addItem,
    toggleItem,
    deleteItem,
    addFromTemplate,
    importFromTrip,
  };
}

export function useTripChecklistTemplates() {
  const queryClient = useQueryClient();

  const templatesQuery = useQuery({
    queryKey: ["trip-checklist-templates"],
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("trip_checklist_templates")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as TripChecklistTemplate[];
    },
  });

  const saveTemplate = useMutation({
    mutationFn: async ({ name, items }: { name: string; items: { title: string; category: string }[] }) => {
      const ctx = await getHouseholdContext();
      const { error } = await (supabase as any).from("trip_checklist_templates").insert({
        name,
        items: JSON.stringify(items),
        user_id: ctx.userId,
        household_id: ctx.householdId,
      });
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["trip-checklist-templates"] }),
  });

  const deleteTemplate = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await (supabase as any).from("trip_checklist_templates").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["trip-checklist-templates"] }),
  });

  return {
    templates: templatesQuery.data ?? [],
    isLoading: templatesQuery.isLoading,
    saveTemplate,
    deleteTemplate,
  };
}
