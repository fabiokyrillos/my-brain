import { useMemo } from "react";
import { Link } from "react-router-dom";
import { Card } from "@/components/ui/card";
import { UtensilsCrossed, ChevronRight, Heart } from "lucide-react";
import { useExperiencePlaces } from "@/hooks/useExperiences";
import { StarRating } from "@/components/maps/StarRating";

const ExperienceWidget = () => {
  const { data: places = [] } = useExperiencePlaces();

  const latestPlace = useMemo(() => {
    if (!places.length) return null;
    let best: any = null;
    let bestDate = "";
    for (const p of places) {
      if (p.status === "wishlist") continue;
      const v = p.visits?.[0];
      if (v && v.visit_date > bestDate) {
        bestDate = v.visit_date;
        best = { ...p, latestVisit: v };
      }
    }
    return best;
  }, [places]);

  const totalPlaces = places.filter((p) => p.status !== "wishlist").length;
  const totalVisits = places.reduce((s, p) => s + (p.visits?.length || 0), 0);
  const wishlistCount = places.filter((p) => p.status === "wishlist").length;

  if (totalPlaces === 0 && wishlistCount === 0) return null;

  return (
    <Link to="/experiencias/dashboard">
      <Card className="p-4 hover:bg-accent/50 transition-colors">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <UtensilsCrossed className="h-4 w-4 text-primary" />
            <h3 className="text-sm font-semibold">Experiências</h3>
          </div>
          <ChevronRight className="h-4 w-4 text-muted-foreground" />
        </div>
        <div className="flex items-center gap-3 text-xs text-muted-foreground mb-1">
          <span>{totalPlaces} locais</span>
          <span>{totalVisits} visitas</span>
          {wishlistCount > 0 && (
            <span className="flex items-center gap-0.5">
              <Heart className="h-3 w-3 text-red-400" /> {wishlistCount}
            </span>
          )}
        </div>
        {latestPlace && (
          <div className="flex items-center justify-between mt-2 pt-2 border-t border-border">
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium truncate">{latestPlace.name}</p>
              <p className="text-xs text-muted-foreground">
                Última visita
                {latestPlace.latestVisit?.companions && ` • 👥 ${latestPlace.latestVisit.companions}`}
              </p>
            </div>
            {latestPlace.latestVisit?.rating && (
              <StarRating value={latestPlace.latestVisit.rating} readonly size="sm" />
            )}
          </div>
        )}
      </Card>
    </Link>
  );
};

export default ExperienceWidget;
