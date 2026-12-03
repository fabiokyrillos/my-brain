import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { getHouseholdContext } from "@/hooks/useHouseholdContext";

export interface ExperiencePlace {
  id: string;
  household_id: string;
  user_id: string;
  name: string;
  type: string;
  status: string;
  address: string | null;
  maps_url: string | null;
  instagram_url: string | null;
  cover_image_url: string | null;
  latitude: number | null;
  longitude: number | null;
  created_at: string;
  updated_at: string;
  categories?: { id: string; category: string }[];
  visits?: ExperienceVisit[];
}

export interface ExperienceVisit {
  id: string;
  place_id: string;
  household_id: string;
  user_id: string;
  visit_date: string;
  rating: number | null;
  notes: string | null;
  companions: string | null;
  created_at: string;
  items?: ExperienceVisitItem[];
  photos?: ExperienceVisitPhoto[];
}

export interface ExperienceVisitItem {
  id: string;
  visit_id: string;
  household_id: string;
  name: string;
  rating: number | null;
  notes: string | null;
  created_at: string;
}

export interface ExperienceVisitPhoto {
  id: string;
  visit_id: string;
  household_id: string;
  user_id: string;
  file_name: string;
  file_path: string;
  file_size: number;
  mime_type: string;
  caption: string | null;
  created_at: string;
  url?: string;
}

const KEY = "experience-places";

export function useExperiencePlaces() {
  return useQuery({
    queryKey: [KEY],
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("experience_places")
        .select("*, experience_place_categories(id, category), experience_visits(id, visit_date, rating, notes, companions, created_at)")
        .order("updated_at", { ascending: false });
      if (error) throw error;
      return (data as any[]).map((p) => ({
        ...p,
        categories: p.experience_place_categories || [],
        visits: (p.experience_visits || []).sort(
          (a: any, b: any) => new Date(b.visit_date).getTime() - new Date(a.visit_date).getTime()
        ),
      })) as ExperiencePlace[];
    },
  });
}

export function useExperiencePlace(id: string | undefined) {
  return useQuery({
    queryKey: [KEY, id],
    enabled: !!id,
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("experience_places")
        .select("*, experience_place_categories(id, category), experience_visits(id, visit_date, rating, notes, companions, created_at, user_id, experience_visit_items(id, name, rating, notes, created_at), experience_visit_photos(id, file_name, file_path, file_size, mime_type, caption, created_at, user_id))")
        .eq("id", id)
        .single();
      if (error) throw error;

      const visits = await Promise.all(
        (data.experience_visits || []).map(async (v: any) => {
          const photos = await Promise.all(
            (v.experience_visit_photos || []).map(async (photo: any) => {
              const { data: urlData } = await supabase.storage
                .from("experience-photos")
                .createSignedUrl(photo.file_path, 3600);
              return { ...photo, url: urlData?.signedUrl || "" };
            })
          );
          return { ...v, items: v.experience_visit_items || [], photos };
        })
      );

      return {
        ...data,
        categories: data.experience_place_categories || [],
        visits: visits.sort(
          (a: any, b: any) => new Date(b.visit_date).getTime() - new Date(a.visit_date).getTime()
        ),
      } as ExperiencePlace;
    },
  });
}

export function useCreatePlace() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      name: string;
      type: string;
      status?: string;
      address?: string;
      maps_url?: string;
      instagram_url?: string;
      categories?: string[];
    }) => {
      const ctx = await getHouseholdContext();
      const { data, error } = await (supabase as any)
        .from("experience_places")
        .insert({
          name: input.name,
          type: input.type,
          status: input.status || "visited",
          address: input.address || null,
          maps_url: input.maps_url || null,
          instagram_url: input.instagram_url || null,
          household_id: ctx.householdId,
          user_id: ctx.userId,
        })
        .select()
        .single();
      if (error) throw error;

      if (input.categories?.length) {
        await (supabase as any)
          .from("experience_place_categories")
          .insert(input.categories.map((c) => ({ place_id: data.id, category: c })));
      }
      return data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: [KEY] }),
  });
}

