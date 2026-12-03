import { useState, useMemo, useCallback, useEffect } from 'react';
import { Lightbulb, Search, MapPin, Merge, X, CheckSquare, RotateCcw } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useDestinations } from '@/hooks/travel/useDestinations';
import { useTips } from '@/hooks/travel/useTips';
import { TipCard } from '@/components/travel/TipCard';
import { TipsFilter } from '@/components/travel/TipsFilter';
import { MergeTipsDialog } from '@/components/travel/MergeTipsDialog';
import { DuplicatesBanner } from '@/components/travel/DuplicatesBanner';
import { useDuplicateTipsDetection, type DuplicateGroup } from '@/hooks/travel/useDuplicateTipsDetection';
import { useScrollRestoration } from '@/hooks/useScrollRestoration';
import { cn } from '@/lib/utils';
import { supabase } from '@/integrations/supabase/client';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import type { TipStatus, TipCost, TipPriority } from '@/types/travel';

const STORAGE_KEY = 'all-tips-filters-v1';
type StoredFilters = {
  selectedDestIds: string[];
  search: string;
  filters: { category_id?: string; tag_id?: string; status?: TipStatus; cost?: TipCost; priority?: TipPriority };
};
function loadStored(): StoredFilters {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return { selectedDestIds: [], search: '', filters: {} };
    return JSON.parse(raw);
  } catch {
    return { selectedDestIds: [], search: '', filters: {} };
  }
}

