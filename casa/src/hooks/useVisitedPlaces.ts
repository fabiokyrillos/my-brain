import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { getHouseholdContext } from "@/hooks/useHouseholdContext";

export interface VisitedPlace {
  id: string;
  code: string;
  visited_date: string | null;
  notes: string | null;
  rating: number | null;
}

export function useVisitedCountries() {
  return useQuery({
    queryKey: ["visited_countries"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("visited_countries")
        .select("id, country_code, visited_date, notes");
      if (error) throw error;
      return data.map((d) => d.country_code);
    },
  });
}

export function useVisitedCountriesDetailed() {
  return useQuery({
    queryKey: ["visited_countries_detailed"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("visited_countries")
        .select("id, country_code, visited_date, notes, rating");
      if (error) throw error;
      return data.map((d): VisitedPlace => ({
        id: d.id,
        code: d.country_code,
        visited_date: d.visited_date,
        notes: d.notes,
        rating: (d as any).rating ?? null,
      }));
    },
  });
}

export function useToggleCountry() {
  const userId = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (countryCode: string) => {
      if (!userId) throw new Error("Não autenticado");

      const { data: existing } = await supabase
        .from("visited_countries")
        .select("id")
        .eq("country_code", countryCode)
        .maybeSingle();

      if (existing) {
        const { error } = await supabase
          .from("visited_countries")
          .delete()
          .eq("id", existing.id);
        if (error) throw error;
      } else {
        const ctx = await getHouseholdContext();
        const { error } = await supabase
          .from("visited_countries")
          .insert({ user_id: userId, country_code: countryCode, household_id: ctx.householdId } as any);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["visited_countries"] });
      queryClient.invalidateQueries({ queryKey: ["visited_countries_detailed"] });
    },
  });
}

export function useUpdateCountryDetails() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ countryCode, visited_date, notes, rating }: { countryCode: string; visited_date?: string | null; notes?: string | null; rating?: number | null }) => {
      const { error } = await supabase
        .from("visited_countries")
        .update({ visited_date, notes, rating } as any)
        .eq("country_code", countryCode);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["visited_countries_detailed"] });
    },
  });
}

export function useVisitedStates() {
  return useQuery({
    queryKey: ["visited_states"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("visited_states")
        .select("state_code");
      if (error) throw error;
      return data.map((d) => d.state_code);
    },
  });
}

export function useVisitedStatesDetailed() {
  return useQuery({
    queryKey: ["visited_states_detailed"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("visited_states")
        .select("id, state_code, visited_date, notes, rating");
      if (error) throw error;
      return data.map((d): VisitedPlace => ({
        id: d.id,
        code: d.state_code,
        visited_date: d.visited_date,
        notes: d.notes,
        rating: (d as any).rating ?? null,
      }));
    },
  });
}

export function useToggleState() {
  const userId = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (stateCode: string) => {
      if (!userId) throw new Error("Não autenticado");

      const { data: existing } = await supabase
        .from("visited_states")
        .select("id")
        .eq("state_code", stateCode)
        .maybeSingle();

      if (existing) {
        const { error } = await supabase
          .from("visited_states")
          .delete()
          .eq("id", existing.id);
        if (error) throw error;
      } else {
        const ctx = await getHouseholdContext();
        const { error } = await supabase
          .from("visited_states")
          .insert({ user_id: userId, state_code: stateCode, household_id: ctx.householdId } as any);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["visited_states"] });
      queryClient.invalidateQueries({ queryKey: ["visited_states_detailed"] });
    },
  });
}

export function useUpdateStateDetails() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ stateCode, visited_date, notes, rating }: { stateCode: string; visited_date?: string | null; notes?: string | null; rating?: number | null }) => {
      const { error } = await supabase
        .from("visited_states")
        .update({ visited_date, notes, rating } as any)
        .eq("state_code", stateCode);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["visited_states_detailed"] });
    },
  });
}
