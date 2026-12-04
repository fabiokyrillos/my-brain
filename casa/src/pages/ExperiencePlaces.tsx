import { useState, useMemo } from "react";
import { Link } from "react-router-dom";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Plus, Search, Heart, Star } from "lucide-react";
import { useExperiencePlaces } from "@/hooks/useExperiences";
import { StarRating } from "@/components/maps/StarRating";
import CreatePlaceDialog from "@/components/experiences/CreatePlaceDialog";
import NewVisitDialog from "@/components/experiences/NewVisitDialog";

const TYPES = [
  { value: "all", label: "Todos os tipos" },
  { value: "restaurante", label: "🍽️ Restaurante" },
  { value: "café", label: "☕ Café" },
  { value: "bar", label: "🍺 Bar" },
  { value: "passeio", label: "🎯 Passeio" },
  { value: "outro", label: "📍 Outro" },
];

const SORT_OPTIONS = [
  { value: "recent", label: "Mais recentes" },
  { value: "rating", label: "Melhor avaliados" },
  { value: "visits", label: "Mais visitas" },
  { value: "name", label: "Nome A-Z" },
];

const ExperiencePlaces = () => {
  const { data: places = [], isLoading } = useExperiencePlaces();
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [catFilter, setCatFilter] = useState("");
  const [sort, setSort] = useState("recent");
  const [statusFilter, setStatusFilter] = useState("all");
  const [showCreate, setShowCreate] = useState(false);
  const [visitOpen, setVisitOpen] = useState(false);

  const allCategories = useMemo(() => {
    const cats = new Set<string>();
    places.forEach((p) => p.categories?.forEach((c) => cats.add(c.category)));
    return Array.from(cats).sort();
  }, [places]);

  const wishlistCount = useMemo(() => places.filter((p) => p.status === "wishlist").length, [places]);
  const visitedCount = useMemo(() => places.filter((p) => p.status !== "wishlist").length, [places]);

  const filtered = useMemo(() => {
    const result = places.filter((p) => {
      if (statusFilter === "wishlist" && p.status !== "wishlist") return false;
      if (statusFilter === "visited" && p.status === "wishlist") return false;
      if (typeFilter !== "all" && p.type !== typeFilter) return false;
      if (catFilter && !p.categories?.some((c) => c.category === catFilter)) return false;
      if (search && !p.name.toLowerCase().includes(search.toLowerCase())) return false;
      return true;
    });

    result.sort((a, b) => {
      if (sort === "rating") {
        const ra = a.visits?.[0]?.rating ?? 0;
        const rb = b.visits?.[0]?.rating ?? 0;
        return rb - ra;
      }
      if (sort === "visits") return (b.visits?.length || 0) - (a.visits?.length || 0);
      if (sort === "name") return a.name.localeCompare(b.name);
      return new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime();
    });

    return result;
  }, [places, search, typeFilter, catFilter, sort, statusFilter]);

  const typeLabels: Record<string, string> = {
    restaurante: "🍽️ Restaurante",
    café: "☕ Café",
    bar: "🍺 Bar",
    passeio: "🎯 Passeio",
    outro: "📍 Outro",
  };

  return (
    <div className="flex-1 p-4 md:p-6 pb-28 md:pb-6 overflow-x-hidden overflow-y-auto">
      <div className="max-w-4xl mx-auto space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-2xl font-bold">Locais</h1>
          <div className="flex gap-2 shrink-0">
            <Button size="sm" variant="outline" onClick={() => setVisitOpen(true)}>
              <Star className="h-4 w-4 mr-1" /> Nova visita
            </Button>
            <Button size="sm" onClick={() => setShowCreate(true)}>
              <Plus className="h-4 w-4 mr-1" /> Novo local
            </Button>
          </div>
        </div>

        {/* Status tabs */}
        <Tabs value={statusFilter} onValueChange={setStatusFilter}>
          <TabsList className="w-full sm:w-auto">
            <TabsTrigger value="all" className="flex-1 sm:flex-none">Todos ({places.length})</TabsTrigger>
            <TabsTrigger value="visited" className="flex-1 sm:flex-none">Visitados ({visitedCount})</TabsTrigger>
            <TabsTrigger value="wishlist" className="flex-1 sm:flex-none flex items-center gap-1">
              <Heart className="h-3 w-3" /> Quero ir ({wishlistCount})
            </TabsTrigger>
          </TabsList>
        </Tabs>

        {/* Filters */}
        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
          <div className="relative col-span-2 sm:flex-1 sm:min-w-[180px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Buscar local..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
          <Select value={typeFilter} onValueChange={setTypeFilter}>
            <SelectTrigger className="w-full sm:w-[150px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {TYPES.map((t) => (
                <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={sort} onValueChange={setSort}>
            <SelectTrigger className="w-full sm:w-[150px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {SORT_OPTIONS.map((s) => (
                <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          {allCategories.length > 0 && (
            <Select value={catFilter} onValueChange={(v) => setCatFilter(v === "all" ? "" : v)}>
              <SelectTrigger className="col-span-2 w-full sm:w-[150px]">
                <SelectValue placeholder="Categoria" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas categorias</SelectItem>
                {allCategories.map((c) => (
                  <SelectItem key={c} value={c}>{c}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>

        <p className="text-sm text-muted-foreground">{filtered.length} local(is)</p>

        {/* List */}
        <div className="grid gap-3 sm:grid-cols-2">
          {filtered.map((place) => {
            const latestVisit = place.visits?.[0];
            const isWishlist = place.status === "wishlist";
            return (
              <Link key={place.id} to={`/experiencias/local/${place.id}`}>
                <Card className={`p-4 hover:bg-accent/50 transition-colors h-full ${isWishlist ? "border-yellow-300/50" : ""}`}>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <p className="font-semibold truncate">{place.name}</p>
                        {isWishlist && <Heart className="h-3.5 w-3.5 text-yellow-500 fill-yellow-500 shrink-0" />}
                      </div>
                      <p className="text-xs text-muted-foreground">{typeLabels[place.type] || place.type}</p>
                      {place.address && (
                        <p className="text-xs text-muted-foreground truncate mt-0.5">{place.address}</p>
                      )}
                      <div className="flex flex-wrap gap-1 mt-2">
                        {place.categories?.map((c) => (
                          <Badge key={c.id} variant="secondary" className="text-xs px-1.5 py-0">
                            {c.category}
                          </Badge>
                        ))}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      {latestVisit?.rating ? (
                        <StarRating value={latestVisit.rating} readonly size="sm" />
                      ) : (
                        <span className="text-xs text-muted-foreground">{isWishlist ? "Wishlist" : "Sem nota"}</span>
                      )}
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {place.visits?.length || 0} visita{(place.visits?.length || 0) !== 1 ? "s" : ""}
                      </p>
                    </div>
                  </div>
                </Card>
              </Link>
            );
          })}
        </div>

        {!isLoading && filtered.length === 0 && (
          <Card className="p-8 text-center text-muted-foreground">
            <p>Nenhum local encontrado</p>
            <Button size="sm" variant="outline" className="mt-3" onClick={() => setShowCreate(true)}>
              Criar novo local
            </Button>
          </Card>
        )}

        <CreatePlaceDialog open={showCreate} onOpenChange={setShowCreate} />
        <NewVisitDialog open={visitOpen} onOpenChange={setVisitOpen} />
      </div>
    </div>
  );
};

export default ExperiencePlaces;
