import { useState } from "react";
import EditPlaceDialog from "@/components/experiences/EditPlaceDialog";
import NewVisitDialog from "@/components/experiences/NewVisitDialog";
import CoverUploadButton from "@/components/experiences/CoverUploadButton";
import { useParams, useNavigate } from "react-router-dom";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, Plus, MapPin, Instagram, Trash2, ExternalLink, Pencil, Heart, Users, Camera, Share2, Image } from "lucide-react";
import { useExperiencePlace, useDeletePlace, useDeleteVisit, useUpdatePlace, useUploadVisitPhoto, useDeleteVisitPhoto } from "@/hooks/useExperiences";
import { StarRating } from "@/components/maps/StarRating";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { toast } from "sonner";
import { StorageImage } from "@/components/StorageImage";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel,
  AlertDialogContent, AlertDialogDescription, AlertDialogFooter,
  AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

const typeLabels: Record<string, string> = {
  restaurante: "🍽️ Restaurante",
  café: "☕ Café",
  bar: "🍺 Bar",
  passeio: "🎯 Passeio",
  outro: "📍 Outro",
};

const ExperiencePlaceDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { data: place, isLoading } = useExperiencePlace(id);
  const deletePlace = useDeletePlace();
  const deleteVisit = useDeleteVisit();
  const updatePlace = useUpdatePlace();
  const uploadPhoto = useUploadVisitPhoto();
  const deletePhoto = useDeleteVisitPhoto();
  const [editOpen, setEditOpen] = useState(false);
  const [visitOpen, setVisitOpen] = useState(false);
  const [expandedPhotos, setExpandedPhotos] = useState<string | null>(null);

  if (isLoading) return <div className="p-6 text-muted-foreground">Carregando...</div>;
  if (!place) return <div className="p-6">Local não encontrado</div>;

  const latestRating = place.visits?.[0]?.rating;
  const isWishlist = place.status === "wishlist";

  const handleDeletePlace = async () => {
    try {
      await deletePlace.mutateAsync(place.id);
      toast.success("Local excluído");
      navigate("/experiencias/locais");
    } catch {
      toast.error("Erro ao excluir");
    }
  };

  const handleDeleteVisit = async (visitId: string) => {
    try {
      await deleteVisit.mutateAsync(visitId);
      toast.success("Visita excluída");
    } catch {
      toast.error("Erro ao excluir visita");
    }
  };

  const toggleWishlist = async () => {
    try {
      await updatePlace.mutateAsync({
        id: place.id,
        status: isWishlist ? "visited" : "wishlist",
      });
      toast.success(isWishlist ? "Marcado como visitado" : "Adicionado à wishlist");
    } catch {
      toast.error("Erro ao atualizar");
    }
  };

  const handlePhotoUpload = async (visitId: string, e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files?.length) return;
    for (const file of Array.from(e.target.files)) {
      try {
        await uploadPhoto.mutateAsync({ visitId, file });
        toast.success("Foto enviada!");
      } catch {
        toast.error(`Erro ao enviar ${file.name}`);
      }
    }
  };

  const handleShareVisit = async (visit: any) => {
    const text = `${place.name} - ${visit.rating ? `${"⭐".repeat(visit.rating)}` : ""}\n${visit.notes || ""}${visit.items?.length ? `\n\nItens: ${visit.items.map((i: any) => i.name).join(", ")}` : ""}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: place.name, text });
      } catch { /* user cancelled */ }
    } else {
      await navigator.clipboard.writeText(text);
      toast.success("Avaliação copiada!");
    }
  };

  return (
    <div className="flex-1 p-4 md:p-6 pb-28 md:pb-6 overflow-x-hidden overflow-y-auto">
      <div className="max-w-3xl mx-auto space-y-6">
        {/* Cover image */}
        {place.cover_image_url && (
          <div className="relative -mx-4 md:-mx-6 -mt-4 md:-mt-6">
            <StorageImage src={place.cover_image_url} alt={place.name} className="w-full h-48 md:h-64 object-cover" />
            <div className="absolute inset-0 bg-gradient-to-t from-background/80 to-transparent" />
          </div>
        )}

        {/* Header */}
        <div className="flex items-start gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate(-1)}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold truncate">{place.name}</h1>
              {isWishlist && <Badge variant="outline" className="text-yellow-600 border-yellow-300">Quero ir</Badge>}
            </div>
            <p className="text-sm text-muted-foreground">{typeLabels[place.type] || place.type}</p>
            <div className="flex flex-wrap gap-1 mt-1">
              {place.categories?.map((c) => (
                <Badge key={c.id} variant="secondary" className="text-xs">
                  {c.category}
                </Badge>
              ))}
            </div>
          </div>
          <div className="flex gap-1 shrink-0 flex-wrap justify-end">
            <Button
              variant={isWishlist ? "default" : "outline"}
              size="icon"
              onClick={toggleWishlist}
              title={isWishlist ? "Remover da wishlist" : "Quero ir"}
            >
              <Heart className={`h-4 w-4 ${isWishlist ? "fill-current" : ""}`} />
            </Button>
            <CoverUploadButton placeId={place.id} currentUrl={place.cover_image_url} />
            <Button variant="outline" size="icon" onClick={() => setEditOpen(true)}>
              <Pencil className="h-4 w-4" />
            </Button>
            <Button size="sm" onClick={() => setVisitOpen(true)}>
              <Plus className="h-4 w-4 mr-1" /> Nova visita
            </Button>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="ghost" size="icon" className="text-destructive">
                  <Trash2 className="h-4 w-4" />
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Excluir local?</AlertDialogTitle>
                  <AlertDialogDescription>
                    Todas as visitas e avaliações serão excluídas permanentemente.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancelar</AlertDialogCancel>
                  <AlertDialogAction onClick={handleDeletePlace}>Excluir</AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        </div>

        {/* Info */}
        <Card className="p-4 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-sm text-muted-foreground">Avaliação mais recente</span>
            {latestRating ? (
              <StarRating value={latestRating} readonly />
            ) : (
              <span className="text-sm text-muted-foreground">Sem avaliação</span>
            )}
          </div>
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">Total de visitas</span>
            <span className="font-medium">{place.visits?.length || 0}</span>
          </div>
          {place.address && (
            <div className="flex items-center gap-2 text-sm">
              <MapPin className="h-4 w-4 text-muted-foreground shrink-0" />
              <span className="truncate">{place.address}</span>
            </div>
          )}
          <div className="flex gap-2">
            {place.maps_url && (
              <a href={place.maps_url} target="_blank" rel="noopener noreferrer">
                <Button variant="outline" size="sm">
                  <MapPin className="h-3 w-3 mr-1" /> Maps
                  <ExternalLink className="h-3 w-3 ml-1" />
                </Button>
              </a>
            )}
            {place.instagram_url && (
              <a
                href={place.instagram_url.startsWith("http") ? place.instagram_url : `https://instagram.com/${place.instagram_url.replace("@", "")}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                <Button variant="outline" size="sm">
                  <Instagram className="h-3 w-3 mr-1" /> Instagram
                  <ExternalLink className="h-3 w-3 ml-1" />
                </Button>
              </a>
            )}
          </div>
        </Card>

        {/* Visits timeline */}
        <div>
          <h2 className="font-semibold mb-3">Histórico de visitas</h2>
          {!place.visits?.length ? (
            <Card className="p-6 text-center text-muted-foreground">
              Nenhuma visita registrada
            </Card>
          ) : (
            <div className="space-y-4 relative">
              <div className="absolute left-[15px] top-2 bottom-2 w-0.5 bg-border" />
              {place.visits.map((visit: any) => (
                <div key={visit.id} className="relative pl-10">
                  <div className="absolute left-2.5 top-4 w-3 h-3 rounded-full border-2 border-background bg-primary ring-2 ring-primary/30" />
                  <Card className="p-4">
                    <div className="flex items-start justify-between">
                      <div>
                        <p className="font-medium text-sm">
                          {format(new Date(visit.visit_date), "d 'de' MMMM, yyyy", { locale: ptBR })}
                        </p>
                        {visit.rating && <StarRating value={visit.rating} readonly size="sm" />}
                      </div>
                      <div className="flex gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-muted-foreground"
                          onClick={() => handleShareVisit(visit)}
                          title="Compartilhar"
                        >
                          <Share2 className="h-3 w-3" />
                        </Button>
                        <label>
                          <input
                            type="file"
                            accept="image/*"
                            multiple
                            onChange={(e) => handlePhotoUpload(visit.id, e)}
                            className="hidden"
                          />
                          <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground" asChild>
                            <span title="Adicionar foto"><Camera className="h-3 w-3" /></span>
                          </Button>
                        </label>
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground">
                              <Trash2 className="h-3 w-3" />
                            </Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>Excluir visita?</AlertDialogTitle>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>Cancelar</AlertDialogCancel>
                              <AlertDialogAction onClick={() => handleDeleteVisit(visit.id)}>Excluir</AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      </div>
                    </div>

                    {visit.companions && (
                      <div className="flex items-center gap-1.5 mt-1.5 text-xs text-muted-foreground">
                        <Users className="h-3 w-3" />
                        <span>{visit.companions}</span>
                      </div>
                    )}

                    {visit.notes && (
                      <p className="text-sm text-muted-foreground mt-2">{visit.notes}</p>
                    )}

                    {/* Photos */}
                    {visit.photos?.length > 0 && (
                      <div className="mt-3">
                        <div className="grid grid-cols-4 gap-1.5">
                          {(expandedPhotos === visit.id ? visit.photos : visit.photos.slice(0, 4)).map((photo: any) => (
                            <div key={photo.id} className="relative group aspect-square">
                              <img
                                src={photo.url}
                                alt={photo.caption || photo.file_name}
                                className="w-full h-full object-cover rounded"
                              />
                              <Button
                                variant="destructive"
                                size="icon"
                                className="absolute top-0.5 right-0.5 h-5 w-5 opacity-0 group-hover:opacity-100 transition-opacity"
                                onClick={() => deletePhoto.mutate({ id: photo.id, file_path: photo.file_path })}
                              >
                                <Trash2 className="h-2.5 w-2.5" />
                              </Button>
                            </div>
                          ))}
                        </div>
                        {visit.photos.length > 4 && expandedPhotos !== visit.id && (
                          <Button variant="ghost" size="sm" className="mt-1 text-xs" onClick={() => setExpandedPhotos(visit.id)}>
                            <Image className="h-3 w-3 mr-1" /> Ver todas ({visit.photos.length})
                          </Button>
                        )}
                      </div>
                    )}

                    {visit.items?.length > 0 && (
                      <div className="mt-3 space-y-1.5">
                        <p className="text-xs font-medium text-muted-foreground">Itens consumidos:</p>
                        {visit.items.map((item: any) => (
                          <div key={item.id} className="flex items-center justify-between text-sm bg-muted/50 rounded px-2 py-1">
                            <span>{item.name}</span>
                            <div className="flex items-center gap-2">
                              {item.rating && <StarRating value={item.rating} readonly size="sm" />}
                              {item.notes && (
                                <span className="text-xs text-muted-foreground max-w-[120px] truncate">
                                  {item.notes}
                                </span>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </Card>
                </div>
              ))}
            </div>
          )}
        </div>
        {place && <EditPlaceDialog open={editOpen} onOpenChange={setEditOpen} place={place} />}
        <NewVisitDialog open={visitOpen} onOpenChange={setVisitOpen} preselectedPlaceId={place.id} />
      </div>
    </div>
  );
};

export default ExperiencePlaceDetail;
