import { useState, useMemo } from 'react';
import { useDestinations } from '@/hooks/travel/useDestinations';
import { DestinationCard } from '@/components/travel/DestinationCard';
import { CreateDestinationDialog } from '@/components/travel/CreateDestinationDialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Plus, Search, Loader2, MapPin } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { format } from 'date-fns';

const useUpcomingVisits = () => {
  return useQuery({
    queryKey: ['upcoming-visits-all'],
    queryFn: async () => {
      const today = format(new Date(), 'yyyy-MM-dd');
      const { data, error } = await supabase
        .from('destination_visits')
        .select('destination_id, start_date')
        .gte('start_date', today)
        .order('start_date', { ascending: true });
      if (error) throw error;
      // Map: destination_id -> earliest start_date
      const map = new Map<string, string>();
      data?.forEach(v => {
        if (!map.has(v.destination_id)) map.set(v.destination_id, v.start_date);
      });
      return map;
    },
  });
};

const Destinations = () => {
  const { data: destinations, isLoading } = useDestinations();
  const { data: upcomingVisits } = useUpcomingVisits();
  const [search, setSearch] = useState('');
  const [showCreate, setShowCreate] = useState(false);

  const filtered = destinations?.filter(d =>
    d.name.toLowerCase().includes(search.toLowerCase()) ||
    d.country?.name?.toLowerCase().includes(search.toLowerCase())
  );

  // Sort: destinations with upcoming trips first (by date), then rest
  const sortedFiltered = useMemo(() => {
    if (!filtered) return [];
    return [...filtered].sort((a, b) => {
      const dateA = upcomingVisits?.get(a.id);
      const dateB = upcomingVisits?.get(b.id);
      if (dateA && !dateB) return -1;
      if (!dateA && dateB) return 1;
      if (dateA && dateB) return dateA.localeCompare(dateB);
      return 0;
    });
  }, [filtered, upcomingVisits]);

  const active = sortedFiltered.filter(d => d.is_active);
  const inactive = sortedFiltered.filter(d => !d.is_active);

  return (
    <div className="flex-1 p-4 md:p-6 pb-24 md:pb-6 overflow-x-hidden overflow-y-auto">
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
              <MapPin className="h-6 w-6 text-primary" />
              Destinos
            </h1>
            <p className="text-muted-foreground text-sm mt-1">
              {destinations?.length || 0} destinos · {destinations?.reduce((s, d) => s + (d.tips_count || 0), 0) || 0} dicas
            </p>
          </div>
          <Button onClick={() => setShowCreate(true)} className="gap-2">
            <Plus className="h-4 w-4" /> Novo Destino
          </Button>
        </div>

        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Buscar destinos..." value={search} onChange={e => setSearch(e.target.value)} className="pl-10" />
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center py-12"><Loader2 className="h-8 w-8 animate-spin text-muted-foreground" /></div>
        ) : (
          <>
            {active.length > 0 && (
              <div className="space-y-3">
                <h2 className="text-lg font-semibold text-foreground">🧭 Destinos Ativos</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {active.map(d => <DestinationCard key={d.id} destination={d} nextTripDate={upcomingVisits?.get(d.id)} />)}
                </div>
              </div>
            )}
            {inactive.length > 0 && (
              <div className="space-y-3">
                <h2 className="text-lg font-semibold text-foreground">📋 Todos os Destinos</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {inactive.map(d => <DestinationCard key={d.id} destination={d} nextTripDate={upcomingVisits?.get(d.id)} />)}
                </div>
              </div>
            )}
            {filtered?.length === 0 && (
              <div className="text-center py-12 text-muted-foreground">
                <MapPin className="h-12 w-12 mx-auto mb-3 opacity-30" />
                <p className="text-lg font-medium">Nenhum destino encontrado</p>
                <p className="text-sm">Crie seu primeiro destino para começar!</p>
              </div>
            )}
          </>
        )}
      </div>
      <CreateDestinationDialog open={showCreate} onOpenChange={setShowCreate} />
    </div>
  );
};

export default Destinations;
