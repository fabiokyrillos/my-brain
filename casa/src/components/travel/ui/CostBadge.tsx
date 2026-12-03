import { cn } from '@/lib/utils';
import type { TipCost } from '@/types/travel';
import { DollarSign } from 'lucide-react';

const costConfig: Record<TipCost, { label: string; color: string }> = {
  cheap: { label: 'Barato', color: '#22c55e' },
  medium: { label: 'Médio', color: '#eab308' },
  expensive: { label: 'Caro', color: '#ef4444' },
};

export function CostBadge({ cost, size = 'sm' }: { cost: TipCost; size?: 'sm' | 'md' }) {
  const { label, color } = costConfig[cost];
  return (
    <span className={cn('inline-flex items-center gap-0.5 rounded-full font-medium',
      size === 'sm' ? 'px-2 py-0.5 text-xs' : 'px-3 py-1 text-sm')}
      style={{ backgroundColor: `${color}20`, color }}>
      <DollarSign className={size === 'sm' ? 'h-3 w-3' : 'h-4 w-4'} />{label}
    </span>
  );
}
