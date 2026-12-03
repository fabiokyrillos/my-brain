import { cn } from '@/lib/utils';
import type { TipPriority } from '@/types/travel';
import { Flag } from 'lucide-react';

const priorityConfig: Record<TipPriority, { label: string; color: string }> = {
  low: { label: 'Baixa', color: '#22c55e' },
  medium: { label: 'Média', color: '#eab308' },
  high: { label: 'Alta', color: '#ef4444' },
};

export function PriorityBadge({ priority, size = 'sm' }: { priority: TipPriority; size?: 'sm' | 'md' }) {
  const { label, color } = priorityConfig[priority];
  return (
    <span className={cn('inline-flex items-center gap-1 rounded-full font-medium',
      size === 'sm' ? 'px-2 py-0.5 text-xs' : 'px-3 py-1 text-sm')}
      style={{ backgroundColor: `${color}20`, color }}>
      <Flag className={size === 'sm' ? 'h-3 w-3' : 'h-4 w-4'} />{label}
    </span>
  );
}
