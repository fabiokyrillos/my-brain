import { cn } from '@/lib/utils';
import type { TravelCategory } from '@/types/travel';

function isEmoji(str: string) {
  return /\p{Emoji_Presentation}|\p{Extended_Pictographic}/u.test(str);
}

interface CategoryChipProps { category: TravelCategory; size?: 'sm' | 'md'; onClick?: () => void; selected?: boolean; }

export function CategoryChip({ category, size = 'sm', onClick, selected }: CategoryChipProps) {
  const emoji = category.icon && isEmoji(category.icon) ? category.icon : null;
  return (
    <button type="button" onClick={onClick}
      className={cn('inline-flex items-center gap-1 rounded-full font-medium transition-all',
        size === 'sm' ? 'px-2 py-0.5 text-xs' : 'px-3 py-1 text-sm',
        onClick ? 'cursor-pointer hover:scale-105' : 'cursor-default',
        selected ? 'ring-2 ring-offset-2 ring-offset-background' : ''
      )}
      style={{ backgroundColor: `${category.color}20`, color: category.color }}>
      {emoji && <span className={size === 'sm' ? 'text-xs' : 'text-sm'}>{emoji}</span>}
      {category.name}
    </button>
  );
}
