import { cn } from '@/lib/utils';
import type { TipStatus } from '@/types/travel';
import { Heart, CheckCircle, XCircle } from 'lucide-react';

const statusConfig: Record<TipStatus, { label: string; icon: React.ComponentType<{ className?: string }>; color: string }> = {
  want_to_go: { label: 'Quero ir', icon: Heart, color: '#ec4899' },
  been_there: { label: 'Já fui', icon: CheckCircle, color: '#22c55e' },
  discarded: { label: 'Descartado', icon: XCircle, color: '#6b7280' },
};

export function StatusBadge({ status, size = 'sm' }: { status: TipStatus; size?: 'sm' | 'md' }) {
  const { label, icon: Icon, color } = statusConfig[status];
  return (
    <span className={cn('inline-flex items-center gap-1 rounded-full font-medium',
      size === 'sm' ? 'px-2 py-0.5 text-xs' : 'px-3 py-1 text-sm')}
      style={{ backgroundColor: `${color}20`, color }}>
      <Icon className={size === 'sm' ? 'h-3 w-3' : 'h-4 w-4'} />{label}
    </span>
  );
}
