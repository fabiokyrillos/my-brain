import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { getCurrentUserId } from "@/hooks/useAuth";

interface UserSettings {
  id: string;
  user_id: string;
  notification_hour: number;
}

export const useUserSettings = () => {
  return useQuery({
    queryKey: ["user_settings"],
    queryFn: async () => {
      const userId = await getCurrentUserId();
      const { data, error } = await (supabase as any)
        .from("user_settings")
        .select("*")
        .eq("user_id", userId)
        .maybeSingle();
      if (error) throw error;
      return (data as UserSettings | null);
    },
  });
};

export const useUpsertUserSettings = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (values: { notification_hour: number }) => {
      const userId = await getCurrentUserId();
      // Try update first, then insert
      const { data: existing } = await (supabase as any)
        .from("user_settings")
        .select("id")
        .eq("user_id", userId)
        .maybeSingle();

      if (existing) {
        const { data, error } = await (supabase as any)
          .from("user_settings")
          .update({ notification_hour: values.notification_hour, updated_at: new Date().toISOString() })
          .eq("user_id", userId)
          .select()
          .single();
        if (error) throw error;
        return data;
      } else {
        const { data, error } = await (supabase as any)
          .from("user_settings")
          .insert({ user_id: userId, notification_hour: values.notification_hour })
          .select()
          .single();
        if (error) throw error;
        return data;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["user_settings"] });
    },
  });
};
