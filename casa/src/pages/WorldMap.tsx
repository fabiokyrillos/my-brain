import { useState, useMemo, Suspense } from "react";
import { Card } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Globe, MapPin, Search, Check, Filter, Calendar, StickyNote, Camera } from "lucide-react";
import { PieChart, Pie, Cell, ResponsiveContainer } from "recharts";
import { motion, AnimatePresence } from "framer-motion";
import {
  countries,
  brazilStates,
  continents,
  brazilRegions,
} from "@/data/countries";
import {
  useVisitedCountries,
  useToggleCountry,
  useVisitedStates,
  useToggleState,
  useVisitedCountriesDetailed,
  useVisitedStatesDetailed,
  useUpdateCountryDetails,
  useUpdateStateDetails,
} from "@/hooks/useVisitedPlaces";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import WorldMapSVG from "@/components/maps/WorldMapSVG";
import BrazilMapSVG from "@/components/maps/BrazilMapSVG";
import { TravelGallery } from "@/components/maps/TravelGallery";
import { PlaceDetailsDialog } from "@/components/maps/PlaceDetailsDialog";
import { StarRating } from "@/components/maps/StarRating";
import { format } from "date-fns";

const CONTINENT_COLORS: Record<string, string> = {
  "África": "#f97316",
  "América do Norte": "#3b82f6",
  "América do Sul": "#22c55e",
  "América Central e Caribe": "#06b6d4",
  "Ásia": "#eab308",
  "Europa": "#a855f7",
  "Oceania": "#14b8a6",
};

const REGION_COLORS: Record<string, string> = {
  "Norte": "#22c55e",
  "Nordeste": "#f97316",
  "Centro-Oeste": "#eab308",
  "Sudeste": "#3b82f6",
  "Sul": "#a855f7",
};

