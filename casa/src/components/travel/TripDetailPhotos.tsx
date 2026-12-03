import { useRef } from 'react';
import { Camera, X, Loader2 } from 'lucide-react';
import { useTripDetailPhotos, useUploadTripDetailPhoto, useDeleteTripDetailPhoto } from '@/hooks/travel/useTripDetailPhotos';
import { toast } from 'sonner';

interface Props {
  tripDetailId: string;
}

const TripDetailPhotos = ({ tripDetailId }: Props) => {
  const { data: photos = [], isLoading } = useTripDetailPhotos(tripDetailId);
  const uploadPhoto = useUploadTripDetailPhoto();
  const deletePhoto = useDeleteTripDetailPhoto();
  const inputRef = useRef<HTMLInputElement>(null);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;
    for (const file of Array.from(files)) {
      try {
        await uploadPhoto.mutateAsync({ tripDetailId, file });
        toast.success('Foto adicionada');
      } catch {
        toast.error('Erro ao enviar foto');
      }
    }
    if (inputRef.current) inputRef.current.value = '';
  };

  const handleDelete = async (photo: { id: string; file_path: string }) => {
    try {
      await deletePhoto.mutateAsync({ id: photo.id, filePath: photo.file_path, tripDetailId });
      toast.success('Foto removida');
    } catch {
      toast.error('Erro ao remover');
    }
  };

  return (
    <div className="flex flex-wrap gap-1.5 mt-1.5">
      {photos.map((p) => (
        <div key={p.id} className="relative w-12 h-12 rounded-md overflow-hidden group/photo">
          <img src={p.url} alt={p.file_name} className="w-full h-full object-cover" />
          <button
            onClick={(e) => { e.stopPropagation(); handleDelete(p); }}
            className="absolute top-0 right-0 p-0.5 bg-destructive/80 text-destructive-foreground rounded-bl opacity-0 group-hover/photo:opacity-100 transition-opacity"
          >
            <X className="h-2.5 w-2.5" />
          </button>
        </div>
      ))}
      <button
        onClick={() => inputRef.current?.click()}
        disabled={uploadPhoto.isPending}
        className="w-12 h-12 rounded-md border border-dashed border-border hover:border-primary/50 flex items-center justify-center text-muted-foreground hover:text-primary transition-colors"
      >
        {uploadPhoto.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />}
      </button>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={handleUpload}
      />
    </div>
  );
};

export default TripDetailPhotos;
