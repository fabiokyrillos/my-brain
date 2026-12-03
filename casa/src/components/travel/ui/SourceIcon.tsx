import type { TipSource } from '@/types/travel';
import { Instagram, Youtube, Globe, Video } from 'lucide-react';
import { cn } from '@/lib/utils';

const sourceConfig: Record<TipSource, { icon: any; color: string; label: string }> = {
  instagram: { icon: Instagram, color: '#E4405F', label: 'Instagram' },
  youtube: { icon: Youtube, color: '#FF0000', label: 'YouTube' },
  tiktok: { icon: Video, color: '#000000', label: 'TikTok' },
  website: { icon: Globe, color: '#3B82F6', label: 'Site' },
  other: { icon: Globe, color: '#6B7280', label: 'Outro' },
};

export function SourceIcon({ source, className }: { source: TipSource; className?: string }) {
  const { icon: Icon, color, label } = sourceConfig[source];
  return (
    <span className={cn('inline-flex items-center gap-1', className)} title={label}>
      <Icon className="h-4 w-4" color={color} />
    </span>
  );
}
