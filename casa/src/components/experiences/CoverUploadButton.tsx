import { useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Camera, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useUpdatePlace } from "@/hooks/useExperiences";
import { toast } from "sonner";

interface Props {
  placeId: string;
  currentUrl?: string | null;
}

export default function CoverUploadButton({ placeId, currentUrl }: Props) {
  const [uploading, setUploading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const updatePlace = useUpdatePlace();

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    try {
      const ext = file.name.split(".").pop() || "jpg";
      const filePath = `covers/${placeId}/${crypto.randomUUID()}.${ext}`;

      const { error: uploadError } = await supabase.storage
        .from("experience-photos")
        .upload(filePath, file);
      if (uploadError) throw uploadError;

      const { data: urlData } = await supabase.storage
        .from("experience-photos")
        .createSignedUrl(filePath, 60 * 60 * 24 * 365); // 1 year

      if (urlData?.signedUrl) {
        await updatePlace.mutateAsync({
          id: placeId,
          cover_image_url: urlData.signedUrl,
        });
        toast.success("Foto de capa atualizada!");
      }
    } catch {
      toast.error("Erro ao enviar foto de capa");
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  return (
    <>
      <input ref={inputRef} type="file" accept="image/*" onChange={handleUpload} className="hidden" />
      <Button
        variant="outline"
        size="sm"
        onClick={() => inputRef.current?.click()}
        disabled={uploading}
      >
        {uploading ? <Loader2 className="h-3.5 w-3.5 mr-1 animate-spin" /> : <Camera className="h-3.5 w-3.5 mr-1" />}
        {currentUrl ? "Trocar capa" : "Foto de capa"}
      </Button>
    </>
  );
}