const AllTips = () => {
  const queryClient = useQueryClient();
  const { data: destinations = [] } = useDestinations();
  const stored = useMemo(() => loadStored(), []);
  const [selectedDestIds, setSelectedDestIds] = useState<string[]>(stored.selectedDestIds);
  const [search, setSearch] = useState(stored.search);
  const [filters, setFilters] = useState<{ category_id?: string; tag_id?: string; status?: TipStatus; cost?: TipCost; priority?: TipPriority }>(stored.filters);

  // Selection mode for merging
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedTipIds, setSelectedTipIds] = useState<Set<string>>(new Set());
  const [mergeOpen, setMergeOpen] = useState(false);

  // Persist filters across the session
  useEffect(() => {
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ selectedDestIds, search, filters }));
    } catch { /* ignore */ }
  }, [selectedDestIds, search, filters]);

  const hasActiveFilters = selectedDestIds.length > 0 || !!search || Object.values(filters).some(v => v);

  const resetAllFilters = useCallback(() => {
    setSelectedDestIds([]);
    setSearch('');
    setFilters({});
  }, []);

  const { data: allTips = [], isLoading } = useTips({
    ...filters,
    search: search || undefined,
  });

  // Restaura a posição do scroll ao voltar de uma dica
  useScrollRestoration('all-tips', undefined, !isLoading);

  const filteredTips = useMemo(() => {
    if (selectedDestIds.length === 0) return allTips;
    return allTips.filter(tip => selectedDestIds.includes(tip.destination_id));
  }, [allTips, selectedDestIds]);

  // Group by destination when no filter active
  const groupedByDestination = useMemo(() => {
    if (selectedDestIds.length > 0) return null;
    const groups: Record<string, typeof filteredTips> = {};
    for (const tip of filteredTips) {
      const destId = tip.destination_id;
      if (!groups[destId]) groups[destId] = [];
      groups[destId].push(tip);
    }
    return Object.entries(groups).map(([destId, tips]) => ({
      destId,
      destination: tips[0]?.destination,
      tips,
    }));
  }, [filteredTips, selectedDestIds]);

  const toggleDestination = (id: string) => {
    setSelectedDestIds(prev =>
      prev.includes(id) ? prev.filter(d => d !== id) : [...prev, id]
    );
  };

  const handleStatusChange = useCallback(async (tipId: string, newStatus: TipStatus) => {
    const { error } = await supabase.from('tips').update({ status: newStatus }).eq('id', tipId);
    if (error) { toast.error('Erro ao atualizar status'); return; }
    toast.success('Marcado como "Já fui"!');
    queryClient.invalidateQueries({ queryKey: ['tips'] });
  }, [queryClient]);

  const toggleTipSelection = useCallback((tipId: string) => {
    setSelectedTipIds(prev => {
      const next = new Set(prev);
      if (next.has(tipId)) next.delete(tipId); else next.add(tipId);
      return next;
    });
  }, []);

  const exitSelectionMode = () => {
    setSelectionMode(false);
    setSelectedTipIds(new Set());
  };

  const tipsToMerge = useMemo(
    () => filteredTips.filter(t => selectedTipIds.has(t.id)),
    [filteredTips, selectedTipIds]
  );

  // Auto-detect probable duplicates among the currently filtered tips
  const duplicateGroups = useDuplicateTipsDetection(filteredTips);

  const handleMergeGroup = useCallback((group: DuplicateGroup) => {
    setSelectionMode(true);
    setSelectedTipIds(new Set(group.tips.map(t => t.id)));
    setMergeOpen(true);
  }, []);

  const activeDestinations = destinations.filter(d => d.is_active);
  const inactiveDestinations = destinations.filter(d => !d.is_active);

  return (
    <div className={cn(
      'space-y-6 max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6',
      selectionMode && 'pb-32 sm:pb-24'
    )}>
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold flex items-center gap-2">
            <Lightbulb className="h-7 w-7 text-primary" />
            Todas as Dicas
          </h1>
          <p className="text-muted-foreground mt-1">Visualize dicas de todos os destinos em um só lugar</p>
        </div>
        {!selectionMode ? (
          <Button variant="outline" size="sm" className="gap-1.5" onClick={() => setSelectionMode(true)}>
            <CheckSquare className="h-4 w-4" /> Selecionar
          </Button>
        ) : (
          <Button variant="ghost" size="sm" className="gap-1" onClick={exitSelectionMode}>
            <X className="h-4 w-4" /> Sair da seleção
          </Button>
        )}
      </div>

      {/* Auto-detected duplicates */}
      <DuplicatesBanner groups={duplicateGroups} onMergeGroup={handleMergeGroup} />

      {/* Destination selector */}
      <div className="space-y-2">
        <label className="text-sm font-medium text-muted-foreground flex items-center gap-1.5">
          <MapPin className="h-4 w-4" />
          Destinos
          {selectedDestIds.length > 0 && (
            <Badge variant="secondary" className="text-xs ml-1">{selectedDestIds.length} selecionado{selectedDestIds.length > 1 ? 's' : ''}</Badge>
          )}
        </label>
        <div className="flex flex-wrap gap-2">
          {activeDestinations.map(dest => (
            <button key={dest.id} type="button" onClick={() => toggleDestination(dest.id)}
              className={cn('inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium transition-all cursor-pointer hover:scale-105',
                selectedDestIds.includes(dest.id) ? 'bg-primary text-primary-foreground ring-2 ring-primary ring-offset-2 ring-offset-background' : 'bg-muted text-muted-foreground hover:bg-muted/80'
              )}>
              {dest.country?.flag_emoji && <span>{dest.country.flag_emoji}</span>}
              {dest.name}
            </button>
          ))}
          {inactiveDestinations.map(dest => (
            <button key={dest.id} type="button" onClick={() => toggleDestination(dest.id)}
              className={cn('inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium transition-all cursor-pointer hover:scale-105 opacity-60',
                selectedDestIds.includes(dest.id) ? 'bg-primary text-primary-foreground ring-2 ring-primary ring-offset-2 ring-offset-background opacity-100' : 'bg-muted text-muted-foreground hover:bg-muted/80'
              )}>
              {dest.country?.flag_emoji && <span>{dest.country.flag_emoji}</span>}
              {dest.name}
            </button>
          ))}
        </div>
      </div>

      {/* Search + Filters */}
      <div className="space-y-3">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Buscar dicas..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
        </div>
        <TipsFilter filters={filters} onChange={setFilters} />
      </div>

      {/* Results header with reset */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <p className="text-sm text-muted-foreground">
          {filteredTips.length} dica{filteredTips.length !== 1 ? 's' : ''} encontrada{filteredTips.length !== 1 ? 's' : ''}
          {selectedDestIds.length > 0 && ` em ${selectedDestIds.length} destino${selectedDestIds.length > 1 ? 's' : ''}`}
        </p>
        {hasActiveFilters && (
          <Button
            variant="ghost"
            size="sm"
            onClick={resetAllFilters}
            className="h-8 gap-1.5 text-xs text-muted-foreground hover:text-foreground"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Redefinir filtros
          </Button>
        )}
      </div>

      {isLoading ? (
        <div className="text-center py-12 text-muted-foreground">Carregando dicas...</div>
      ) : filteredTips.length === 0 ? (
        <div className="text-center py-12 text-muted-foreground">
          Nenhuma dica encontrada com esses filtros
        </div>
      ) : groupedByDestination ? (
        <div className="space-y-6">
          {groupedByDestination.map(({ destId, destination, tips }) => (
            <div key={destId} className="space-y-2">
              <h3 className="text-sm font-semibold text-muted-foreground flex items-center gap-1.5">
                {destination?.country?.flag_emoji} {destination?.name || 'Destino'}
                <Badge variant="secondary" className="text-xs ml-1">{tips.length}</Badge>
              </h3>
              <div className="grid gap-3">
                {tips.map(tip => (
                  <TipCard
                    key={tip.id}
                    tip={tip}
                    onStatusChange={handleStatusChange}
                    selectionMode={selectionMode}
                    selected={selectedTipIds.has(tip.id)}
                    onToggleSelect={toggleTipSelection}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="grid gap-3">
          {filteredTips.map(tip => (
            <TipCard
              key={tip.id}
              tip={tip}
              showDestination
              onStatusChange={handleStatusChange}
              selectionMode={selectionMode}
              selected={selectedTipIds.has(tip.id)}
              onToggleSelect={toggleTipSelection}
            />
          ))}
        </div>
      )}

      <MergeTipsDialog
        open={mergeOpen}
        onOpenChange={setMergeOpen}
        tips={tipsToMerge}
        onMerged={exitSelectionMode}
      />

      {/* Floating action bar in selection mode */}
      {selectionMode && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 w-[calc(100%-2rem)] sm:w-auto max-w-md animate-in slide-in-from-bottom-4 fade-in duration-200">
          <div className="flex items-center gap-2 rounded-full border bg-background/95 backdrop-blur-md shadow-lg px-3 py-2">
            <Badge variant="secondary" className="text-xs flex-shrink-0">
              {selectedTipIds.size} selecionada{selectedTipIds.size !== 1 ? 's' : ''}
            </Badge>
            <Button
              size="sm"
              className="gap-1.5 rounded-full flex-1 sm:flex-none"
              disabled={selectedTipIds.size < 2}
              onClick={() => setMergeOpen(true)}
            >
              <Merge className="h-4 w-4" />
              Mesclar {selectedTipIds.size >= 2 ? `(${selectedTipIds.size})` : ''}
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 rounded-full flex-shrink-0"
              onClick={exitSelectionMode}
              aria-label="Sair do modo seleção"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};

export default AllTips;
