import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, MapPin, Star, UtensilsCrossed, TrendingUp, Trophy, Heart, Search, Award } from "lucide-react";
import { useExperiencePlaces, useSearchVisitItems } from "@/hooks/useExperiences";
import { StarRating } from "@/components/maps/StarRating";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Progress } from "@/components/ui/progress";
import NewVisitDialog from "@/components/experiences/NewVisitDialog";

// Achievement definitions
const getAchievements = (stats: {
  totalPlaces: number;
  totalVisits: number;
  uniqueTypes: number;
  uniqueCategories: number;
  totalItems: number;
  wishlistCount: number;
}) => [
  { icon: "🍽️", title: "Primeiro passo", desc: "Registre seu primeiro local", current: stats.totalPlaces, target: 1, category: "Exploração" },
  { icon: "🏅", title: "Explorador", desc: "Registre 5 locais", current: stats.totalPlaces, target: 5, category: "Exploração" },
  { icon: "🌟", title: "Habitué", desc: "Registre 10 locais", current: stats.totalPlaces, target: 10, category: "Exploração" },
  { icon: "🗺️", title: "Mestre gastronômico", desc: "Registre 25 locais", current: stats.totalPlaces, target: 25, category: "Exploração" },
  { icon: "🔄", title: "Cliente fiel", desc: "Faça 10 visitas", current: stats.totalVisits, target: 10, category: "Visitas" },
  { icon: "🎯", title: "Super frequentador", desc: "Faça 25 visitas", current: stats.totalVisits, target: 25, category: "Visitas" },
  { icon: "💯", title: "Centenário", desc: "Faça 100 visitas", current: stats.totalVisits, target: 100, category: "Visitas" },
  { icon: "🍕", title: "Eclético", desc: "Visite 3 tipos diferentes", current: stats.uniqueTypes, target: 3, category: "Diversidade" },
  { icon: "🌎", title: "Mundo em sabores", desc: "Experimente 5 categorias", current: stats.uniqueCategories, target: 5, category: "Diversidade" },
  { icon: "📋", title: "Gourmet", desc: "Avalie 10 itens consumidos", current: stats.totalItems, target: 10, category: "Detalhes" },
  { icon: "📝", title: "Crítico", desc: "Avalie 50 itens consumidos", current: stats.totalItems, target: 50, category: "Detalhes" },
  { icon: "❤️", title: "Sonhador", desc: "Tenha 5 locais na wishlist", current: stats.wishlistCount, target: 5, category: "Wishlist" },
];

