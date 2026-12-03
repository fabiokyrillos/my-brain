import { useState } from 'react';
import { Sparkles, Merge, ChevronDown, ChevronUp, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import type { DuplicateGroup } from '@/hooks/travel/useDuplicateTipsDetection';

interface DuplicatesBannerProps {
  groups: DuplicateGroup[];
  onMergeGroup: (group: DuplicateGroup) => void;
}

export function DuplicatesBanner({ groups, onMergeGroup }: DuplicatesBannerProps) {
  const [expanded, setExpanded] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  if (dismissed || groups.length === 0) return null;

  const totalDuplicates = groups.reduce((sum, g) => sum + g.tips.length, 0);

  return (
    <div className="rounded-lg border border-primary/30 bg-gradient-to-r from-primary/5 to-primary/10 overflow-hidden">
      <div className="flex items-center justify-between gap-2 p-2.5 sm:p-3 flex-wrap">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <Sparkles className="h-4 w-4 text-primary flex-shrink-0" />
          <div className="text-xs sm:text-sm min-w-0">
            <span className="font-semibold">
              {groups.length} possível{groups.length > 1 ? 'is' : ''} duplicata{groups.length > 1 ? 's' : ''}
            </span>
            <span className="text-muted-foreground ml-1 hidden sm:inline">
              ({totalDuplicates} dicas similares)
            </span>
            <span className="text-muted-foreground ml-1 sm:hidden">
              ({totalDuplicates})
            </span>
          </div>
        </div>
        <div className="flex items-center gap-1 flex-shrink-0">
          <Button
            variant="ghost"
            size="sm"
            className="h-7 text-xs gap-1 px-2"
            onClick={() => setExpanded(e => !e)}
          >
            {expanded ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
            <span className="hidden sm:inline">{expanded ? 'Recolher' : 'Ver detalhes'}</span>
            <span className="sm:hidden">{expanded ? 'Menos' : 'Ver'}</span>
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7"
            onClick={() => setDismissed(true)}
            aria-label="Dispensar"
          >
            <X className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      {expanded && (
        <div className="border-t border-primary/20 p-3 space-y-2 bg-background/50">
          {groups.map(group => (
            <div
              key={group.id}
              className="rounded-md border bg-card p-2.5 sm:p-3 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2 sm:gap-3"
            >
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <Badge variant="secondary" className="text-[10px] gap-1">
                    {group.tips.length} dicas
                  </Badge>
                  <Badge
                    variant="outline"
                    className={cn(
                      'text-[10px]',
                      group.confidence >= 0.85 && 'border-green-500/40 text-green-600 dark:text-green-400',
                      group.confidence >= 0.6 && group.confidence < 0.85 && 'border-amber-500/40 text-amber-600 dark:text-amber-400',
                      group.confidence < 0.6 && 'border-muted-foreground/40 text-muted-foreground'
                    )}
                  >
                    {Math.round(group.confidence * 100)}% match
                  </Badge>
                  <span className="text-[10px] text-muted-foreground">{group.reason}</span>
                  {group.tips[0]?.destination?.name && (
                    <span className="text-[10px] text-muted-foreground">
                      • {group.tips[0].destination.country?.flag_emoji} {group.tips[0].destination.name}
                    </span>
                  )}
                </div>
                <div className="space-y-0.5">
                  {group.tips.map(t => (
                    <div key={t.id} className="text-xs flex items-center gap-1.5">
                      <span className="text-muted-foreground">•</span>
                      <span className="line-clamp-1">{t.title}</span>
                    </div>
                  ))}
                </div>
              </div>
              <Button
                size="sm"
                variant="default"
                className="h-8 gap-1 text-xs flex-shrink-0 w-full sm:w-auto"
                onClick={() => onMergeGroup(group)}
              >
                <Merge className="h-3 w-3" /> Mesclar
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
