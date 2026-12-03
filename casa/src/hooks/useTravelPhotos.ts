import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { getHouseholdContext } from "@/hooks/useHouseholdContext";
import { toast } from "sonner";

export interface TravelPhoto {
  id: string;
  place_type: "country" | "state";
  place_code: string;
  file_path: string;
  file_name: string;
  file_size: number;
  mime_type: string;
  caption: string | null;
  created_at: string;
  signedUrl?: string;
}

export function useTravelPhotos(placeType?: string, placeCode?: string) {
  const userId = useAuth();

  return useQuery({
    queryKey: ["travel_photos", placeType, placeCode, userId],
    queryFn: async () => {
      let query = supabase
        .from("travel_photos" as any)
        .select("*")
        .eq("user_id", userId!)
        .order("created_at", { ascending: false });

      if (placeType) query = query.eq("place_type", placeType);
      if (placeCode) query = query.eq("place_code", placeCode);

      const { data, error } = await query;
      if (error) throw error;
      return (data || []) as unknown as TravelPhoto[];
    },
    enabled: !!userId,
  });
}

export function useAllTravelPhotos() {
  const userId = useAuth();

  return useQuery({
    queryKey: ["travel_photos_all", userId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("travel_photos" as any)
        .select("*")
        .eq("user_id", userId!)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data || []) as unknown as TravelPhoto[];
    },
    enabled: !!userId,
  });
}

export function useUploadTravelPhoto() {
  const userId = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ file, placeType, placeCode, caption }: { file: File; placeType: string; placeCode: string; caption?: string }) => {
      if (!userId) throw new Error("Não autenticado");
      if (file.size > 10 * 1024 * 1024) throw new Error("Arquivo muito grande. Máximo: 10MB");

      const validTypes = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
      if (!validTypes.includes(file.type)) throw new Error("Use JPG, PNG ou WEBP");

      const fileExt = file.name.split(".").pop();
      const fileName = `${userId}/${placeType}/${placeCode}/${Date.now()}.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from("travel-photos")
        .upload(fileName, file);
      if (uploadError) throw uploadError;

      const ctx = await getHouseholdContext();

      const { error: dbError } = await supabase
        .from("travel_photos" as any)
        .insert({
          user_id: userId,
          household_id: ctx.householdId,
          place_type: placeType,
          place_code: placeCode,
          file_path: fileName,
          file_name: file.name,
          file_size: file.size,
          mime_type: file.type,
          caption: caption || null,
        });
      if (dbError) throw dbError;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["travel_photos"] });
      queryClient.invalidateQueries({ queryKey: ["travel_photos_all"] });
      toast.success("Foto adicionada!");
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useDeleteTravelPhoto() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, filePath }: { id: string; filePath: string }) => {
      const { error: storageError } = await supabase.storage
        .from("travel-photos")
        .remove([filePath]);
      if (storageError) throw storageError;

      const { error: dbError } = await supabase
        .from("travel_photos" as any)
        .delete()
        .eq("id", id);
      if (dbError) throw dbError;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["travel_photos"] });
      queryClient.invalidateQueries({ queryKey: ["travel_photos_all"] });
      toast.success("Foto removida");
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

export async function getPhotoSignedUrl(filePath: string) {
  const { data } = await supabase.storage
    .from("travel-photos")
    .createSignedUrl(filePath, 3600);
  return data?.signedUrl || "";
}
