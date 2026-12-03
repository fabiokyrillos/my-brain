import { useState, useEffect, useMemo } from "react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Camera, Search, Trash2, X, Loader2, MapPin } from "lucide-react";
import { useAllTravelPhotos, getPhotoSignedUrl, useDeleteTravelPhoto, type TravelPhoto } from "@/hooks/useTravelPhotos";
import { countries, brazilStates } from "@/data/countries";
import { StarRating } from "./StarRating";
import type { VisitedPlace } from "@/hooks/useVisitedPlaces";

interface TravelGalleryProps {
  countriesDetailed: VisitedPlace[];
  statesDetailed: VisitedPlace[];
}

export function TravelGallery({ countriesDetailed, statesDetailed }: TravelGalleryProps) {
  const { data: photos = [], isLoading } = useAllTravelPhotos();
  const deleteMutation = useDeleteTravelPhoto();
  const [search, setSearch] = useState("");
  const [signedUrls, setSignedUrls] = useState<Record<string, string>>({});
  const [lightbox, setLightbox] = useState<TravelPhoto | null>(null);

  // Load signed URLs for visible photos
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
        setSignedUrls((prev) => ({ ...prev, ...newUrls }));
      }
    };
    if (photos.length > 0) loadUrls();
  }, [photos]);

  const getPlaceName = (type: string, code: string) => {
    if (type === "country") {
      const c = countries.find((c) => c.code === code);
      return c ? `${c.emoji} ${c.name}` : code;
    }
    const s = brazilStates.find((s) => s.code === code);
    return s ? `🇧🇷 ${s.name}` : code;
  };

  const getPlaceRating = (type: string, code: string) => {
    const list = type === "country" ? countriesDetailed : statesDetailed;
    const place = list.find((p) => p.code === code);
    return (place as any)?.rating || 0;
  };

  // Group photos by place
  const groupedPhotos = useMemo(() => {
    const groups: Record<string, { name: string; rating: number; photos: TravelPhoto[] }> = {};
    const filtered = search
      ? photos.filter((p) => {
          const name = getPlaceName(p.place_type, p.place_code).toLowerCase();
          return name.includes(search.toLowerCase()) || (p.caption || "").toLowerCase().includes(search.toLowerCase());
        })
      : photos;

    filtered.forEach((photo) => {
      const key = `${photo.place_type}-${photo.place_code}`;
      if (!groups[key]) {
        groups[key] = {
          name: getPlaceName(photo.place_type, photo.place_code),
          rating: getPlaceRating(photo.place_type, photo.place_code),
          photos: [],
        };
      }
      groups[key].photos.push(photo);
    });
    return groups;
  }, [photos, search, countriesDetailed, statesDetailed]);

  if (isLoading) {
    return (
      <Card className="p-8 flex items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </Card>
    );
  }

  if (photos.length === 0) {
    return (
      <Card className="p-8 text-center">
        <Camera className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
        <p className="text-sm text-muted-foreground">Nenhuma foto adicionada ainda.</p>
        <p className="text-xs text-muted-foreground mt-1">
          Clique no ícone 📝 de um destino visitado para adicionar fotos.
        </p>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <div className="relative">
        <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Buscar destino ou legenda..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-8 h-9"
        />
      </div>

      {Object.entries(groupedPhotos).map(([key, group]) => (
        <Card key={key} className="p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <MapPin className="h-4 w-4 text-primary" />
              <h3 className="text-sm font-semibold">{group.name}</h3>
              <Badge variant="outline" className="text-xs">{group.photos.length} foto{group.photos.length > 1 ? "s" : ""}</Badge>
            </div>
            {group.rating > 0 && <StarRating value={group.rating} readonly size="sm" />}
          </div>
          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2">
            {group.photos.map((photo) => (
              <div
                key={photo.id}
                className="relative aspect-square rounded-lg overflow-hidden cursor-pointer group border border-border hover:border-primary/50 transition-colors"
                onClick={() => setLightbox(photo)}
              >
                {signedUrls[photo.id] ? (
                  <img
                    src={signedUrls[photo.id]}
                    alt={photo.caption || photo.file_name}
                    className="w-full h-full object-cover"
                    loading="lazy"
                  />
                ) : (
                  <div className="w-full h-full bg-muted flex items-center justify-center">
                    <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                  </div>
                )}
                <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-colors flex items-end">
                  {photo.caption && (
                    <p className="text-xs text-white p-1 opacity-0 group-hover:opacity-100 transition-opacity truncate w-full">
                      {photo.caption}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </Card>
      ))}

      {/* Lightbox */}
      <Dialog open={!!lightbox} onOpenChange={(open) => !open && setLightbox(null)}>
        <DialogContent className="sm:max-w-[600px] p-0 overflow-hidden">
          {lightbox && signedUrls[lightbox.id] && (
            <div>
              <img
                src={signedUrls[lightbox.id]}
                alt={lightbox.caption || lightbox.file_name}
                className="w-full max-h-[70vh] object-contain bg-black"
              />
              <div className="p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium">
                    {getPlaceName(lightbox.place_type, lightbox.place_code)}
                  </p>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-destructive hover:text-destructive"
                    onClick={() => {
                      deleteMutation.mutate({ id: lightbox.id, filePath: lightbox.file_path });
                      setLightbox(null);
                    }}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
                {lightbox.caption && (
                  <p className="text-sm text-muted-foreground">{lightbox.caption}</p>
                )}
                <p className="text-xs text-muted-foreground">
                  {new Date(lightbox.created_at).toLocaleDateString("pt-BR")}
                </p>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
