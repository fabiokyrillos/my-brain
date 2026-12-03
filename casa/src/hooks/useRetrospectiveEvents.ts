import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { getHouseholdContext } from "@/hooks/useHouseholdContext";

export interface RetrospectiveEvent {
  id: string;
  title: string;
  description: string | null;
  marker: "Casal" | "Fábio" | "Camila";
  is_in_pot: boolean;
  created_at: string;
  event_date: string | null;
}

export const useRetrospectiveEvents = (year?: number) => {
  const queryClient = useQueryClient();

  const { data: events = [], isLoading } = useQuery({
    queryKey: ["retrospective-events", year],
    queryFn: async () => {
      let query = supabase.from("retrospective_events").select("*").order("created_at", { ascending: false });
      if (year) {
        query = query.gte("created_at", `${year}-01-01`).lte("created_at", `${year}-12-31T23:59:59`);
      }
      const { data, error } = await query;
      if (error) throw error;
      return data as RetrospectiveEvent[];
    },
  });

  const addEvent = useMutation({
    mutationFn: async (event: { title: string; description: string; marker: string; event_date?: string | null }) => {
      const ctx = await getHouseholdContext();
      const { error } = await supabase.from("retrospective_events").insert([{ ...event, user_id: ctx.userId, household_id: ctx.householdId } as any]);
      if (error) throw error;
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["retrospective-events"] }); toast.success("Evento adicionado!"); },
    onError: () => { toast.error("Erro ao adicionar evento"); },
  });

  const updateEvent = useMutation({
    mutationFn: async (event: { id: string; title: string; description: string; marker: string; event_date?: string | null }) => {
      const { error } = await supabase.from("retrospective_events").update({ title: event.title, description: event.description, marker: event.marker, event_date: event.event_date }).eq("id", event.id);
      if (error) throw error;
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["retrospective-events"] }); toast.success("Evento atualizado!"); },
    onError: () => { toast.error("Erro ao atualizar evento"); },
  });

  const toggleInPot = useMutation({
    mutationFn: async ({ id, is_in_pot }: { id: string; is_in_pot: boolean }) => {
      const { error } = await supabase.from("retrospective_events").update({ is_in_pot }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["retrospective-events"] }); },
    onError: () => { toast.error("Erro ao atualizar evento"); },
  });

  const deleteEvent = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("retrospective_events").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["retrospective-events"] }); toast.success("Evento removido!"); },
    onError: () => { toast.error("Erro ao remover evento"); },
  });

  const pendingEvents = events.filter((e) => !e.is_in_pot);
  const hiddenEvents = events.filter((e) => e.is_in_pot);

  return { events, pendingEvents, hiddenEvents, isLoading, addEvent, updateEvent, toggleInPot, deleteEvent };
};
