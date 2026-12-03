import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, Trash2, Camera, Users } from "lucide-react";
import { useExperiencePlaces, useCreateVisit, useUploadVisitPhoto } from "@/hooks/useExperiences";
import { StarRating } from "@/components/maps/StarRating";
import { toast } from "sonner";
import { format } from "date-fns";
import CreatePlaceDialog from "./CreatePlaceDialog";

interface VisitItem {
  name: string;
  rating: number;
  notes: string;
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  preselectedPlaceId?: string;
}

export default function NewVisitDialog({ open, onOpenChange, preselectedPlaceId }: Props) {
  const { data: places = [] } = useExperiencePlaces();
  const createVisit = useCreateVisit();
  const uploadPhoto = useUploadVisitPhoto();

  const [placeId, setPlaceId] = useState(preselectedPlaceId || "");
  const [visitDate, setVisitDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const [rating, setRating] = useState(0);
  const [notes, setNotes] = useState("");
  const [companions, setCompanions] = useState("");
  const [items, setItems] = useState<VisitItem[]>([]);
  const [photos, setPhotos] = useState<File[]>([]);
  const [showCreatePlace, setShowCreatePlace] = useState(false);

  const reset = () => {
    if (!preselectedPlaceId) setPlaceId("");
    setVisitDate(format(new Date(), "yyyy-MM-dd"));
    setRating(0);
    setNotes("");
    setCompanions("");
    setItems([]);
    setPhotos([]);
  };

  const addItem = () => setItems([...items, { name: "", rating: 0, notes: "" }]);
  const removeItem = (i: number) => setItems(items.filter((_, idx) => idx !== i));
  const updateItem = (i: number, field: keyof VisitItem, value: any) => {
    const copy = [...items];
    (copy[i] as any)[field] = value;
    setItems(copy);
  };

  const handlePhotoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) setPhotos([...photos, ...Array.from(e.target.files)]);
  };

  const handleSubmit = async () => {
    if (!placeId) { toast.error("Selecione um local"); return; }
    try {
      const visit = await createVisit.mutateAsync({
        place_id: placeId,
        visit_date: visitDate,
        rating: rating > 0 ? rating : undefined,
        notes: notes || undefined,
        companions: companions || undefined,
        items: items.filter((it) => it.name.trim()).map((it) => ({
          name: it.name.trim(),
          rating: it.rating > 0 ? it.rating : undefined,
          notes: it.notes || undefined,
        })),
      });
      for (const file of photos) {
        try { await uploadPhoto.mutateAsync({ visitId: visit.id, file }); }
        catch { toast.error(`Erro ao enviar foto: ${file.name}`); }
      }
      toast.success("Visita registrada!");
      reset();
      onOpenChange(false);
    } catch {
      toast.error("Erro ao registrar visita");
    }
  };

  // Sync preselected place
  const effectivePlaceId = placeId || preselectedPlaceId || "";

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="w-[95vw] max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Nova visita</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            {/* Place selector */}
            {!preselectedPlaceId && (
              <div>
                <Label>Local *</Label>
                <div className="flex gap-2">
                  <Select value={effectivePlaceId} onValueChange={setPlaceId}>
                    <SelectTrigger className="flex-1">
                      <SelectValue placeholder="Selecione o local" />
                    </SelectTrigger>
                    <SelectContent>
                      {places.map((p) => (
                        <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button variant="outline" size="icon" onClick={() => setShowCreatePlace(true)}>
                    <Plus className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            )}

            <div>
              <Label>Data da visita</Label>
              <Input type="date" value={visitDate} onChange={(e) => setVisitDate(e.target.value)} />
            </div>

            <div>
              <Label>Nota geral</Label>
              <StarRating value={rating} onChange={setRating} />
            </div>

            <div>
              <Label className="flex items-center gap-1">
                <Users className="h-3.5 w-3.5" /> Com quem fui
              </Label>
              <Input value={companions} onChange={(e) => setCompanions(e.target.value)} placeholder="Ex: Ana, Carlos..." />
            </div>

            <div>
              <Label>Observações</Label>
              <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Ambiente, atendimento..." rows={2} />
            </div>

            {/* Photos */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <Label className="flex items-center gap-1"><Camera className="h-3.5 w-3.5" /> Fotos</Label>
                <label>
                  <input type="file" accept="image/*" multiple onChange={handlePhotoSelect} className="hidden" />
                  <Button variant="outline" size="sm" asChild><span><Plus className="h-3 w-3 mr-1" /> Foto</span></Button>
                </label>
              </div>
              {photos.length > 0 && (
                <div className="grid grid-cols-4 gap-1.5">
                  {photos.map((file, i) => (
                    <div key={i} className="relative group aspect-square">
                      <img src={URL.createObjectURL(file)} alt="" className="w-full h-full object-cover rounded" />
                      <Button variant="destructive" size="icon" className="absolute top-0.5 right-0.5 h-5 w-5 opacity-0 group-hover:opacity-100" onClick={() => setPhotos(photos.filter((_, idx) => idx !== i))}>
                        <Trash2 className="h-2.5 w-2.5" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Items */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <Label>Itens consumidos</Label>
                <Button variant="outline" size="sm" onClick={addItem}><Plus className="h-3 w-3 mr-1" /> Item</Button>
              </div>
              {items.map((item, i) => (
                <div key={i} className="flex gap-2 items-start mb-2">
                  <div className="flex-1 space-y-1">
                    <Input value={item.name} onChange={(e) => updateItem(i, "name", e.target.value)} placeholder="Nome do item" className="text-sm" />
                    <div className="flex items-center gap-2">
                      <StarRating value={item.rating} onChange={(v) => updateItem(i, "rating", v)} size="sm" />
                    </div>
                  </div>
                  <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive shrink-0" onClick={() => removeItem(i)}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              ))}
            </div>

            <Button onClick={handleSubmit} disabled={createVisit.isPending} className="w-full">
              {createVisit.isPending ? "Salvando..." : "Registrar visita"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <CreatePlaceDialog open={showCreatePlace} onOpenChange={setShowCreatePlace} onCreated={(id) => setPlaceId(id)} />
    </>
  );
}
