import { useMemo } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { TrendingUp, History } from 'lucide-react';
import { useProductPriceHistory } from '@/hooks/travel/usePriceHistory';
import { CURRENCIES } from '@/types/shopping';

interface PriceHistoryChartProps {
  shoppingItemId: string;
  destinationId: string;
}

const CHART_COLORS = [
  'hsl(var(--primary))',
  'hsl(var(--secondary))',
  'hsl(var(--accent))',
  '#10b981',
  '#f59e0b',
  '#ef4444',
  '#8b5cf6',
  '#ec4899',
];

export function PriceHistoryChart({ shoppingItemId, destinationId }: PriceHistoryChartProps) {
  const { data: historyData, isLoading } = useProductPriceHistory(shoppingItemId, destinationId);

  const chartData = useMemo(() => {
    if (!historyData?.entries || historyData.entries.length === 0) return [];

    const dateMap = new Map<string, Record<string, number>>();
    historyData.entries.forEach(entry => {
      const date = new Date(entry.recorded_at).toLocaleDateString('pt-BR');
      const storeName = entry.store?.store_name || 'Desconhecida';
      if (!dateMap.has(date)) dateMap.set(date, {});
      dateMap.get(date)![storeName] = Number(entry.price);
    });

    return Array.from(dateMap.entries()).map(([date, prices]) => ({ date, ...prices }));
  }, [historyData]);

  const storeNames = useMemo(() => {
    if (!historyData?.entries) return [];
    const names = new Set<string>();
    historyData.entries.forEach(entry => names.add(entry.store?.store_name || 'Desconhecida'));
    return Array.from(names);
  }, [historyData]);

  const getCurrencySymbol = (code: string) => CURRENCIES.find(c => c.code === code)?.symbol || code;

  if (isLoading) {
    return <Card><CardHeader><Skeleton className="h-6 w-48" /></CardHeader><CardContent><Skeleton className="h-64 w-full" /></CardContent></Card>;
  }

  if (!chartData || chartData.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base"><History className="h-5 w-5" />Histórico de Preços</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8 text-muted-foreground">
            <TrendingUp className="h-12 w-12 mx-auto mb-4 opacity-50" />
            <p>Nenhum histórico de preços disponível ainda.</p>
            <p className="text-sm mt-1">Os preços serão registrados conforme você adicionar ou atualizar valores.</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  const currency = historyData?.entries[0]?.currency || 'USD';

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base"><TrendingUp className="h-5 w-5" />Histórico de Preços</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="h-64 sm:h-80">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData} margin={{ top: 5, right: 20, left: 10, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
              <XAxis dataKey="date" tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 12 }} tickFormatter={(value) => `${getCurrencySymbol(currency)}${value}`} />
              <Tooltip
                formatter={(value: number) => [`${getCurrencySymbol(currency)} ${value.toFixed(2)}`, '']}
                labelFormatter={(label) => `Data: ${label}`}
                contentStyle={{ backgroundColor: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: '8px' }}
              />
              <Legend />
              {storeNames.map((store, index) => (
                <Line key={store} type="monotone" dataKey={store} stroke={CHART_COLORS[index % CHART_COLORS.length]} strokeWidth={2} dot={{ r: 4 }} activeDot={{ r: 6 }} />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}
