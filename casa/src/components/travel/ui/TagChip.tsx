import { cn } from '@/lib/utils';
import type { TravelTag } from '@/types/travel';
import { X } from 'lucide-react';

interface TagChipProps { tag: TravelTag; size?: 'sm' | 'md'; onRemove?: () => void; onClick?: () => void; selected?: boolean; }

export function TagChip({ tag, size = 'sm', onRemove, onClick, selected }: TagChipProps) {
  return (
    <span onClick={onClick}
      className={cn('inline-flex items-center gap-1 rounded-md font-medium transition-all',
        size === 'sm' ? 'px-2 py-0.5 text-xs' : 'px-3 py-1 text-sm',
        onClick ? 'cursor-pointer hover:scale-105' : '',
        selected ? 'ring-2 ring-offset-1 ring-offset-background' : ''
      )}
      style={{ backgroundColor: `${tag.color}20`, color: tag.color }}>
      #{tag.name}
      {onRemove && (
        <button onClick={(e) => { e.stopPropagation(); onRemove(); }} className="hover:bg-white/20 rounded-full p-0.5">
          <X className="h-3 w-3" />
        </button>
      )}
    </span>
  );
}
