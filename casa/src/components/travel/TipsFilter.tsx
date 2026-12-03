import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useTravelCategories } from '@/hooks/travel/useCategories';
import { useTravelTags } from '@/hooks/travel/useTags';
import { Filter, X, LayoutGrid, SlidersHorizontal } from 'lucide-react';
import { useState } from 'react';
import { cn } from '@/lib/utils';
import { CategoryChip } from '@/components/travel/ui/CategoryChip';
import type { TipCost, TipPriority, TipStatus, TravelCategory } from '@/types/travel';

interface TipsFilterProps {
  filters: { category_id?: string; tag_id?: string; status?: TipStatus; cost?: TipCost; priority?: TipPriority };
  onChange: (filters: TipsFilterProps['filters']) => void;
}

const statusOptions = [
  { value: 'want_to_go' as TipStatus, label: '🤍 Quero ir', color: '#6366f1' },
  { value: 'been_there' as TipStatus, label: '✅ Já fui', color: '#10b981' },
  { value: 'discarded' as TipStatus, label: '❌ Descartado', color: '#ef4444' },
];

const costOptions = [
  { value: 'cheap' as TipCost, label: '💚 Barato', color: '#22c55e' },
  { value: 'medium' as TipCost, label: '💛 Médio', color: '#eab308' },
  { value: 'expensive' as TipCost, label: '💸 Caro', color: '#ef4444' },
];

const priorityOptions = [
  { value: 'low' as TipPriority, label: '⬇️ Baixa', color: '#6b7280' },
  { value: 'medium' as TipPriority, label: '➡️ Média', color: '#eab308' },
  { value: 'high' as TipPriority, label: '⬆️ Alta', color: '#ef4444' },
];

