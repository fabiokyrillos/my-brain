import { useState, useMemo, useEffect, useRef, useCallback } from "react";
import { Link } from "react-router-dom";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MapPin, Search, List, Map as MapIcon, Star, Heart, Filter, X } from "lucide-react";
import { useExperiencePlaces, useUpdatePlace, type ExperiencePlace } from "@/hooks/useExperiences";
import { StarRating } from "@/components/maps/StarRating";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
});

const typeEmojis: Record<string, string> = {
  restaurante: "🍽️",
  café: "☕",
  bar: "🍺",
  passeio: "🎯",
  outro: "📍",
};

const typeColors: Record<string, string> = {
  restaurante: "#ef4444",
  café: "#f59e0b",
  bar: "#8b5cf6",
  passeio: "#10b981",
  outro: "#6b7280",
};

function createColorIcon(color: string) {
  return L.divIcon({
    className: "",
    html: `<div style="background:${color};width:28px;height:28px;border-radius:50%;border:3px solid white;box-shadow:0 2px 6px rgba(0,0,0,0.3);display:flex;align-items:center;justify-content:center;"><svg width="14" height="14" viewBox="0 0 24 24" fill="white"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3" fill="${color}"/></svg></div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 28],
    popupAnchor: [0, -28],
  });
}

function extractCoordsFromUrl(url: string): { lat: number; lng: number } | null {
  if (!url) return null;
  const patterns = [
    /@(-?\d+\.?\d*),(-?\d+\.?\d*)/,
    /place\/(-?\d+\.?\d*),(-?\d+\.?\d*)/,
    /q=(-?\d+\.?\d*),(-?\d+\.?\d*)/,
    /ll=(-?\d+\.?\d*),(-?\d+\.?\d*)/,
  ];

  for (const regex of patterns) {
    const match = url.match(regex);
    if (!match) continue;

    const lat = parseFloat(match[1]);
    const lng = parseFloat(match[2]);
    if (lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) {
      return { lat, lng };
    }
  }

  return null;
}

function normalizeAddressForGeocoding(address: string) {
  return address
    .replace(/\bR\.\s*/gi, "Rua ")
    .replace(/\bAv\.\s*/gi, "Avenida ")
    .replace(/\bAl\.\s*/gi, "Alameda ")
    .replace(/\bTv\.\s*/gi, "Travessa ")
    .replace(/\bRod\.\s*/gi, "Rodovia ")
    .replace(/\s*-\s*(Loja|Sala|Apto|Apartamento|Bloco|Casa|Fundos|Sobreloja|Galp[aã]o|Andar)\s*[^-,]*/gi, "")
    .replace(/\s*-\s*([A-Z]{2})\b/g, ", $1")
    .replace(/\s*-\s*/g, ", ")
    .replace(/\s*,\s*/g, ", ")
    .replace(/,\s*,+/g, ", ")
    .replace(/\s{2,}/g, " ")
    .replace(/^,\s*|\s*,$/g, "")
    .trim();
}

function buildGeocodingQueries(address: string) {
  const normalized = normalizeAddressForGeocoding(address);
  const parts = normalized.split(",").map((part) => part.trim()).filter(Boolean);
  const postalCode = parts.find((part) => /\d{5}-?\d{3}/.test(part));
  const state = parts.find((part) => /^[A-Z]{2}$/.test(part));
  const stateIndex = state ? parts.indexOf(state) : -1;
  const city = stateIndex > 0 ? parts[stateIndex - 1] : undefined;
  const street = parts[0] || "";
  const houseNumber = parts[1] && /\d/.test(parts[1]) ? parts[1] : undefined;
  const streetAndNumber = [street, houseNumber].filter(Boolean).join(", ");
  const withoutPostalCode = postalCode ? parts.filter((part) => part !== postalCode).join(", ") : normalized;

  return Array.from(
    new Set(
      [
        `${normalized}, Brasil`,
        `${withoutPostalCode}, Brasil`,
        city && state ? `${streetAndNumber}, ${city}, ${state}, Brasil` : "",
        city ? `${streetAndNumber}, ${city}, Brasil` : "",
        city && state ? `${street} ${houseNumber || ""} ${city} ${state}`.trim() : "",
      ]
        .map((query) => query.replace(/,\s*,+/g, ", ").replace(/\s{2,}/g, " ").trim())
        .filter(Boolean)
    )
  );
}

function buildStructuredGeocodingUrl(address: string) {
  const normalized = normalizeAddressForGeocoding(address);
  const parts = normalized.split(",").map((part) => part.trim()).filter(Boolean);
  const postalCode = parts.find((part) => /\d{5}-?\d{3}/.test(part));
  const state = parts.find((part) => /^[A-Z]{2}$/.test(part));
  const stateIndex = state ? parts.indexOf(state) : -1;
  const city = stateIndex > 0 ? parts[stateIndex - 1] : undefined;
  const street = parts[0];
  const houseNumber = parts[1] && /\d/.test(parts[1]) ? parts[1] : undefined;

  if (!street) return null;

  const params = new URLSearchParams({
    format: "json",
    limit: "1",
    countrycodes: "br",
    "accept-language": "pt-BR",
    country: "Brasil",
  });

  params.set("street", [houseNumber, street].filter(Boolean).join(" "));
  if (city) params.set("city", city);
  if (state) params.set("state", state);
  if (postalCode) params.set("postalcode", postalCode);

  return `https://nominatim.openstreetmap.org/search?${params.toString()}`;
}

async function geocodeAddress(address: string): Promise<{ lat: number; lng: number } | null> {
  const urls = [
    buildStructuredGeocodingUrl(address),
    ...buildGeocodingQueries(address).map(
      (query) => `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=br&accept-language=pt-BR&q=${encodeURIComponent(query)}`
    ),
  ].filter((url): url is string => Boolean(url));

  try {
    for (const url of urls) {
      const res = await fetch(url, { headers: { "User-Agent": "LovableExperienceMap/1.0" } });
      const data = await res.json();
      if (data?.[0]) {
        return { lat: parseFloat(data[0].lat), lng: parseFloat(data[0].lon) };
      }
    }
  } catch (e) {
    console.warn("Geocoding failed for:", address, e);
  }

  return null;
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

interface PlaceWithCoords extends ExperiencePlace {
  coords: { lat: number; lng: number };
}

const ExperienceMap = () => {
  const { data: places = [], isLoading } = useExperiencePlaces();
  const updatePlace = useUpdatePlace();
  const [search, setSearch] = useState("");
  const [view, setView] = useState<"map" | "list">("map");
  const [selectedTypes, setSelectedTypes] = useState<Set<string>>(new Set());
  const [selectedCategories, setSelectedCategories] = useState<Set<string>>(new Set());
  const [selectedRatings, setSelectedRatings] = useState<Set<number>>(new Set());
  const [selectedStatus, setSelectedStatus] = useState<string>("all");
  const [showFilters, setShowFilters] = useState(true);
  const [geocodedCoords, setGeocodedCoords] = useState<Record<string, { lat: number; lng: number }>>({});
  const attemptedGeocodingIds = useRef<Set<string>>(new Set());
  const mapElementRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const markerLayerRef = useRef<L.LayerGroup | null>(null);

  const destroyMap = useCallback(() => {
    markerLayerRef.current?.clearLayers();
    markerLayerRef.current = null;

    const map = mapInstanceRef.current;
    const container = map?.getContainer?.() ?? mapElementRef.current;

    if (map) {
      try {
        map.off();
        map.remove();
      } catch (error) {
        if (!(error instanceof Error) || !error.message.includes("Map container is being reused by another instance")) {
          throw error;
        }
      }
    }

    mapInstanceRef.current = null;

    if (container && "_leaflet_id" in container) {
      delete (container as HTMLDivElement & { _leaflet_id?: number })._leaflet_id;
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    const run = async () => {
      const toGeocode = places.filter(
        (p) =>
          !p.latitude &&
          !p.longitude &&
          p.address &&
          !geocodedCoords[p.id] &&
          !attemptedGeocodingIds.current.has(p.id) &&
          !(p.maps_url && extractCoordsFromUrl(p.maps_url))
      );

      for (const place of toGeocode) {
        if (cancelled) return;
        attemptedGeocodingIds.current.add(place.id);
        const coords = await geocodeAddress(place.address!);
        if (cancelled) return;

        if (coords) {
          setGeocodedCoords((prev) => ({ ...prev, [place.id]: coords }));
          updatePlace.mutate({ id: place.id, latitude: coords.lat, longitude: coords.lng });
        }

        await new Promise((resolve) => setTimeout(resolve, 1100));
      }
    };

    void run();

    return () => {
      cancelled = true;
    };
  }, [places, geocodedCoords, updatePlace]);

  const placesWithCoords = useMemo<PlaceWithCoords[]>(() => {
    return places
      .map((place) => {
        if (place.latitude && place.longitude) {
          return { ...place, coords: { lat: Number(place.latitude), lng: Number(place.longitude) } };
        }
        if (place.maps_url) {
          const coords = extractCoordsFromUrl(place.maps_url);
          if (coords) return { ...place, coords };
        }
        if (geocodedCoords[place.id]) {
          return { ...place, coords: geocodedCoords[place.id] };
        }
        return null;
      })
      .filter((place): place is PlaceWithCoords => place !== null);
  }, [places, geocodedCoords]);

  useEffect(() => destroyMap, [destroyMap]);

  const allCategories = useMemo(() => {
    const cats = new Set<string>();
    placesWithCoords.forEach((p) => p.categories?.forEach((c) => cats.add(c.category)));
    return Array.from(cats).sort();
  }, [placesWithCoords]);

  const activeFilterCount = selectedTypes.size + selectedCategories.size + selectedRatings.size + (selectedStatus !== "all" ? 1 : 0);

  const toggleSet = <T,>(setter: React.Dispatch<React.SetStateAction<Set<T>>>, value: T) => {
    setter((prev) => {
      const next = new Set(prev);
      if (next.has(value)) next.delete(value);
      else next.add(value);
      return next;
    });
  };

  const clearFilters = () => {
    setSelectedTypes(new Set());
    setSelectedCategories(new Set());
    setSelectedRatings(new Set());
    setSelectedStatus("all");
  };

  const filtered = useMemo(() => {
    return placesWithCoords.filter((place) => {
      if (search) {
        const query = search.toLowerCase();
        if (
          !place.name.toLowerCase().includes(query) &&
          !place.address?.toLowerCase().includes(query) &&
          !place.categories?.some((c) => c.category.toLowerCase().includes(query))
        ) return false;
      }
      if (selectedTypes.size > 0 && !selectedTypes.has(place.type)) return false;
      if (selectedCategories.size > 0 && !place.categories?.some((c) => selectedCategories.has(c.category))) return false;
      if (selectedStatus === "wishlist" && place.status !== "wishlist") return false;
      if (selectedStatus === "visited" && place.status === "wishlist") return false;
      if (selectedRatings.size > 0) {
        const rating = place.visits?.[0]?.rating;
        if (!rating || !selectedRatings.has(Math.round(rating))) return false;
      }
      return true;
    });
  }, [placesWithCoords, search, selectedTypes, selectedCategories, selectedRatings, selectedStatus]);

  const positions = useMemo(
    () => filtered.map((place) => [place.coords.lat, place.coords.lng] as [number, number]),
    [filtered]
  );
  const defaultCenter: [number, number] = positions.length > 0
    ? [
        positions.reduce((sum, [lat]) => sum + lat, 0) / positions.length,
        positions.reduce((sum, [, lng]) => sum + lng, 0) / positions.length,
      ]
    : [-14.235, -51.925];

  useEffect(() => {
    if (view !== "map" || filtered.length === 0 || !mapElementRef.current) {
      destroyMap();
      return;
    }

    const container = mapElementRef.current;
    const currentMap = mapInstanceRef.current;

    if (currentMap && currentMap.getContainer() !== container) {
      destroyMap();
    }

    if (!mapInstanceRef.current) {
      if ("_leaflet_id" in container) {
        delete (container as HTMLDivElement & { _leaflet_id?: number })._leaflet_id;
      }

      const map = L.map(container, { scrollWheelZoom: true });
      mapInstanceRef.current = map;

      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      }).addTo(map);

      markerLayerRef.current = L.layerGroup().addTo(map);
    }

    const timeoutId = window.setTimeout(() => {
      mapInstanceRef.current?.invalidateSize();
    }, 0);

    return () => window.clearTimeout(timeoutId);
  }, [view, filtered.length, destroyMap]);

  useEffect(() => {
    if (view !== "map" || filtered.length === 0 || !mapInstanceRef.current || !markerLayerRef.current) return;

    const map = mapInstanceRef.current;
    const markers = markerLayerRef.current;
    markers.clearLayers();

    filtered.forEach((place) => {
      const popupCategories = (place.categories || [])
        .slice(0, 3)
        .map((category) => `<span style="font-size:10px;background:#f3f4f6;padding:2px 6px;border-radius:999px;display:inline-block;margin:0 4px 4px 0;">${escapeHtml(category.category)}</span>`)
        .join("");

      const popupHtml = `
        <div style="min-width:180px;display:grid;gap:6px;">
          <p style="margin:0;font-size:14px;font-weight:600;">${typeEmojis[place.type] || "📍"} ${escapeHtml(place.name)}</p>
          ${place.address ? `<p style="margin:0;font-size:12px;color:#6b7280;">${escapeHtml(place.address)}</p>` : ""}
          ${popupCategories ? `<div>${popupCategories}</div>` : ""}
          ${place.visits?.[0]?.rating ? `<p style="margin:0;font-size:12px;font-weight:600;">⭐ ${place.visits[0].rating}</p>` : ""}
          <a href="${import.meta.env.BASE_URL}experiencias/local/${place.id}" style="font-size:12px;color:#2563eb;text-decoration:none;">Ver detalhes</a>
        </div>
      `;

      L.marker([place.coords.lat, place.coords.lng], {
        icon: createColorIcon(typeColors[place.type] || typeColors.outro),
      })
        .bindPopup(popupHtml)
        .addTo(markers);
    });

    if (positions.length > 0) {
      map.fitBounds(L.latLngBounds(positions), { padding: [50, 50], maxZoom: 15 });
    } else {
      map.setView(defaultCenter, 12);
    }
  }, [view, filtered, positions, defaultCenter]);

  const placesWithoutCoords = places.filter((place) => !placesWithCoords.some((mappedPlace) => mappedPlace.id === place.id));

  return (
    <div className="flex-1 p-4 md:p-6 pb-28 md:pb-6 overflow-x-hidden overflow-y-auto">
      <div className="max-w-5xl mx-auto space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2">
              <MapPin className="h-6 w-6 text-primary" /> Mapa de Experiências
            </h1>
            <p className="text-sm text-muted-foreground">
              {filtered.length} no mapa • {placesWithoutCoords.length} sem localização
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={() => setView(view === "map" ? "list" : "map")}>
            {view === "map" ? <List className="h-4 w-4 mr-1" /> : <MapIcon className="h-4 w-4 mr-1" />}
            {view === "map" ? "Lista" : "Mapa"}
          </Button>
        </div>

        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Buscar por nome, endereço ou categoria..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>

        {/* Filter chips */}
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <Button
              variant={showFilters ? "default" : "outline"}
              size="sm"
              onClick={() => setShowFilters(!showFilters)}
              className="shrink-0"
            >
              <Filter className="h-3.5 w-3.5 mr-1" />
              Filtros
              {activeFilterCount > 0 && (
                <Badge variant="secondary" className="ml-1 px-1.5 py-0 text-xs">
                  {activeFilterCount}
                </Badge>
              )}
            </Button>
            {activeFilterCount > 0 && (
              <Button variant="ghost" size="sm" onClick={clearFilters} className="text-xs text-muted-foreground">
                <X className="h-3 w-3 mr-1" /> Limpar filtros
              </Button>
            )}
          </div>

          {showFilters && (
            <div className="space-y-2 p-3 rounded-lg border bg-card">
              {/* Status */}
              <div>
                <p className="text-xs font-medium text-muted-foreground mb-1.5">Status</p>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { value: "all", label: "Todos" },
                    { value: "visited", label: "✅ Visitados" },
                    { value: "wishlist", label: "💛 Quero ir" },
                  ].map((s) => (
                    <button
                      key={s.value}
                      onClick={() => setSelectedStatus(s.value)}
                      className={`px-2.5 py-1 rounded-full text-xs font-medium border transition-colors ${
                        selectedStatus === s.value
                          ? "bg-primary text-primary-foreground border-primary"
                          : "bg-background text-foreground border-border hover:bg-accent"
                      }`}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Type */}
              <div>
                <p className="text-xs font-medium text-muted-foreground mb-1.5">Tipo</p>
                <div className="flex flex-wrap gap-1.5">
                  {Object.entries(typeEmojis).map(([type, emoji]) => (
                    <button
                      key={type}
                      onClick={() => toggleSet(setSelectedTypes, type)}
                      className={`px-2.5 py-1 rounded-full text-xs font-medium border transition-colors ${
                        selectedTypes.has(type)
                          ? "bg-primary text-primary-foreground border-primary"
                          : "bg-background text-foreground border-border hover:bg-accent"
                      }`}
                    >
                      {emoji} {type}
                    </button>
                  ))}
                </div>
              </div>

              {/* Categories */}
              {allCategories.length > 0 && (
                <div>
                  <p className="text-xs font-medium text-muted-foreground mb-1.5">Categorias</p>
                  <div className="flex flex-wrap gap-1.5">
                    {allCategories.map((cat) => (
                      <button
                        key={cat}
                        onClick={() => toggleSet(setSelectedCategories, cat)}
                        className={`px-2.5 py-1 rounded-full text-xs font-medium border transition-colors ${
                          selectedCategories.has(cat)
                            ? "bg-primary text-primary-foreground border-primary"
                            : "bg-background text-foreground border-border hover:bg-accent"
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Rating */}
              <div>
                <p className="text-xs font-medium text-muted-foreground mb-1.5">Avaliação</p>
                <div className="flex flex-wrap gap-1.5">
                  {[5, 4, 3, 2, 1].map((r) => (
                    <button
                      key={r}
                      onClick={() => toggleSet(setSelectedRatings, r)}
                      className={`px-2.5 py-1 rounded-full text-xs font-medium border transition-colors flex items-center gap-0.5 ${
                        selectedRatings.has(r)
                          ? "bg-primary text-primary-foreground border-primary"
                          : "bg-background text-foreground border-border hover:bg-accent"
                      }`}
                    >
                      <Star className="h-3 w-3" fill={selectedRatings.has(r) ? "currentColor" : "none"} /> {r}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {isLoading ? (
          <p className="text-muted-foreground text-center py-8">Carregando...</p>
        ) : view === "map" ? (
          <div className="space-y-4">
            {filtered.length === 0 ? (
              <Card className="p-8 text-center text-muted-foreground">
                <MapPin className="h-10 w-10 mx-auto mb-2 opacity-30" />
                <p className="font-medium">Nenhum local com coordenadas</p>
                <p className="text-xs mt-1">Adicione endereço ou link do Google Maps aos seus locais para vê-los no mapa.</p>
              </Card>
            ) : (
              <Card className="overflow-hidden rounded-lg border">
                <div ref={mapElementRef} style={{ height: "500px", width: "100%" }} />
              </Card>
            )}

            <div className="flex flex-wrap gap-3 text-xs">
              {Object.entries(typeEmojis).map(([type, emoji]) => (
                <div key={type} className="flex items-center gap-1.5">
                  <div className="w-3 h-3 rounded-full border border-background" style={{ backgroundColor: typeColors[type] || typeColors.outro }} />
                  <span className="capitalize">{emoji} {type}</span>
                </div>
              ))}
            </div>

            {placesWithoutCoords.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-sm font-medium text-muted-foreground">⚠️ Locais sem localização ({placesWithoutCoords.length})</h3>
                <p className="text-xs text-muted-foreground">Adicione endereço ou link do Google Maps para esses locais aparecerem no mapa.</p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {placesWithoutCoords.map((place) => (
                    <Link key={place.id} to={`/experiencias/local/${place.id}`}>
                      <Card className="p-3 hover:bg-accent/50 transition-colors text-sm">
                        <div className="flex items-center gap-2">
                          <span>{typeEmojis[place.type] || "📍"}</span>
                          <span className="font-medium truncate">{place.name}</span>
                        </div>
                      </Card>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="grid gap-2 sm:grid-cols-2">
            {filtered.map((place) => {
              const latestRating = place.visits?.[0]?.rating;
              return (
                <Link key={place.id} to={`/experiencias/local/${place.id}`}>
                  <Card className="p-3 hover:bg-accent/50 transition-colors">
                    <div className="flex items-start gap-2">
                      <div
                        className="w-8 h-8 rounded-full flex items-center justify-center shrink-0 text-sm border-2 border-background"
                        style={{ backgroundColor: `${typeColors[place.type] || typeColors.outro}20` }}
                      >
                        {typeEmojis[place.type] || "📍"}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-sm truncate">{place.name}</p>
                        {place.address && <p className="text-xs text-muted-foreground truncate">{place.address}</p>}
                        <div className="flex flex-wrap gap-0.5 mt-1">
                          {place.categories?.slice(0, 2).map((category) => (
                            <Badge key={category.id} variant="outline" className="text-xs px-1 py-0">
                              {category.category}
                            </Badge>
                          ))}
                        </div>
                      </div>
                      {latestRating && (
                        <div className="shrink-0">
                          <StarRating value={latestRating} readonly size="sm" />
                        </div>
                      )}
                    </div>
                  </Card>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default ExperienceMap;
