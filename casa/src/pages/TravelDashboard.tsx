import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Card, CardContent } from '@/components/ui/card';
import { useDestinations } from '@/hooks/travel/useDestinations';
import { useTips } from '@/hooks/travel/useTips';
import { useVisitedCountries, useVisitedStates } from '@/hooks/useVisitedPlaces';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { MapPin, Globe, Plane, Lightbulb, Trophy, Map, ShoppingBag, Loader2, ArrowRight, Navigation, Ticket, Copy } from 'lucide-react';
import { useTripDetailsByVisitIds, type TripDetail, type TripDetailType } from '@/hooks/travel/useTripDetails';
import { countries, brazilStates, continents } from '@/data/countries';
import { differenceInDays, parseISO, format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';

const useUpcomingTrips = () => {
  return useQuery({
    queryKey: ['upcoming-trips-dashboard'],
    queryFn: async () => {
      const today = format(new Date(), 'yyyy-MM-dd');
      const { data, error } = await supabase
        .from('destination_visits')
        .select('*, destinations(name, cover_image_url, country:countries(name, flag_emoji))')
        .gte('start_date', today)
        .order('start_date', { ascending: true })
        .limit(3);
      if (error) throw error;
      return data;
    },
  });
};

const TravelDashboard = () => {
  const { data: destinations, isLoading: ld } = useDestinations();
  const { data: tips, isLoading: lt } = useTips();
  const { data: visitedCountries = [] } = useVisitedCountries();
  const { data: visitedStates = [] } = useVisitedStates();
  const { data: upcomingTrips = [] } = useUpcomingTrips();
  const visitIds = useMemo(() => upcomingTrips.map((t: any) => t.id), [upcomingTrips]);
  const { data: tripDetails = [] } = useTripDetailsByVisitIds(visitIds);

  const countriesCount = visitedCountries.length;
  const statesCount = visitedStates.length;
  const tipsCount = tips?.length || 0;
  const destinationsCount = destinations?.length || 0;

  const vcSet = useMemo(() => new Set(visitedCountries), [visitedCountries]);
  const continentsVisited = useMemo(() => {
    return continents.filter(cont => countries.some(c => c.continent === cont && vcSet.has(c.code))).length;
  }, [vcSet]);

  if (ld || lt) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const quickLinks = [
    { to: '/viagens/destinos', icon: MapPin, label: 'Destinos', count: destinationsCount },
    { to: '/viagens/timeline', icon: Navigation, label: 'Timeline', count: null },
    { to: '/viagens/mapa', icon: Map, label: 'Mapa', count: countriesCount },
    { to: '/viagens/compras', icon: ShoppingBag, label: 'Compras', count: null },
    { to: '/viagens/conquistas', icon: Trophy, label: 'Conquistas', count: null },
  ];

  return (
    <div className="flex-1 p-4 md:p-6 pb-24 md:pb-6 overflow-x-hidden overflow-y-auto">
      <div className="max-w-4xl mx-auto space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
            <Plane className="h-6 w-6 text-primary" />
            Viagens
          </h1>
          <p className="text-sm text-muted-foreground mt-1">Seus destinos, mapas e planejamento</p>
        </div>

        {/* Stats row */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { icon: <Globe className="h-5 w-5 text-primary" />, value: countriesCount, label: 'Países' },
            { icon: <MapPin className="h-5 w-5 text-primary" />, value: statesCount, label: 'Estados BR' },
            { icon: <Navigation className="h-5 w-5 text-primary" />, value: continentsVisited, label: 'Continentes' },
            { icon: <Lightbulb className="h-5 w-5 text-primary" />, value: tipsCount, label: 'Dicas' },
          ].map((stat, i) => (
            <Card key={i} className="border-border/50">
              <CardContent className="p-3 text-center">
                <div className="flex justify-center mb-1">{stat.icon}</div>
                <p className="text-2xl font-bold text-foreground">{stat.value}</p>
                <p className="text-xs text-muted-foreground">{stat.label}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Upcoming trips */}
        {upcomingTrips.length > 0 && (
          <div className="space-y-3">
            <h2 className="text-lg font-semibold text-foreground">Próximas viagens</h2>
            <div className="space-y-2">
              {upcomingTrips.map((trip: any) => {
                const days = differenceInDays(parseISO(trip.start_date), new Date());
                const dest = trip.destinations;
                const visitDetails = tripDetails.filter(d => d.visit_id === trip.id);
                return (
                  <Link key={trip.id} to={`/viagens/destino/${trip.destination_id}`}>
                    <Card className="border-border/50 hover:border-primary/40 transition-colors">
                      <CardContent className="p-4 space-y-2">
                        <div className="flex items-center gap-4">
                          <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                            <Plane className="h-5 w-5 text-primary" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="font-semibold text-foreground truncate">
                              {dest?.country?.flag_emoji} {dest?.name}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {format(parseISO(trip.start_date), "dd 'de' MMMM", { locale: ptBR })}
                              {trip.end_date && ` — ${format(parseISO(trip.end_date), "dd 'de' MMMM", { locale: ptBR })}`}
                            </p>
                          </div>
                          <Badge className={cn(
                            'text-xs',
                            days <= 7 ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'
                          )}>
                            {days <= 0 ? 'Hoje!' : days === 1 ? 'Amanhã' : `${days} dias`}
                          </Badge>
                        </div>
                        {visitDetails.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 pl-14">
                            {visitDetails.slice(0, 4).map(d => {
                              const icons: Record<string, string> = { flight: '✈️', hotel: '🏨', transfer: '🚐', car_rental: '🚗', insurance: '🛡️', restaurant: '🍽️', activity: '🎟️', other: '📌' };
                              return (
                                <Badge key={d.id} variant="outline" className="text-xs gap-1 font-normal">
                                  {icons[d.type] || '📌'} {d.title}
                                  {d.confirmation_code && (
                                    <span className="font-mono text-primary ml-1">{d.confirmation_code}</span>
                                  )}
                                </Badge>
                              );
                            })}
                            {visitDetails.length > 4 && (
                              <Badge variant="outline" className="text-xs">+{visitDetails.length - 4}</Badge>
                            )}
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  </Link>
                );
              })}
            </div>
          </div>
        )}

        {/* Quick links */}
        <div className="grid grid-cols-2 gap-3">
          {quickLinks.map((link) => {
            const Icon = link.icon;
            return (
              <Link key={link.to} to={link.to}>
                <Card className="hover:border-primary/40 transition-colors border-border/50 group">
                  <CardContent className="flex items-center gap-3 p-4">
                    <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                      <Icon className="h-5 w-5 text-primary" />
                    </div>
                    <div className="flex-1">
                      <p className="font-semibold text-foreground">{link.label}</p>
                      {link.count !== null && (
                        <p className="text-xs text-muted-foreground">{link.count} registros</p>
                      )}
                    </div>
                    <ArrowRight className="h-4 w-4 text-muted-foreground group-hover:text-primary transition-colors" />
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>

        {/* World coverage */}
        <Card className="border-border/50">
          <CardContent className="p-4 space-y-3">
            <h3 className="font-semibold text-foreground flex items-center gap-2">
              <Globe className="h-4 w-4 text-primary" />
              Cobertura mundial
            </h3>
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Países visitados</span>
                <span className="font-medium text-foreground">{countriesCount} / {countries.length}</span>
              </div>
              <Progress value={(countriesCount / countries.length) * 100} className="h-2" />
            </div>
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Estados do Brasil</span>
                <span className="font-medium text-foreground">{statesCount} / 27</span>
              </div>
              <Progress value={(statesCount / 27) * 100} className="h-2" />
            </div>
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Continentes</span>
                <span className="font-medium text-foreground">{continentsVisited} / {continents.length}</span>
              </div>
              <Progress value={(continentsVisited / continents.length) * 100} className="h-2" />
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default TravelDashboard;
