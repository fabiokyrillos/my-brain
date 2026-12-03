import { useNavigate } from 'react-router-dom';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { ExternalLink, MapPin, Star, Eye, CheckCircle } from 'lucide-react';
import type { Tip, TipStatus } from '@/types/travel';
import { CategoryChip } from '@/components/travel/ui/CategoryChip';
import { TagChip } from '@/components/travel/ui/TagChip';
import { CostBadge } from '@/components/travel/ui/CostBadge';
import { StatusBadge } from '@/components/travel/ui/StatusBadge';
import { PriorityBadge } from '@/components/travel/ui/PriorityBadge';
import { SourceIcon } from '@/components/travel/ui/SourceIcon';
import { cn } from '@/lib/utils';

interface TipCardProps {
  tip: Tip;
  showDestination?: boolean;
  onStatusChange?: (tipId: string, newStatus: TipStatus) => void;
  selectionMode?: boolean;
  selected?: boolean;
  onToggleSelect?: (tipId: string) => void;
}

export function TipCard({ tip, showDestination = false, onStatusChange, selectionMode = false, selected = false, onToggleSelect }: TipCardProps) {
  const navigate = useNavigate();
  const firstPhoto = tip.photos?.[0];

  const handleCardClick = () => {
    if (selectionMode) {
      onToggleSelect?.(tip.id);
    } else {
      navigate(`/viagens/dica/${tip.id}`);
    }
  };

  return (
    <Card className={cn('group relative overflow-hidden transition-all duration-300 hover:shadow-lg cursor-pointer border-border/50',
      tip.is_must_see && 'ring-2 ring-yellow-500 ring-offset-2 ring-offset-background',
      selectionMode && selected && 'ring-2 ring-primary ring-offset-2 ring-offset-background')}
      onClick={handleCardClick}>
      {selectionMode && (
        <div className="absolute top-2 left-2 z-10 bg-background/90 rounded-md p-1 shadow-sm">
          <Checkbox checked={selected} onCheckedChange={() => onToggleSelect?.(tip.id)} onClick={(e) => e.stopPropagation()} />
        </div>
      )}
      <div className="flex flex-row">
        {firstPhoto && (
          <div className="w-28 h-28 sm:w-32 sm:h-32 flex-shrink-0 relative overflow-hidden">
            <img src={firstPhoto.url} alt={tip.title} className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105" />
            {tip.is_must_see && <div className="absolute top-1 right-1 bg-yellow-500 text-white rounded-full p-1"><Star className="h-3 w-3 fill-current" /></div>}
          </div>
        )}
        <div className="flex-1 p-3 min-w-0">
          <div className="flex items-start gap-2 mb-2">
            <div className="flex-1 min-w-0">
              {showDestination && tip.destination && (
                <div className="flex items-center gap-1 mb-1">
                  <span className="text-xs text-muted-foreground">
                    {tip.destination.country?.flag_emoji} {tip.destination.name}
                  </span>
                </div>
              )}
              <div className="flex items-center gap-2 flex-wrap mb-1">
                {tip.source && <SourceIcon source={tip.source} />}
                <span className="font-semibold text-foreground group-hover:text-primary transition-colors line-clamp-1">{tip.title}</span>
                {tip.is_must_see && !firstPhoto && <Star className="h-4 w-4 text-yellow-500 fill-yellow-500 flex-shrink-0" />}
              </div>
              {tip.description && <p className="text-sm text-muted-foreground line-clamp-2 mb-2">{tip.description}</p>}
            </div>
            {onStatusChange && tip.status === 'want_to_go' && (
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 flex-shrink-0 text-muted-foreground hover:text-green-600"
                title="Marcar como Já fui"
                onClick={(e) => { e.stopPropagation(); onStatusChange(tip.id, 'been_there'); }}
              >
                <CheckCircle className="h-5 w-5" />
              </Button>
            )}
          </div>
          <div className="flex flex-wrap gap-1 mb-2">
            {tip.categories?.slice(0, 3).map(cat => <CategoryChip key={cat.id} category={cat} size="sm" />)}
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <StatusBadge status={tip.status} size="sm" />
            {tip.cost && <CostBadge cost={tip.cost} size="sm" />}
            <PriorityBadge priority={tip.priority} size="sm" />
            {tip.is_touristic && <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground"><Eye className="h-3 w-3" />Turístico</span>}
          </div>
          {(tip.source_url || tip.maps_url) && (
            <div className="flex items-center gap-2 pt-2 mt-2 border-t border-border/50">
              {tip.source_url && <Button variant="ghost" size="sm" className="h-7 px-2 text-xs" onClick={(e) => { e.stopPropagation(); window.open(tip.source_url!, '_blank'); }}><ExternalLink className="h-3 w-3 mr-1" />Fonte</Button>}
              {tip.maps_url && <Button variant="ghost" size="sm" className="h-7 px-2 text-xs" onClick={(e) => { e.stopPropagation(); window.open(tip.maps_url!, '_blank'); }}><MapPin className="h-3 w-3 mr-1" />Maps</Button>}
            </div>
          )}
        </div>
      </div>
    </Card>
  );
}