const WorldMap = () => {
  const [tab, setTab] = useState("world");
  const [search, setSearch] = useState("");
  const [continentFilter, setContinentFilter] = useState("all");
  const [regionFilter, setRegionFilter] = useState("all");
  const [detailDialog, setDetailDialog] = useState<{ type: 'country' | 'state'; code: string } | null>(null);

  const { data: visitedCountries = [] } = useVisitedCountries();
  const { data: visitedStatesData = [] } = useVisitedStates();
  const { data: countriesDetailed = [] } = useVisitedCountriesDetailed();
  const { data: statesDetailed = [] } = useVisitedStatesDetailed();
  const toggleCountry = useToggleCountry();
  const toggleState = useToggleState();
  const updateCountry = useUpdateCountryDetails();
  const updateState = useUpdateStateDetails();

  const visitedSet = useMemo(() => new Set(visitedCountries), [visitedCountries]);
  const visitedStatesSet = useMemo(() => new Set(visitedStatesData), [visitedStatesData]);

  const continentStats = useMemo(() => {
    const stats: Record<string, { visited: number; total: number }> = {};
    continents.forEach((c) => (stats[c] = { visited: 0, total: 0 }));
    countries.forEach((c) => {
      stats[c.continent].total++;
      if (visitedSet.has(c.code)) stats[c.continent].visited++;
    });
    return stats;
  }, [visitedSet]);

  const regionStats = useMemo(() => {
    const stats: Record<string, { visited: number; total: number }> = {};
    brazilRegions.forEach((r) => (stats[r] = { visited: 0, total: 0 }));
    brazilStates.forEach((s) => {
      stats[s.region].total++;
      if (visitedStatesSet.has(s.code)) stats[s.region].visited++;
    });
    return stats;
  }, [visitedStatesSet]);

  const totalCountriesVisited = visitedSet.size;
  const totalStatesVisited = visitedStatesSet.size;
  const countryPct = ((totalCountriesVisited / countries.length) * 100);
  const statePct = ((totalStatesVisited / brazilStates.length) * 100);

  const worldDonutData = useMemo(() => [
    { name: "Visitados", value: totalCountriesVisited, fill: "hsl(var(--primary))" },
    { name: "Não visitados", value: countries.length - totalCountriesVisited, fill: "hsl(var(--muted))" },
  ], [totalCountriesVisited]);

  const brazilDonutData = useMemo(() => [
    { name: "Visitados", value: totalStatesVisited, fill: "hsl(var(--primary))" },
    { name: "Não visitados", value: brazilStates.length - totalStatesVisited, fill: "hsl(var(--muted))" },
  ], [totalStatesVisited]);

  const filteredCountries = useMemo(() => {
    let list = countries;
    if (continentFilter !== "all") list = list.filter((c) => c.continent === continentFilter);
    if (search) {
      const s = search.toLowerCase();
      list = list.filter((c) => c.name.toLowerCase().includes(s));
    }
    return list;
  }, [search, continentFilter]);

  const filteredStates = useMemo(() => {
    let list = brazilStates;
    if (regionFilter !== "all") list = list.filter((s) => s.region === regionFilter);
    if (search) {
      const s = search.toLowerCase();
      list = list.filter((st) => st.name.toLowerCase().includes(s));
    }
    return list;
  }, [search, regionFilter]);

  // Detail dialog helpers
  const dialogInfo = useMemo(() => {
    if (!detailDialog) return null;
    if (detailDialog.type === 'country') {
      const country = countries.find(c => c.code === detailDialog.code);
      const detail = countriesDetailed.find(d => d.code === detailDialog.code);
      return { name: country?.name || detailDialog.code, emoji: country?.emoji, detail };
    } else {
      const state = brazilStates.find(s => s.code === detailDialog.code);
      const detail = statesDetailed.find(d => d.code === detailDialog.code);
      return { name: state?.name || detailDialog.code, emoji: undefined, detail };
    }
  }, [detailDialog, countriesDetailed, statesDetailed]);

  const handleDetailSave = (data: { visited_date: string | null; notes: string | null; rating: number | null }) => {
    if (!detailDialog) return;
    if (detailDialog.type === 'country') {
      updateCountry.mutate({ countryCode: detailDialog.code, ...data });
    } else {
      updateState.mutate({ stateCode: detailDialog.code, ...data });
    }
  };

  const getCountryDetail = (code: string) => countriesDetailed.find(d => d.code === code);
  const getStateDetail = (code: string) => statesDetailed.find(d => d.code === code);

  return (
    <div className="flex-1 p-4 pb-24 md:pb-4 space-y-4 max-w-5xl mx-auto w-full">
      {/* Header */}
      <div>
        <div className="flex items-center gap-2">
          <Globe className="h-6 w-6 text-primary" />
          <h1 className="text-xl font-bold">Mapa de Viagens</h1>
        </div>
        <p className="text-xs text-muted-foreground mt-1">
          Clique no mapa ou na lista para marcar. Clique no ícone 📝 para adicionar data e notas.
        </p>
      </div>

      {/* Top Stats */}
      <div className="grid grid-cols-2 gap-3">
        <Card className="p-4 border-primary/30">
          <p className="text-2xl font-bold text-primary text-center">{totalCountriesVisited}</p>
          <p className="text-xs text-muted-foreground text-center">de {countries.length} países</p>
          <p className="text-sm font-semibold text-primary text-center">{countryPct.toFixed(1)}%</p>
          <Progress value={countryPct} className="h-1.5 mt-2" />
        </Card>
        <Card className="p-4 border-primary/30">
          <p className="text-2xl font-bold text-primary text-center">{totalStatesVisited}</p>
          <p className="text-xs text-muted-foreground text-center">de {brazilStates.length} estados</p>
          <p className="text-sm font-semibold text-primary text-center">{statePct.toFixed(1)}%</p>
          <Progress value={statePct} className="h-1.5 mt-2" />
        </Card>
      </div>



      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="w-full">
          <TabsTrigger value="world" className="flex-1 gap-1">
            <Globe className="h-4 w-4" /> Mundo
          </TabsTrigger>
          <TabsTrigger value="brazil" className="flex-1 gap-1">
            🇧🇷 Brasil
          </TabsTrigger>
          <TabsTrigger value="gallery" className="flex-1 gap-1">
            <Camera className="h-4 w-4" /> Galeria
          </TabsTrigger>
        </TabsList>

        {/* WORLD TAB */}
        <TabsContent value="world" className="space-y-4 mt-4">
          <Card className="p-4">
            <h3 className="text-sm font-semibold mb-2 flex items-center gap-2">
              <Globe className="h-4 w-4" /> Mapa Mundi
              <span className="text-xs text-muted-foreground font-normal ml-auto">Scroll/pinch para zoom • Arraste para navegar</span>
            </h3>
            <Suspense fallback={<div className="h-64 flex items-center justify-center text-muted-foreground text-sm">Carregando mapa...</div>}>
              <WorldMapSVG visitedCountries={visitedCountries} onCountryClick={(code) => toggleCountry.mutate(code)} highlightContinent={continentFilter !== 'all' ? continentFilter : undefined} />
            </Suspense>
          </Card>

          {/* Continent Breakdown */}
          <Card className="p-4">
            <h3 className="text-sm font-semibold mb-3">Países por Continente</h3>
            <div className="grid grid-cols-1 md:grid-cols-[1fr_200px] gap-4">
              <div className="space-y-2">
                {continents.map((continent) => {
                  const stat = continentStats[continent];
                  const pct = stat.total > 0 ? Math.round((stat.visited / stat.total) * 100) : 0;
                  return (
                    <button
                      key={continent}
                      onClick={() => setContinentFilter(continent === continentFilter ? "all" : continent)}
                      className={`flex items-center gap-2 w-full p-2 rounded-lg hover:bg-accent transition-colors ${
                        continentFilter === continent ? "border border-primary/50 bg-accent/50" : ""
                      }`}
                    >
                      <div
                        className="h-3 w-3 rounded-full flex-shrink-0"
                        style={{ backgroundColor: CONTINENT_COLORS[continent] }}
                      />
                      <span className="text-sm flex-1 text-left">{continent}</span>
                      <span className="text-xs text-muted-foreground">
                        {stat.visited}/{stat.total}
                      </span>
                      {pct > 0 ? (
                        <Badge className="text-xs px-1.5 py-0 h-5 bg-primary/20 text-primary hover:bg-primary/20">
                          {pct}%
                        </Badge>
                      ) : (
                        <span className="text-xs text-muted-foreground font-semibold">0%</span>
                      )}
                    </button>
                  );
                })}
              </div>
              <div className="flex flex-col items-center justify-center">
                <p className="text-xs text-muted-foreground mb-1">Todos os países</p>
                <div className="h-40 w-40">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={worldDonutData} dataKey="value" innerRadius={45} outerRadius={65} paddingAngle={2}>
                        {worldDonutData.map((entry, i) => (
                          <Cell key={i} fill={entry.fill} />
                        ))}
                      </Pie>
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="flex items-center gap-3 -mt-2">
                  <span className="text-xs text-muted-foreground">{countries.length - totalCountriesVisited}</span>
                  <span className="text-sm font-bold text-primary">{totalCountriesVisited}</span>
                </div>
              </div>
            </div>
          </Card>

          {/* Country List */}
          <Card className="p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold">Todos os Países</h3>
              <Badge variant="outline" className="text-xs">
                {filteredCountries.filter((c) => visitedSet.has(c.code)).length}/{filteredCountries.length}
              </Badge>
            </div>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Pesquisar país..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-8 h-9"
                />
              </div>
              <Select value={continentFilter} onValueChange={setContinentFilter}>
                <SelectTrigger className="w-[160px] h-9">
                  <Filter className="h-3 w-3 mr-1" />
                  <SelectValue placeholder="Todos os..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos os Continentes</SelectItem>
                  {continents.map((c) => (
                    <SelectItem key={c} value={c}>{c}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-[500px] overflow-y-auto">
              {filteredCountries.map((country) => {
                const isVisited = visitedSet.has(country.code);
                const detail = getCountryDetail(country.code);
                return (
                  <motion.div
                    key={country.code}
                    whileTap={{ scale: 0.97 }}
                    className={`flex items-center gap-2 p-2.5 rounded-lg transition-colors text-left ${
                      isVisited
                        ? "border border-primary/50 bg-primary/10"
                        : "border border-border hover:border-muted-foreground/30 bg-card"
                    }`}
                  >
                    <button
                      onClick={() => toggleCountry.mutate(country.code)}
                      className="flex items-center gap-2 flex-1 min-w-0"
                    >
                      <span className="text-base flex-shrink-0">{country.emoji}</span>
                      <span className="flex-1 text-sm truncate">{country.name}</span>
                      {detail?.rating ? (
                        <StarRating value={detail.rating} readonly size="sm" />
                      ) : null}
                      {detail?.visited_date && (
                        <span className="text-xs text-muted-foreground flex-shrink-0">
                          {format(new Date(detail.visited_date + 'T12:00:00'), 'MM/yyyy')}
                        </span>
                      )}
                      {isVisited && <Check className="h-4 w-4 text-primary flex-shrink-0" />}
                    </button>
                    {isVisited && (
                      <button
                        onClick={() => setDetailDialog({ type: 'country', code: country.code })}
                        className="text-muted-foreground hover:text-primary transition-colors flex-shrink-0"
                        title="Adicionar data e notas"
                      >
                        <StickyNote className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </motion.div>
                );
              })}
            </div>
          </Card>
        </TabsContent>

        {/* BRAZIL TAB */}
        <TabsContent value="brazil" className="space-y-4 mt-4">
          <Card className="p-4">
            <h3 className="text-sm font-semibold mb-2 flex items-center gap-2">
              <MapPin className="h-4 w-4" /> Mapa do Brasil
            </h3>
            <BrazilMapSVG visitedStates={visitedStatesData} onStateClick={(code) => toggleState.mutate(code)} highlightRegion={regionFilter !== 'all' ? regionFilter : undefined} />
          </Card>

          {/* Region Breakdown */}
          <Card className="p-4">
            <h3 className="text-sm font-semibold mb-3">Estados por Região</h3>
            <div className="grid grid-cols-1 md:grid-cols-[1fr_200px] gap-4">
              <div className="space-y-2">
                {brazilRegions.map((region) => {
                  const stat = regionStats[region];
                  const pct = stat.total > 0 ? Math.round((stat.visited / stat.total) * 100) : 0;
                  return (
                    <button
                      key={region}
                      onClick={() => setRegionFilter(region === regionFilter ? "all" : region)}
                      className={`flex items-center gap-2 w-full p-2 rounded-lg hover:bg-accent transition-colors ${
                        regionFilter === region ? "border border-primary/50 bg-accent/50" : ""
                      }`}
                    >
                      <div
                        className="h-3 w-3 rounded-full flex-shrink-0"
                        style={{ backgroundColor: REGION_COLORS[region] }}
                      />
                      <span className="text-sm flex-1 text-left">{region}</span>
                      <span className="text-xs text-muted-foreground">
                        {stat.visited}/{stat.total}
                      </span>
                      {pct > 0 ? (
                        <Badge className="text-xs px-1.5 py-0 h-5 bg-primary/20 text-primary hover:bg-primary/20">
                          {pct}%
                        </Badge>
                      ) : (
                        <span className="text-xs text-muted-foreground font-semibold">0%</span>
                      )}
                    </button>
                  );
                })}
              </div>
              <div className="flex flex-col items-center justify-center">
                <p className="text-xs text-muted-foreground mb-1">Todos os estados</p>
                <div className="h-40 w-40">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={brazilDonutData} dataKey="value" innerRadius={45} outerRadius={65} paddingAngle={2}>
                        {brazilDonutData.map((entry, i) => (
                          <Cell key={i} fill={entry.fill} />
                        ))}
                      </Pie>
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="flex items-center gap-3 -mt-2">
                  <span className="text-xs text-muted-foreground">{brazilStates.length - totalStatesVisited}</span>
                  <span className="text-sm font-bold text-primary">{totalStatesVisited}</span>
                </div>
              </div>
            </div>
          </Card>

          {/* State List */}
          <Card className="p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold">Todos os Estados</h3>
              <Badge variant="outline" className="text-xs">
                {filteredStates.filter((s) => visitedStatesSet.has(s.code)).length}/{filteredStates.length}
              </Badge>
            </div>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Pesquisar estado..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-8 h-9"
                />
              </div>
              <Select value={regionFilter} onValueChange={setRegionFilter}>
                <SelectTrigger className="w-[160px] h-9">
                  <Filter className="h-3 w-3 mr-1" />
                  <SelectValue placeholder="Todas as Regiões" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todas as Regiões</SelectItem>
                  {brazilRegions.map((r) => (
                    <SelectItem key={r} value={r}>{r}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-[500px] overflow-y-auto">
              {filteredStates.map((state) => {
                const isVisited = visitedStatesSet.has(state.code);
                const detail = getStateDetail(state.code);
                return (
                  <motion.div
                    key={state.code}
                    whileTap={{ scale: 0.97 }}
                    className={`flex items-center gap-2 p-2.5 rounded-lg transition-colors text-left ${
                      isVisited
                        ? "border border-primary/50 bg-primary/10"
                        : "border border-border hover:border-muted-foreground/30 bg-card"
                    }`}
                  >
                    <button
                      onClick={() => toggleState.mutate(state.code)}
                      className="flex items-center gap-2 flex-1 min-w-0"
                    >
                      <div
                        className="h-2.5 w-2.5 rounded-full flex-shrink-0"
                        style={{ backgroundColor: REGION_COLORS[state.region] }}
                      />
                      <span className="text-xs font-mono text-muted-foreground w-6">{state.code}</span>
                      <span className="flex-1 text-sm truncate">{state.name}</span>
                      {detail?.rating ? (
                        <StarRating value={detail.rating} readonly size="sm" />
                      ) : null}
                      {detail?.visited_date && (
                        <span className="text-xs text-muted-foreground flex-shrink-0">
                          {format(new Date(detail.visited_date + 'T12:00:00'), 'MM/yyyy')}
                        </span>
                      )}
                      {isVisited && <Check className="h-4 w-4 text-primary flex-shrink-0" />}
                    </button>
                    {isVisited && (
                      <button
                        onClick={() => setDetailDialog({ type: 'state', code: state.code })}
                        className="text-muted-foreground hover:text-primary transition-colors flex-shrink-0"
                        title="Adicionar data e notas"
                      >
                        <StickyNote className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </motion.div>
                );
              })}
            </div>
          </Card>
        </TabsContent>

        {/* GALLERY TAB */}
        <TabsContent value="gallery" className="space-y-4 mt-4">
          <TravelGallery countriesDetailed={countriesDetailed} statesDetailed={statesDetailed} />
        </TabsContent>
      </Tabs>

      {/* Details Dialog */}
      <PlaceDetailsDialog
        open={!!detailDialog}
        onOpenChange={(open) => !open && setDetailDialog(null)}
        placeName={dialogInfo?.name || ''}
        placeEmoji={dialogInfo?.emoji}
        detail={dialogInfo?.detail}
        onSave={handleDetailSave}
      />
    </div>
  );
};

export default WorldMap;
