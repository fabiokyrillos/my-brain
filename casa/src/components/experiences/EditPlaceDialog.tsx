import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { X, Heart } from "lucide-react";
import { useUpdatePlace, type ExperiencePlace } from "@/hooks/useExperiences";
import { toast } from "sonner";

const TYPES = [
  { value: "restaurante", label: "🍽️ Restaurante" },
  { value: "café", label: "☕ Café" },
  { value: "bar", label: "🍺 Bar" },
  { value: "passeio", label: "🎯 Passeio" },
  { value: "outro", label: "📍 Outro" },
];

const RESTAURANT_CATEGORIES = [
  "Pizzaria", "Hamburgueria", "Japonesa", "Italiana", "Cafeteria",
  "Steakhouse", "Brasileira", "Mexicana", "Árabe", "Chinesa",
  "Francesa", "Vegana", "Artesanal", "Fast Food", "Frutos do Mar",
];

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  place: ExperiencePlace;
}

export default function EditPlaceDialog({ open, onOpenChange, place }: Props) {
  const [name, setName] = useState(place.name);
  const [type, setType] = useState(place.type);
  const [address, setAddress] = useState(place.address || "");
  const [mapsUrl, setMapsUrl] = useState(place.maps_url || "");
  const [instagramUrl, setInstagramUrl] = useState(place.instagram_url || "");
  const [categories, setCategories] = useState<string[]>(place.categories?.map((c) => c.category) || []);
  const [customCat, setCustomCat] = useState("");
  const [isWishlist, setIsWishlist] = useState(place.status === "wishlist");
  const updatePlace = useUpdatePlace();

  useEffect(() => {
    if (open) {
      setName(place.name);
      setType(place.type);
      setAddress(place.address || "");
      setMapsUrl(place.maps_url || "");
      setInstagramUrl(place.instagram_url || "");
      setCategories(place.categories?.map((c) => c.category) || []);
      setIsWishlist(place.status === "wishlist");
    }
  }, [open, place]);

  const addCategory = (cat: string) => {
    if (cat && !categories.includes(cat)) setCategories([...categories, cat]);
  };
  const removeCategory = (cat: string) => setCategories(categories.filter((c) => c !== cat));

  const handleSubmit = async () => {
    if (!name.trim()) { toast.error("Nome é obrigatório"); return; }
    try {
      await updatePlace.mutateAsync({
        id: place.id,
        name: name.trim(),
        type,
        status: isWishlist ? "wishlist" : "visited",
        address: address || undefined,
        maps_url: mapsUrl || undefined,
        instagram_url: instagramUrl || undefined,
        categories,
      });
      toast.success("Local atualizado!");
      onOpenChange(false);
    } catch {
      toast.error("Erro ao atualizar");
    }
  };

  const showCategories = type === "restaurante" || type === "café" || type === "bar";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Editar local</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div>
            <Label>Nome *</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div>
            <Label>Tipo</Label>
            <Select value={type} onValueChange={setType}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {TYPES.map((t) => (
                  <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Wishlist toggle */}
          <div className="flex items-center justify-between">
            <Label className="flex items-center gap-1.5">
              <Heart className="h-3.5 w-3.5 text-yellow-500" /> Quero ir (wishlist)
            </Label>
            <Switch checked={isWishlist} onCheckedChange={setIsWishlist} />
          </div>

          {showCategories && (
            <div>
              <Label>Categorias</Label>
              <div className="flex flex-wrap gap-1 mb-2">
                {categories.map((c) => (
                  <Badge key={c} variant="secondary" className="gap-1">
                    {c}
                    <X className="h-3 w-3 cursor-pointer" onClick={() => removeCategory(c)} />
                  </Badge>
                ))}
              </div>
              <div className="flex flex-wrap gap-1 mb-2">
                {RESTAURANT_CATEGORIES.filter((c) => !categories.includes(c)).map((c) => (
                  <Badge key={c} variant="outline" className="cursor-pointer hover:bg-accent" onClick={() => addCategory(c)}>
                    {c}
                  </Badge>
                ))}
              </div>
              <div className="flex gap-2">
                <Input
                  value={customCat}
                  onChange={(e) => setCustomCat(e.target.value)}
                  placeholder="Outra categoria..."
                  className="flex-1"
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && customCat.trim()) { addCategory(customCat.trim()); setCustomCat(""); }
                  }}
                />
                <Button type="button" variant="outline" size="sm" onClick={() => { if (customCat.trim()) { addCategory(customCat.trim()); setCustomCat(""); } }}>+</Button>
              </div>
            </div>
          )}
          <div>
            <Label>Endereço</Label>
            <Input value={address} onChange={(e) => setAddress(e.target.value)} />
          </div>
          <div>
            <Label>Google Maps</Label>
            <Input value={mapsUrl} onChange={(e) => setMapsUrl(e.target.value)} />
          </div>
          <div>
            <Label>Instagram</Label>
            <Input value={instagramUrl} onChange={(e) => setInstagramUrl(e.target.value)} />
          </div>
          <Button onClick={handleSubmit} disabled={updatePlace.isPending} className="w-full">
            {updatePlace.isPending ? "Salvando..." : "Salvar alterações"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
