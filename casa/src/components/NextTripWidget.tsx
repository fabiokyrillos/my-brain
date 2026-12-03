import { Link } from "react-router-dom";
import { Card } from "@/components/ui/card";
import { Plane, Calendar, CheckSquare, ShoppingBag } from "lucide-react";
import { differenceInDays, format } from "date-fns";
import { parseDateToLocal } from "@/lib/utils";
import { ptBR } from "date-fns/locale";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Progress } from "@/components/ui/progress";
import { useSignedStorageUrl } from "@/lib/storageUrl";

const useNextTrip = () => {
  return useQuery({
    queryKey: ["next-trip"],
    queryFn: async () => {
      const today = format(new Date(), "yyyy-MM-dd");
      const { data: visits, error } = await supabase
        .from("destination_visits")
        .select("*, destinations(name, cover_image_url)")
        .gte("start_date", today)
        .order("start_date", { ascending: true })
        .limit(1);
      if (error) throw error;
      return visits?.[0] ?? null;
    },
  });
};

const useNextTripStats = (visitId?: string) => {
  return useQuery({
    queryKey: ["next-trip-stats", visitId],
    queryFn: async () => {
      if (!visitId) return null;
      const { data: checklistItems } = await supabase
        .from("trip_checklist_items")
        .select("is_checked")
        .eq("visit_id", visitId);

      const total = checklistItems?.length || 0;
      const checked = checklistItems?.filter(i => i.is_checked).length || 0;

      return { checklistTotal: total, checklistChecked: checked };
    },
    enabled: !!visitId,
  });
};

const NextTripWidget = () => {
  const { data: trip } = useNextTrip();
  const { data: stats } = useNextTripStats(trip?.id);

  // Before the early return: a hook must run on every render.
  const coverUrl = useSignedStorageUrl((trip as any)?.destinations?.cover_image_url);

  if (!trip) return null;

  const destination = (trip as any).destinations;
  const startDate = parseDateToLocal(trip.start_date);
  const endDate = trip.end_date ? parseDateToLocal(trip.end_date) : undefined;
  const daysUntil = differenceInDays(startDate, new Date());

  const checklistProgress = stats && stats.checklistTotal > 0
    ? Math.round((stats.checklistChecked / stats.checklistTotal) * 100)
    : null;

  return (
    <Link to={`/viagens/destino/${trip.destination_id}`}>
      <Card className="relative overflow-hidden border-border hover:border-primary/50 transition-all group cursor-pointer">
        {coverUrl && (
          <div
            className="absolute inset-0 bg-cover bg-center opacity-20 group-hover:opacity-30 transition-opacity"
            style={{ backgroundImage: `url(${coverUrl})` }}
          />
        )}
        <div className="relative p-4 space-y-3">
          <div className="flex items-center gap-4">
            <div className="p-3 rounded-xl bg-primary/10 flex-shrink-0">
              <Plane className="h-6 w-6 text-primary" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs text-muted-foreground">Próxima viagem</p>
              <p className="font-bold truncate">{destination?.name ?? "Destino"}</p>
              <div className="flex items-center gap-1 text-xs text-muted-foreground mt-0.5">
                <Calendar className="h-3 w-3" />
                <span>
                  {format(startDate, "dd 'de' MMMM", { locale: ptBR })}
                  {endDate && ` — ${format(endDate, "dd 'de' MMMM", { locale: ptBR })}`}
                </span>
              </div>
            </div>
            <div className="text-right flex-shrink-0">
              <p className="text-2xl font-bold text-primary">{daysUntil}</p>
              <p className="text-xs text-muted-foreground">
                {daysUntil === 1 ? "dia" : "dias"}
              </p>
            </div>
          </div>

          {checklistProgress !== null && (
            <div className="flex items-center gap-2 text-xs">
              <CheckSquare className="h-3.5 w-3.5 text-muted-foreground" />
              <span className="text-muted-foreground">Checklist</span>
              <Progress value={checklistProgress} className="h-1.5 flex-1" />
              <span className="text-muted-foreground font-medium">{stats!.checklistChecked}/{stats!.checklistTotal}</span>
            </div>
          )}
        </div>
      </Card>
    </Link>
  );
};

export default NextTripWidget;
