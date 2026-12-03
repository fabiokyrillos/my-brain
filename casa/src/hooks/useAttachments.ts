import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { getHouseholdContext } from "@/hooks/useHouseholdContext";

export const useAttachments = (transactionId?: string, transactionType?: "income" | "expense") => {
  const queryClient = useQueryClient();

  const { data: attachments = [], isLoading } = useQuery({
    queryKey: ["attachments", transactionId, transactionType],
    queryFn: async () => {
      if (!transactionId || !transactionType) return [];
      const { data, error } = await supabase.from("transaction_attachments").select("*").eq("transaction_id", transactionId).eq("transaction_type", transactionType).order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
    enabled: !!transactionId && !!transactionType,
  });

  const uploadMutation = useMutation({
    mutationFn: async ({ file, transactionId, transactionType }: { file: File; transactionId: string; transactionType: "income" | "expense" }) => {
      if (file.size > 5 * 1024 * 1024) throw new Error("Arquivo muito grande. Tamanho máximo: 5MB");
      const validTypes = ["image/jpeg", "image/jpg", "image/png", "image/webp", "application/pdf"];
      if (!validTypes.includes(file.type)) throw new Error("Tipo de arquivo inválido. Use JPG, PNG, WEBP ou PDF");

      const ctx = await getHouseholdContext();
      const fileExt = file.name.split(".").pop();
      const fileName = `${ctx.userId}/${transactionId}/${Date.now()}.${fileExt}`;

      const { error: uploadError } = await supabase.storage.from("transaction-attachments").upload(fileName, file);
      if (uploadError) throw uploadError;

      const { data, error: dbError } = await supabase.from("transaction_attachments").insert([{ transaction_id: transactionId, transaction_type: transactionType, file_name: file.name, file_path: fileName, file_size: file.size, mime_type: file.type, user_id: ctx.userId, household_id: ctx.householdId } as any]).select().single();
      if (dbError) throw dbError;
      return data;
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["attachments", transactionId, transactionType] }); toast.success("Anexo enviado com sucesso"); },
    onError: (error: Error) => { toast.error(error.message || "Erro ao enviar anexo"); },
  });

  const deleteMutation = useMutation({
    mutationFn: async ({ id, filePath }: { id: string; filePath: string }) => {
      const { error: storageError } = await supabase.storage.from("transaction-attachments").remove([filePath]);
      if (storageError) throw storageError;
      const { error: dbError } = await supabase.from("transaction_attachments").delete().eq("id", id);
      if (dbError) throw dbError;
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["attachments", transactionId, transactionType] }); toast.success("Anexo removido com sucesso"); },
    onError: (error: Error) => { toast.error(error.message || "Erro ao remover anexo"); },
  });

  const getFileUrl = async (filePath: string) => {
    const { data } = await supabase.storage.from("transaction-attachments").createSignedUrl(filePath, 3600);
    return data?.signedUrl || '';
  };

  return { attachments, isLoading, upload: uploadMutation.mutate, isUploading: uploadMutation.isPending, deleteAttachment: deleteMutation.mutate, isDeleting: deleteMutation.isPending, getFileUrl };
};