const ExperiencesDashboard = () => {
  const { data: places = [], isLoading } = useExperiencePlaces();
  const [rankingCategory, setRankingCategory] = useState("all");
  const [activeTab, setActiveTab] = useState("overview");
  const [itemSearch, setItemSearch] = useState("");
  const [visitOpen, setVisitOpen] = useState(false);
  const { data: searchResults = [] } = useSearchVisitItems(itemSearch);

  const stats = useMemo(() => {
    const totalPlaces = places.length;
    const totalVisits = places.reduce((s, p) => s + (p.visits?.length || 0), 0);
    const allRatings = places
      .flatMap((p) => p.visits || [])
      .map((v) => v.rating)
      .filter((r): r is number => r !== null && r > 0);
    const avgRating = allRatings.length ? allRatings.reduce((s, r) => s + r, 0) / allRatings.length : 0;

    const catCount: Record<string, number> = {};
    places.forEach((p) =>
      p.categories?.forEach((c) => {
        catCount[c.category] = (catCount[c.category] || 0) + 1;
      })
    );
    const topCategory = Object.entries(catCount).sort((a, b) => b[1] - a[1])[0]?.[0] || "—";
    const uniqueTypes = new Set(places.map((p) => p.type)).size;
    const uniqueCategories = Object.keys(catCount).length;
    const wishlistCount = places.filter((p) => p.status === "wishlist").length;

    return { totalPlaces, totalVisits, avgRating, topCategory, uniqueTypes, uniqueCategories, wishlistCount };
  }, [places]);

  const totalItems = useMemo(() => {
    return places.reduce((sum, p) => {
      return sum + (p.visits || []).reduce((vs: number, v: any) => vs + (v.items?.length || 0), 0);
    }, 0);
  }, [places]);

  const achievements = useMemo(() => getAchievements({ ...stats, totalItems }), [stats, totalItems]);
  const completedAchievements = achievements.filter((a) => a.current >= a.target).length;

  const recentPlaces = useMemo(() => places.filter((p) => p.status !== "wishlist").slice(0, 6), [places]);
  const wishlistPlaces = useMemo(() => places.filter((p) => p.status === "wishlist").slice(0, 4), [places]);

  const topPlaces = useMemo(() => {
    return places
      .filter((p) => p.status !== "wishlist")
      .map((p) => ({ ...p, latestRating: p.visits?.[0]?.rating ?? 0 }))
      .filter((p) => p.latestRating > 0)
      .sort((a, b) => b.latestRating - a.latestRating)
      .slice(0, 5);
  }, [places]);

  return (
    <div className="flex-1 p-4 md:p-6 pb-28 md:pb-6 overflow-x-hidden overflow-y-auto">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">Experiências</h1>
            <p className="text-sm text-muted-foreground">Seu diário de restaurantes, cafés e passeios</p>
          </div>
          <div className="flex gap-2">
            <Button size="sm" onClick={() => setVisitOpen(true)}>
              <Plus className="h-4 w-4 mr-1" /> Nova visita
            </Button>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          <Card className="p-4 text-center">
            <MapPin className="h-5 w-5 mx-auto text-primary mb-1" />
            <p className="text-2xl font-bold">{stats.totalPlaces}</p>
            <p className="text-xs text-muted-foreground">Locais</p>
          </Card>
          <Card className="p-4 text-center">
            <UtensilsCrossed className="h-5 w-5 mx-auto text-primary mb-1" />
            <p className="text-2xl font-bold">{stats.totalVisits}</p>
            <p className="text-xs text-muted-foreground">Visitas</p>
          </Card>
          <Card className="p-4 text-center">
            <Star className="h-5 w-5 mx-auto text-yellow-500 mb-1" />
            <p className="text-2xl font-bold">{stats.avgRating > 0 ? stats.avgRating.toFixed(1) : "—"}</p>
            <p className="text-xs text-muted-foreground">Nota média</p>
          </Card>
          <Card className="p-4 text-center">
            <Heart className="h-5 w-5 mx-auto text-red-400 mb-1" />
            <p className="text-2xl font-bold">{stats.wishlistCount}</p>
            <p className="text-xs text-muted-foreground">Quero ir</p>
          </Card>
          <Card className="p-4 text-center">
            <Award className="h-5 w-5 mx-auto text-primary mb-1" />
            <p className="text-2xl font-bold">{completedAchievements}/{achievements.length}</p>
            <p className="text-xs text-muted-foreground">Conquistas</p>
          </Card>
        </div>

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList>
            <TabsTrigger value="overview">Visão geral</TabsTrigger>
            <TabsTrigger value="search">Buscar itens</TabsTrigger>
            <TabsTrigger value="achievements">Conquistas</TabsTrigger>
          </TabsList>

          <TabsContent value="overview" className="space-y-6 mt-4">
            {/* Wishlist */}
            {wishlistPlaces.length > 0 && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Heart className="h-4 w-4 text-red-400" />
                    <h2 className="font-semibold">Quero ir</h2>
                  </div>
                  <Link to="/experiencias/locais" className="text-xs text-primary hover:underline">
                    Ver todos
                  </Link>
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  {wishlistPlaces.map((place) => (
                    <Link key={place.id} to={`/experiencias/local/${place.id}`}>
                      <Card className="p-3 hover:bg-accent/50 transition-colors border-yellow-300/30">
                        <div className="flex items-center gap-2">
                          <Heart className="h-3.5 w-3.5 text-yellow-500 fill-yellow-500 shrink-0" />
                          <div className="min-w-0 flex-1">
                            <p className="font-medium truncate text-sm">{place.name}</p>
                            <div className="flex gap-1 mt-0.5">
                              {place.categories?.slice(0, 2).map((c) => (
                                <Badge key={c.id} variant="outline" className="text-xs px-1 py-0">{c.category}</Badge>
                              ))}
                            </div>
                          </div>
                        </div>
                      </Card>
                    </Link>
                  ))}
                </div>
              </div>
            )}

            <div className="grid md:grid-cols-2 gap-6">
              {/* Recent */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="font-semibold">Últimas experiências</h2>
                  <Link to="/experiencias/locais" className="text-xs text-primary hover:underline">
                    Ver todos
                  </Link>
                </div>
                {isLoading ? (
                  <p className="text-sm text-muted-foreground">Carregando...</p>
                ) : recentPlaces.length === 0 ? (
                  <Card className="p-6 text-center text-muted-foreground">
                    <UtensilsCrossed className="h-8 w-8 mx-auto mb-2 opacity-50" />
                    <p className="text-sm">Nenhuma experiência registrada</p>
                    <Button size="sm" variant="outline" className="mt-3" onClick={() => setVisitOpen(true)}>
                      Registrar primeira
                    </Button>
                  </Card>
                ) : (
                  recentPlaces.map((place) => (
                    <PlaceCard key={place.id} place={place} />
                  ))
                )}
              </div>

              {/* Top rated */}
              <div className="space-y-3">
                <h2 className="font-semibold">Melhores avaliados</h2>
                {topPlaces.length === 0 ? (
                  <Card className="p-6 text-center text-muted-foreground">
                    <Star className="h-8 w-8 mx-auto mb-2 opacity-50" />
                    <p className="text-sm">Avalie locais para ver seu ranking</p>
                  </Card>
                ) : (
                  topPlaces.map((place, i) => (
                    <Link key={place.id} to={`/experiencias/local/${place.id}`}>
                      <Card className="p-3 hover:bg-accent/50 transition-colors flex items-center gap-3">
                        <span className="text-lg font-bold text-muted-foreground w-6 text-center">
                          {i + 1}
                        </span>
                        <div className="flex-1 min-w-0">
                          <p className="font-medium truncate">{place.name}</p>
                          <div className="flex items-center gap-2">
                            <StarRating value={place.latestRating} readonly size="sm" />
                            <span className="text-xs text-muted-foreground">
                              {place.visits?.length || 0} visita{(place.visits?.length || 0) !== 1 ? "s" : ""}
                            </span>
                          </div>
                        </div>
                      </Card>
                    </Link>
                  ))
                )}
              </div>
            </div>

            {/* Category Rankings */}
            {places.length > 0 && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Trophy className="h-4 w-4 text-primary" />
                    <h2 className="font-semibold">Ranking por categoria</h2>
                  </div>
                  <Select value={rankingCategory} onValueChange={setRankingCategory}>
                    <SelectTrigger className="min-w-[120px] w-full sm:w-[160px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Todas</SelectItem>
                      {Array.from(new Set(places.flatMap((p) => p.categories?.map((c) => c.category) || []))).sort().map((cat) => (
                        <SelectItem key={cat} value={cat}>{cat}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  {places
                    .filter((p) => p.status !== "wishlist")
                    .filter((p) => rankingCategory === "all" || p.categories?.some((c) => c.category === rankingCategory))
                    .map((p) => ({ ...p, latestRating: p.visits?.[0]?.rating ?? 0 }))
                    .filter((p) => p.latestRating > 0)
                    .sort((a, b) => b.latestRating - a.latestRating)
                    .slice(0, 6)
                    .map((place, i) => (
                      <Link key={place.id} to={`/experiencias/local/${place.id}`}>
                        <Card className="p-3 hover:bg-accent/50 transition-colors flex items-center gap-3">
                          <span className={`text-lg font-bold w-6 text-center ${i === 0 ? "text-yellow-500" : "text-muted-foreground"}`}>
                            {i + 1}
                          </span>
                          <div className="flex-1 min-w-0">
                            <p className="font-medium truncate text-sm">{place.name}</p>
                            <div className="flex items-center gap-1">
                              <StarRating value={place.latestRating} readonly size="sm" />
                              <div className="flex gap-1 ml-1">
                                {place.categories?.slice(0, 2).map((c) => (
                                  <Badge key={c.id} variant="outline" className="text-xs px-1 py-0">{c.category}</Badge>
                                ))}
                              </div>
                            </div>
                          </div>
                        </Card>
                      </Link>
                    ))}
                </div>
              </div>
            )}
          </TabsContent>

          {/* Search items tab */}
          <TabsContent value="search" className="space-y-4 mt-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Buscar por item consumido (ex: pizza, hambúrguer...)"
                value={itemSearch}
                onChange={(e) => setItemSearch(e.target.value)}
                className="pl-9"
              />
            </div>
            {itemSearch.length >= 2 && (
              <div className="space-y-2">
                <p className="text-sm text-muted-foreground">{searchResults.length} resultado(s)</p>
                {searchResults.map((item: any) => {
                  const visit = item.experience_visits;
                  const place = visit?.experience_places;
                  return (
                    <Link key={item.id} to={`/experiencias/local/${place?.id}`}>
                      <Card className="p-3 hover:bg-accent/50 transition-colors">
                        <div className="flex items-start justify-between">
                          <div>
                            <p className="font-medium text-sm">{item.name}</p>
                            <p className="text-xs text-muted-foreground">{place?.name} • {visit?.visit_date}</p>
                            {item.notes && <p className="text-xs text-muted-foreground mt-0.5">{item.notes}</p>}
                          </div>
                          {item.rating && <StarRating value={item.rating} readonly size="sm" />}
                        </div>
                      </Card>
                    </Link>
                  );
                })}
              </div>
            )}
            {itemSearch.length > 0 && itemSearch.length < 2 && (
              <p className="text-sm text-muted-foreground text-center">Digite pelo menos 2 caracteres</p>
            )}
          </TabsContent>

          {/* Achievements tab */}
          <TabsContent value="achievements" className="space-y-4 mt-4">
            <div className="flex items-center gap-2 mb-2">
              <Award className="h-5 w-5 text-primary" />
              <h2 className="font-semibold">Conquistas gastronômicas</h2>
              <Badge variant="secondary">{completedAchievements}/{achievements.length}</Badge>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {achievements.map((a, i) => {
                const completed = a.current >= a.target;
                const progress = Math.min((a.current / a.target) * 100, 100);
                return (
                  <Card key={i} className={`p-4 ${completed ? "bg-primary/5 border-primary/20" : ""}`}>
                    <div className="flex items-start gap-3">
                      <span className={`text-2xl ${completed ? "" : "grayscale opacity-40"}`}>{a.icon}</span>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5">
                          <p className="font-medium text-sm">{a.title}</p>
                          {completed && <Badge variant="default" className="text-xs px-1.5 py-0">✓</Badge>}
                        </div>
                        <p className="text-xs text-muted-foreground">{a.desc}</p>
                        <div className="flex items-center gap-2 mt-2">
                          <Progress value={progress} className="flex-1 h-1.5" />
                          <span className="text-xs text-muted-foreground shrink-0">
                            {a.current}/{a.target}
                          </span>
                        </div>
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          </TabsContent>
        </Tabs>

        <NewVisitDialog open={visitOpen} onOpenChange={setVisitOpen} />
      </div>
    </div>
  );
};

function PlaceCard({ place }: { place: any }) {
  const latestVisit = place.visits?.[0];
  const typeLabels: Record<string, string> = {
    restaurante: "🍽️ Restaurante",
    café: "☕ Café",
    bar: "🍺 Bar",
    passeio: "🎯 Passeio",
    outro: "📍 Outro",
  };

  return (
    <Link to={`/experiencias/local/${place.id}`}>
      <Card className="p-3 hover:bg-accent/50 transition-colors">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <p className="font-medium truncate">{place.name}</p>
            <p className="text-xs text-muted-foreground">{typeLabels[place.type] || place.type}</p>
            {latestVisit?.companions && (
              <p className="text-xs text-muted-foreground mt-0.5">👥 {latestVisit.companions}</p>
            )}
            <div className="flex flex-wrap gap-1 mt-1">
              {place.categories?.slice(0, 3).map((c: any) => (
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
              <span className="text-xs text-muted-foreground">Sem nota</span>
            )}
            <p className="text-xs text-muted-foreground mt-0.5">
              {place.visits?.length || 0} visita{(place.visits?.length || 0) !== 1 ? "s" : ""}
            </p>
          </div>
        </div>
      </Card>
    </Link>
  );
}

export default ExperiencesDashboard;
