import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Loader2, Plane, Calendar, MapPin } from 'lucide-react';
import { format, parseISO, differenceInDays, isPast } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { cn } from '@/lib/utils';
import { StorageImage } from "@/components/StorageImage";

const useAllVisits = () => {
  return useQuery({
    queryKey: ['all-visits-timeline'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('destination_visits')
        .select('*, destinations(name, cover_image_url, country:countries(name, flag_emoji))')
        .order('start_date', { ascending: false });
      if (error) throw error;
      return data;
    },
  });
};

const TravelTimeline = () => {
  const { data: visits = [], isLoading } = useAllVisits();

  const grouped = useMemo(() => {
    const future: typeof visits = [];
    const past: typeof visits = [];
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    for (const v of visits) {
      const start = parseISO(v.start_date);
      if (start >= today) future.push(v);
      else past.push(v);
    }
    future.sort((a, b) => parseISO(a.start_date).getTime() - parseISO(b.start_date).getTime());
    return { future, past };
  }, [visits]);

  if (isLoading) {
    return <div className="flex-1 flex items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-muted-foreground" /></div>;
  }

  return (
    <div className="flex-1 p-4 md:p-6 pb-24 md:pb-6 overflow-x-hidden overflow-y-auto">
      <div className="max-w-3xl mx-auto space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
            <Calendar className="h-6 w-6 text-primary" />
            Timeline de Viagens
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            {visits.length} viagen{visits.length !== 1 ? 's' : ''} registrada{visits.length !== 1 ? 's' : ''}
          </p>
        </div>

        {grouped.future.length > 0 && (
          <div className="space-y-3">
            <h2 className="text-sm font-semibold text-primary uppercase tracking-wider flex items-center gap-2">
              <Plane className="h-4 w-4" /> Próximas viagens
            </h2>
            <TimelineList visits={grouped.future} variant="future" />
          </div>
        )}

        {grouped.past.length > 0 && (
          <div className="space-y-3">
            <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-2">
              <MapPin className="h-4 w-4" /> Viagens passadas
            </h2>
            <TimelineList visits={grouped.past} variant="past" />
          </div>
        )}

        {visits.length === 0 && (
          <div className="text-center py-16 text-muted-foreground">
            <Plane className="h-12 w-12 mx-auto mb-4 opacity-30" />
            <p>Nenhuma viagem registrada ainda</p>
          </div>
        )}
      </div>
    </div>
  );
};

function TimelineList({ visits, variant }: { visits: any[]; variant: 'future' | 'past' }) {
  return (
    <div className="relative">
      {/* Vertical line */}
      <div className="absolute left-5 top-0 bottom-0 w-px bg-border" />

      <div className="space-y-4">
        {visits.map((visit) => {
          const dest = visit.destinations;
          const start = parseISO(visit.start_date);
          const end = visit.end_date ? parseISO(visit.end_date) : null;
          const daysUntil = differenceInDays(start, new Date());
          const duration = end ? differenceInDays(end, start) + 1 : null;

          return (
            <Link key={visit.id} to={`/viagens/destino/${visit.destination_id}`} className="block">
              <div className="relative pl-12 group">
                {/* Dot on timeline */}
                <div className={cn(
                  'absolute left-3.5 top-4 w-3 h-3 rounded-full border-2 border-background ring-2',
                  variant === 'future' ? 'bg-primary ring-primary/30' : 'bg-muted-foreground/50 ring-muted-foreground/20'
                )} />

                <Card className="overflow-hidden border-border/50 hover:border-primary/40 transition-colors">
                  <div className="flex">
                    {dest?.cover_image_url && (
                      <div className="w-24 h-24 sm:w-32 sm:h-28 flex-shrink-0 relative overflow-hidden">
                        <StorageImage src={dest.cover_image_url} alt="" className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300" />
                      </div>
                    )}
                    <div className="flex-1 p-3 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-semibold text-foreground truncate">
                            {dest?.country?.flag_emoji} {dest?.name || 'Destino'}
                          </p>
                          <p className="text-xs text-muted-foreground mt-0.5">
                            {format(start, "dd 'de' MMMM 'de' yyyy", { locale: ptBR })}
                            {end && ` — ${format(end, "dd 'de' MMMM", { locale: ptBR })}`}
                          </p>
                        </div>
                        {variant === 'future' && (
                          <Badge className={cn(
                            'text-xs flex-shrink-0',
                            daysUntil <= 7 ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'
                          )}>
                            {daysUntil <= 0 ? 'Hoje!' : daysUntil === 1 ? 'Amanhã' : `${daysUntil} dias`}
                          </Badge>
                        )}
                      </div>
                      <div className="flex items-center gap-2 mt-2">
                        {duration && (
                          <span className="text-xs text-muted-foreground">
                            {duration} dia{duration > 1 ? 's' : ''}
                          </span>
                        )}
                        {visit.notes && (
                          <span className="text-xs text-muted-foreground truncate">• {visit.notes}</span>
                        )}
                      </div>
                    </div>
                  </div>
                </Card>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}

export default TravelTimeline;
