import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Search, ArrowUpDown } from 'lucide-react';

export type SortOption = 'date_desc' | 'date_asc' | 'priority_high' | 'priority_low' | 'cost_high' | 'cost_low';

export function TipsSearchSort({ search, onSearchChange, sort, onSortChange }: {
  search: string; onSearchChange: (v: string) => void; sort: SortOption; onSortChange: (v: SortOption) => void;
}) {
  return (
    <div className="flex flex-col sm:flex-row gap-3 mb-4">
      <div className="relative flex-1">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input type="text" placeholder="Buscar dicas..." value={search} onChange={(e) => onSearchChange(e.target.value)} className="pl-10 h-10" />
      </div>
      <div className="w-full sm:w-56">
        <Select value={sort} onValueChange={(v) => onSortChange(v as SortOption)}>
          <SelectTrigger className="h-10 bg-background"><ArrowUpDown className="h-4 w-4 mr-2 text-muted-foreground" /><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="date_desc">📅 Mais recentes</SelectItem>
            <SelectItem value="date_asc">📅 Mais antigos</SelectItem>
            <SelectItem value="priority_high">⬆️ Maior prioridade</SelectItem>
            <SelectItem value="priority_low">⬇️ Menor prioridade</SelectItem>
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}