export function useUpdatePlace() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      id: string;
      name?: string;
      type?: string;
      status?: string;
      address?: string;
      maps_url?: string;
      instagram_url?: string;
      cover_image_url?: string;
      latitude?: number;
      longitude?: number;
      categories?: string[];
    }) => {
      const { id, categories, ...rest } = input;
      const { error } = await (supabase as any)
        .from("experience_places")
        .update({ ...rest, updated_at: new Date().toISOString() })
        .eq("id", id);
      if (error) throw error;

      if (categories !== undefined) {
        await (supabase as any).from("experience_place_categories").delete().eq("place_id", id);
        if (categories.length) {
          await (supabase as any)
            .from("experience_place_categories")
            .insert(categories.map((c) => ({ place_id: id, category: c })));
        }
      }
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: [KEY] }),
  });
}

export function useDeletePlace() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await (supabase as any).from("experience_places").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: [KEY] }),
  });
}

export function useCreateVisit() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      place_id: string;
      visit_date: string;
      rating?: number;
      notes?: string;
      companions?: string;
      items?: { name: string; rating?: number; notes?: string }[];
    }) => {
      const ctx = await getHouseholdContext();
      const { data, error } = await (supabase as any)
        .from("experience_visits")
        .insert({
          place_id: input.place_id,
          visit_date: input.visit_date,
          rating: input.rating ?? null,
          notes: input.notes || null,
          companions: input.companions || null,
          household_id: ctx.householdId,
          user_id: ctx.userId,
        })
        .select()
        .single();
      if (error) throw error;

      if (input.items?.length) {
        await (supabase as any)
          .from("experience_visit_items")
          .insert(
            input.items.map((item) => ({
              visit_id: data.id,
              household_id: ctx.householdId,
              name: item.name,
              rating: item.rating ?? null,
              notes: item.notes || null,
            }))
          );
      }

      // touch place updated_at & ensure status is visited
      await (supabase as any)
        .from("experience_places")
        .update({ updated_at: new Date().toISOString(), status: "visited" })
        .eq("id", input.place_id);

      return data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: [KEY] }),
  });
}

export function useDeleteVisit() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await (supabase as any).from("experience_visits").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: [KEY] }),
  });
}

export function useUploadVisitPhoto() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { visitId: string; file: File }) => {
      const ctx = await getHouseholdContext();
      const ext = input.file.name.split(".").pop() || "jpg";
      const filePath = `${ctx.userId}/${input.visitId}/${crypto.randomUUID()}.${ext}`;

      const { error: uploadError } = await supabase.storage
        .from("experience-photos")
        .upload(filePath, input.file);
      if (uploadError) throw uploadError;

      const { error } = await (supabase as any)
        .from("experience_visit_photos")
        .insert({
          visit_id: input.visitId,
          household_id: ctx.householdId,
          user_id: ctx.userId,
          file_name: input.file.name,
          file_path: filePath,
          file_size: input.file.size,
          mime_type: input.file.type,
        });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: [KEY] }),
  });
}

export function useDeleteVisitPhoto() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (photo: { id: string; file_path: string }) => {
      await supabase.storage.from("experience-photos").remove([photo.file_path]);
      const { error } = await (supabase as any)
        .from("experience_visit_photos")
        .delete()
        .eq("id", photo.id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: [KEY] }),
  });
}

// Search visits by consumed item name
export function useSearchVisitItems(query: string) {
  return useQuery({
    queryKey: ["experience-item-search", query],
    enabled: query.length >= 2,
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("experience_visit_items")
        .select("*, experience_visits(id, visit_date, rating, place_id, experience_places(id, name, type))")
        .ilike("name", `%${query}%`)
        .order("created_at", { ascending: false })
        .limit(50);
      if (error) throw error;
      return data as any[];
    },
  });
}
