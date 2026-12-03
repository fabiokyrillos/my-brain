import { useState, useEffect, useRef } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Calendar, StickyNote, Camera, Loader2, Trash2, Upload } from 'lucide-react';
import { StarRating } from './StarRating';
import { useTravelPhotos, useUploadTravelPhoto, useDeleteTravelPhoto, getPhotoSignedUrl, type TravelPhoto } from '@/hooks/useTravelPhotos';
import type { VisitedPlace } from '@/hooks/useVisitedPlaces';

interface PlaceDetailsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  placeName: string;
  placeEmoji?: string;
  detail: VisitedPlace | undefined;
  onSave: (data: { visited_date: string | null; notes: string | null; rating: number | null }) => void;
}

export function PlaceDetailsDialog({ open, onOpenChange, placeName, placeEmoji, detail, onSave }: PlaceDetailsDialogProps) {
  const [visitedDate, setVisitedDate] = useState('');
  const [notes, setNotes] = useState('');
  const [rating, setRating] = useState(0);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [caption, setCaption] = useState('');
  const [signedUrls, setSignedUrls] = useState<Record<string, string>>({});

  const placeType = detail ? (('country_code' in (detail as any)) || detail.code?.length === 2 ? 'country' : 'state') : undefined;
  // Determine place type based on context
  const resolvedPlaceType = placeEmoji ? 'country' : 'state';
  const placeCode = detail?.code || '';

  const { data: photos = [] } = useTravelPhotos(resolvedPlaceType, placeCode);
  const uploadPhoto = useUploadTravelPhoto();
  const deletePhoto = useDeleteTravelPhoto();

  useEffect(() => {
    if (detail) {
      setVisitedDate(detail.visited_date || '');
      setNotes(detail.notes || '');
      setRating((detail as any).rating || 0);
    } else {
      setVisitedDate('');
      setNotes('');
      setRating(0);
    }
  }, [detail, open]);

  // Load signed URLs
  useEffect(() => {
    const loadUrls = async () => {
      const newUrls: Record<string, string> = {};
      for (const photo of photos) {
        if (!signedUrls[photo.id]) {
          const url = await getPhotoSignedUrl(photo.file_path);
          newUrls[photo.id] = url;
        }
      }
      if (Object.keys(newUrls).length > 0) {
        setSignedUrls(prev => ({ ...prev, ...newUrls }));
      }
    };
    if (photos.length > 0) loadUrls();
  }, [photos]);

  const handleSave = () => {
    onSave({
      visited_date: visitedDate || null,
      notes: notes || null,
      rating: rating || null,
    });
    onOpenChange(false);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !placeCode) return;
    uploadPhoto.mutate({
      file,
      placeType: resolvedPlaceType,
      placeCode,
      caption: caption || undefined,
    });
    setCaption('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[480px] max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {placeEmoji && <span>{placeEmoji}</span>}
            {placeName}
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          {/* Rating */}
          <div className="space-y-2">
            <label className="text-sm font-medium">Avaliação</label>
            <StarRating value={rating} onChange={setRating} />
          </div>

          {/* Date */}
          <div className="space-y-2">
            <label className="text-sm font-medium flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5" /> Data da visita
            </label>
            <Input
              type="date"
              value={visitedDate}
              onChange={(e) => setVisitedDate(e.target.value)}
            />
          </div>

          {/* Notes */}
          <div className="space-y-2">
            <label className="text-sm font-medium flex items-center gap-1.5">
              <StickyNote className="h-3.5 w-3.5" /> Anotações
            </label>
            <Textarea
              placeholder="Ex: Viagem incrível em família..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={3}
            />
          </div>

          {/* Photos section */}
          <div className="space-y-2">
            <label className="text-sm font-medium flex items-center gap-1.5">
              <Camera className="h-3.5 w-3.5" /> Fotos
            </label>

            {/* Existing photos grid */}
            {photos.length > 0 && (
              <div className="grid grid-cols-3 gap-2">
                {photos.map((photo) => (
                  <div key={photo.id} className="relative aspect-square rounded-lg overflow-hidden group border border-border">
                    {signedUrls[photo.id] ? (
                      <img
                        src={signedUrls[photo.id]}
                        alt={photo.caption || photo.file_name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full bg-muted flex items-center justify-center">
                        <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                      </div>
                    )}
                    <button
                      onClick={() => deletePhoto.mutate({ id: photo.id, filePath: photo.file_path })}
                      className="absolute top-1 right-1 p-1 bg-black/60 rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <Trash2 className="h-3 w-3 text-white" />
                    </button>
                    {photo.caption && (
                      <div className="absolute bottom-0 left-0 right-0 bg-black/50 p-1">
                        <p className="text-xs text-white truncate">{photo.caption}</p>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* Upload */}
            <div className="space-y-2">
              <Input
                placeholder="Legenda (opcional)"
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                className="h-8 text-xs"
              />
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/jpg,image/png,image/webp"
                onChange={handleFileUpload}
                className="hidden"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploadPhoto.isPending}
                className="w-full"
              >
                {uploadPhoto.isPending ? (
                  <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Enviando...</>
                ) : (
                  <><Upload className="h-4 w-4 mr-2" />Adicionar Foto</>
                )}
              </Button>
              <p className="text-xs text-muted-foreground">JPG, PNG ou WEBP (máx. 10MB)</p>
            </div>
          </div>

          <Button onClick={handleSave} className="w-full">
            Salvar
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
