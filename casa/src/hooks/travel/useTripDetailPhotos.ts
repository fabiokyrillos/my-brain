import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export interface TripDetailPhoto {
  id: string;
  trip_detail_id: string;
  file_path: string;
  file_name: string;
  file_size: number;
  mime_type: string;
  caption: string | null;
  user_id: string;
  household_id: string | null;
  created_at: string;
  url?: string;
}

export const useTripDetailPhotos = (tripDetailId: string) => {
  return useQuery({
    queryKey: ['trip-detail-photos', tripDetailId],
    enabled: !!tripDetailId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('trip_detail_photos' as any)
        .select('*')
        .eq('trip_detail_id', tripDetailId)
        .order('created_at', { ascending: false });
      if (error) throw error;

      const photos = (data as any[]) || [];
      const withUrls = await Promise.all(
        photos.map(async (photo) => {
          const { data: signedData } = await supabase.storage
            .from('travel-photos')
            .createSignedUrl(photo.file_path, 3600);
          return { ...photo, url: signedData?.signedUrl || '' };
        })
      );
      return withUrls as TripDetailPhoto[];
    },
  });
};

export const useUploadTripDetailPhoto = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ tripDetailId, file }: { tripDetailId: string; file: File }) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      const { data: memberData } = await supabase
        .from('household_members')
        .select('household_id')
        .eq('user_id', user.id)
        .eq('status', 'active')
        .single();

      const householdId = memberData?.household_id || null;
      const ext = file.name.split('.').pop();
      const filePath = `${user.id}/trip-details/${tripDetailId}/${crypto.randomUUID()}.${ext}`;

      const { error: uploadError } = await supabase.storage
        .from('travel-photos')
        .upload(filePath, file);
      if (uploadError) throw uploadError;

      const { error: dbError } = await supabase
        .from('trip_detail_photos' as any)
        .insert({
          trip_detail_id: tripDetailId,
          file_path: filePath,
          file_name: file.name,
          file_size: file.size,
          mime_type: file.type,
          user_id: user.id,
          household_id: householdId,
        } as any);
      if (dbError) throw dbError;
    },
    onSuccess: (_, { tripDetailId }) => {
      queryClient.invalidateQueries({ queryKey: ['trip-detail-photos', tripDetailId] });
    },
  });
};

export const useDeleteTripDetailPhoto = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, filePath, tripDetailId }: { id: string; filePath: string; tripDetailId: string }) => {
      await supabase.storage.from('travel-photos').remove([filePath]);
      const { error } = await supabase.from('trip_detail_photos' as any).delete().eq('id', id);
      if (error) throw error;
      return tripDetailId;
    },
    onSuccess: (tripDetailId) => {
      queryClient.invalidateQueries({ queryKey: ['trip-detail-photos', tripDetailId] });
    },
  });
};