export function TipsFilter({ filters, onChange }: TipsFilterProps) {
  const { data: categories } = useTravelCategories();
  const { data: tags } = useTravelTags();
  const [isOpen, setIsOpen] = useState(false);
  const [mode, setMode] = useState<'dropdown' | 'chips'>('chips');
  const hasActiveFilters = Object.values(filters).some(v => v);

  const toggleCategoryFilter = (catId: string) => {
    onChange({ ...filters, category_id: filters.category_id === catId ? undefined : catId });
  };

  const toggleTagFilter = (tagId: string) => {
    onChange({ ...filters, tag_id: filters.tag_id === tagId ? undefined : tagId });
  };

  const toggleStatusFilter = (status: TipStatus) => {
    onChange({ ...filters, status: filters.status === status ? undefined : status });
  };

  const toggleCostFilter = (cost: TipCost) => {
    onChange({ ...filters, cost: filters.cost === cost ? undefined : cost });
  };

  const togglePriorityFilter = (priority: TipPriority) => {
    onChange({ ...filters, priority: filters.priority === priority ? undefined : priority });
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <Button variant={isOpen ? "secondary" : "outline"} size="sm" onClick={() => setIsOpen(!isOpen)} className="gap-1">
          <Filter className="h-4 w-4" />Filtros
          {hasActiveFilters && (
            <span className="ml-1 h-5 w-5 rounded-full bg-primary text-primary-foreground text-xs flex items-center justify-center">
              {Object.values(filters).filter(v => v).length}
            </span>
          )}
        </Button>
        {hasActiveFilters && (
          <Button variant="ghost" size="sm" onClick={() => onChange({})} className="gap-1 text-muted-foreground">
            <X className="h-4 w-4" />Limpar
          </Button>
        )}
        {isOpen && (
          <div className="ml-auto flex items-center gap-1 bg-muted rounded-md p-0.5">
            <Button
              variant={mode === 'chips' ? 'secondary' : 'ghost'}
              size="sm"
              className="h-7 w-7 p-0"
              onClick={() => setMode('chips')}
              title="Filtros visuais"
            >
              <LayoutGrid className="h-3.5 w-3.5" />
            </Button>
            <Button
              variant={mode === 'dropdown' ? 'secondary' : 'ghost'}
              size="sm"
              className="h-7 w-7 p-0"
              onClick={() => setMode('dropdown')}
              title="Filtros dropdown"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
            </Button>
          </div>
        )}
      </div>

      {isOpen && mode === 'dropdown' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 p-4 bg-muted/50 rounded-lg">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Categoria</label>
            <Select value={filters.category_id || '__all__'} onValueChange={(v) => onChange({ ...filters, category_id: v === '__all__' ? undefined : v })}>
              <SelectTrigger className="h-10 bg-background"><SelectValue placeholder="Todas" /></SelectTrigger>
              <SelectContent><SelectItem value="__all__">Todas</SelectItem>{categories?.map(cat => <SelectItem key={cat.id} value={cat.id}>{cat.name}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Status</label>
            <Select value={filters.status || '__all__'} onValueChange={(v) => onChange({ ...filters, status: v === '__all__' ? undefined : v as TipStatus })}>
              <SelectTrigger className="h-10 bg-background"><SelectValue placeholder="Todos" /></SelectTrigger>
              <SelectContent><SelectItem value="__all__">Todos</SelectItem><SelectItem value="want_to_go">🤍 Quero ir</SelectItem><SelectItem value="been_there">✅ Já fui</SelectItem><SelectItem value="discarded">❌ Descartado</SelectItem></SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Custo</label>
            <Select value={filters.cost || '__all__'} onValueChange={(v) => onChange({ ...filters, cost: v === '__all__' ? undefined : v as TipCost })}>
              <SelectTrigger className="h-10 bg-background"><SelectValue placeholder="Qualquer" /></SelectTrigger>
              <SelectContent><SelectItem value="__all__">Qualquer</SelectItem><SelectItem value="cheap">💚 Barato</SelectItem><SelectItem value="medium">💛 Médio</SelectItem><SelectItem value="expensive">💸 Caro</SelectItem></SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Prioridade</label>
            <Select value={filters.priority || '__all__'} onValueChange={(v) => onChange({ ...filters, priority: v === '__all__' ? undefined : v as TipPriority })}>
              <SelectTrigger className="h-10 bg-background"><SelectValue placeholder="Qualquer" /></SelectTrigger>
              <SelectContent><SelectItem value="__all__">Qualquer</SelectItem><SelectItem value="low">⬇️ Baixa</SelectItem><SelectItem value="medium">➡️ Média</SelectItem><SelectItem value="high">⬆️ Alta</SelectItem></SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Tag</label>
            <Select value={filters.tag_id || '__all__'} onValueChange={(v) => onChange({ ...filters, tag_id: v === '__all__' ? undefined : v })}>
              <SelectTrigger className="h-10 bg-background"><SelectValue placeholder="Todas" /></SelectTrigger>
              <SelectContent><SelectItem value="__all__">Todas</SelectItem>{tags?.map(tag => <SelectItem key={tag.id} value={tag.id}>#{tag.name}</SelectItem>)}</SelectContent>
            </Select>
          </div>
        </div>
      )}

      {isOpen && mode === 'chips' && (
        <div className="space-y-3 p-4 bg-muted/50 rounded-lg">
          {/* Categories */}
          {categories && categories.length > 0 && (
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Categorias</label>
              <div className="flex flex-wrap gap-1.5">
                {categories.map(cat => (
                  <CategoryChip
                    key={cat.id}
                    category={cat}
                    size="md"
                    onClick={() => toggleCategoryFilter(cat.id)}
                    selected={filters.category_id === cat.id}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Status */}
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Status</label>
            <div className="flex flex-wrap gap-1.5">
              {statusOptions.map(opt => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => toggleStatusFilter(opt.value)}
                  className={cn(
                    'inline-flex items-center gap-1 rounded-full px-3 py-1 text-sm font-medium transition-all cursor-pointer hover:scale-105',
                    filters.status === opt.value
                      ? 'ring-2 ring-offset-2 ring-offset-background'
                      : ''
                  )}
                  style={{
                    backgroundColor: `${opt.color}20`,
                    color: opt.color,
                    '--tw-ring-color': opt.color,
                  } as React.CSSProperties}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Cost */}
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Custo</label>
            <div className="flex flex-wrap gap-1.5">
              {costOptions.map(opt => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => toggleCostFilter(opt.value)}
                  className={cn(
                    'inline-flex items-center gap-1 rounded-full px-3 py-1 text-sm font-medium transition-all cursor-pointer hover:scale-105',
                    filters.cost === opt.value
                      ? 'ring-2 ring-offset-2 ring-offset-background'
                      : ''
                  )}
                  style={{
                    backgroundColor: `${opt.color}20`,
                    color: opt.color,
                    '--tw-ring-color': opt.color,
                  } as React.CSSProperties}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Priority */}
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Prioridade</label>
            <div className="flex flex-wrap gap-1.5">
              {priorityOptions.map(opt => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => togglePriorityFilter(opt.value)}
                  className={cn(
                    'inline-flex items-center gap-1 rounded-full px-3 py-1 text-sm font-medium transition-all cursor-pointer hover:scale-105',
                    filters.priority === opt.value
                      ? 'ring-2 ring-offset-2 ring-offset-background'
                      : ''
                  )}
                  style={{
                    backgroundColor: `${opt.color}20`,
                    color: opt.color,
                    '--tw-ring-color': opt.color,
                  } as React.CSSProperties}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Tags */}
          {tags && tags.length > 0 && (
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Tags</label>
              <div className="flex flex-wrap gap-1.5">
                {tags.map(tag => (
                  <button
                    key={tag.id}
                    type="button"
                    onClick={() => toggleTagFilter(tag.id)}
                    className={cn(
                      'inline-flex items-center gap-1 rounded-full px-3 py-1 text-sm font-medium transition-all cursor-pointer hover:scale-105',
                      filters.tag_id === tag.id
                        ? 'ring-2 ring-offset-2 ring-offset-background'
                        : ''
                    )}
                    style={{
                      backgroundColor: `${tag.color}20`,
                      color: tag.color,
                      '--tw-ring-color': tag.color,
                    } as React.CSSProperties}
                  >
                    #{tag.name}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
