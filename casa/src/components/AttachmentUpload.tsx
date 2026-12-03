import { useRef } from "react";
import { Upload, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface AttachmentUploadProps {
  onUpload: (file: File) => void;
  isUploading: boolean;
  disabled?: boolean;
  className?: string;
}

export const AttachmentUpload = ({ onUpload, isUploading, disabled, className }: AttachmentUploadProps) => {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onUpload(file);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  return (
    <div className={cn("space-y-2", className)}>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/jpg,image/png,image/webp,application/pdf"
        onChange={handleFileChange}
        disabled={disabled || isUploading}
        className="hidden"
        id="file-upload"
      />
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => fileInputRef.current?.click()}
        disabled={disabled || isUploading}
        className="w-full"
      >
        {isUploading ? (
          <>
            <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            Enviando...
          </>
        ) : (
          <>
            <Upload className="h-4 w-4 mr-2" />
            Adicionar Comprovante
          </>
        )}
      </Button>
      <p className="text-xs text-muted-foreground">
        JPG, PNG, WEBP ou PDF (máx. 5MB)
      </p>
    </div>
  );
};
