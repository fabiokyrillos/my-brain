import { useMemo, useState } from 'react';
import { Store, ExternalLink, Calendar, ArrowUpDown, Trash2, Pencil } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { useCurrencyConverter } from '@/hooks/travel/useCurrencyConversion';
import { CURRENCIES } from '@/types/shopping';
import type { StorePrice, Store as StoreType } from '@/types/shopping';

interface PriceComparisonTableProps {
  prices: (StorePrice & { store: StoreType })[];
  baseCurrency?: string;
  onDeletePrice?: (priceId: string) => void;
  onEditPrice?: (price: StorePrice & { store: StoreType }) => void;
}

export function PriceComparisonTable({ 
  prices, 
  baseCurrency = 'USD',
  onDeletePrice,
  onEditPrice 
}: PriceComparisonTableProps) {
  const [normalizeToBaseCurrency, setNormalizeToBaseCurrency] = useState(false);
  const { convert } = useCurrencyConverter();

  const getCurrencySymbol = (code: string) => {
    return CURRENCIES.find(c => c.code === code)?.symbol || code;
  };

  const formatPrice = (price: number, currency: string) => {
    return `${getCurrencySymbol(currency)} ${price.toFixed(2)}`;
  };

  const normalizedPrices = useMemo(() => {
    return prices.map(price => {
      const originalPrice = Number(price.price);
      let normalizedPrice = originalPrice;
      
      if (normalizeToBaseCurrency && price.currency !== baseCurrency) {
        const converted = convert(originalPrice, price.currency, baseCurrency);
        normalizedPrice = converted ?? originalPrice;
      }
      
      return {
        ...price,
        originalPrice,
        normalizedPrice,
        displayCurrency: normalizeToBaseCurrency ? baseCurrency : price.currency,
      };
    }).sort((a, b) => a.normalizedPrice - b.normalizedPrice);
  }, [prices, normalizeToBaseCurrency, baseCurrency, convert]);

  const minPrice = normalizedPrices.length > 0 ? normalizedPrices[0].normalizedPrice : 0;

  if (!prices || prices.length === 0) return null;

  const hasMultipleCurrencies = new Set(prices.map(p => p.currency)).size > 1;

  return (
    <div className="space-y-4">
      {hasMultipleCurrencies && (
        <div className="flex items-center justify-end gap-2 p-2 bg-muted/50 rounded-lg">
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <div className="flex items-center gap-2">
                  <Switch
                    id="normalize-currency"
                    checked={normalizeToBaseCurrency}
                    onCheckedChange={setNormalizeToBaseCurrency}
                  />
                  <Label htmlFor="normalize-currency" className="text-sm cursor-pointer">
                    Converter para {baseCurrency}
                  </Label>
                </div>
              </TooltipTrigger>
              <TooltipContent>
                <p>Converte todos os preços para {baseCurrency} para facilitar a comparação</p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>
      )}

      <div className="overflow-x-auto rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Loja</TableHead>
              <TableHead className="text-right">
                <div className="flex items-center justify-end gap-1">
                  Preço
                  <ArrowUpDown className="h-3 w-3" />
                </div>
              </TableHead>
              {normalizeToBaseCurrency && hasMultipleCurrencies && (
                <TableHead className="text-right text-xs text-muted-foreground">Original</TableHead>
              )}
              <TableHead className="text-right">Diferença</TableHead>
              <TableHead className="text-right">%</TableHead>
              <TableHead className="text-center">Atualizado</TableHead>
              {(onDeletePrice || onEditPrice) && <TableHead className="w-20"></TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {normalizedPrices.map((price) => {
              const isCheapest = price.normalizedPrice === minPrice;
              const difference = price.normalizedPrice - minPrice;
              const diffPercent = minPrice > 0 ? ((price.normalizedPrice - minPrice) / minPrice) * 100 : 0;

              return (
                <TableRow key={price.id} className={isCheapest ? 'bg-green-50 dark:bg-green-950/20' : ''}>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      {price.store?.logo_url ? (
                        <img src={price.store.logo_url} alt="" className="w-6 h-6 rounded object-cover" />
                      ) : (
                        <Store className="h-5 w-5 text-muted-foreground" />
                      )}
                      <span className="font-medium">{price.store?.store_name}</span>
                      {isCheapest && (
                        <Badge className="bg-green-600 hover:bg-green-700 text-xs">Menor preço</Badge>
                      )}
                      {price.link && (
                        <a href={price.link} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()} className="text-primary hover:underline">
                          <ExternalLink className="h-4 w-4" />
                        </a>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="text-right font-semibold">
                    {formatPrice(price.normalizedPrice, price.displayCurrency)}
                  </TableCell>
                  {normalizeToBaseCurrency && hasMultipleCurrencies && (
                    <TableCell className="text-right text-xs text-muted-foreground">
                      {price.currency !== baseCurrency && formatPrice(price.originalPrice, price.currency)}
                    </TableCell>
                  )}
                  <TableCell className="text-right">
                    {difference > 0.01 ? (
                      <span className="text-destructive">+{formatPrice(difference, price.displayCurrency)}</span>
                    ) : (
                      <span className="text-green-600">-</span>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    {diffPercent > 0.1 ? (
                      <span className="text-destructive">+{diffPercent.toFixed(1)}%</span>
                    ) : (
                      <span className="text-green-600">-</span>
                    )}
                  </TableCell>
                  <TableCell className="text-center text-sm text-muted-foreground">
                    {price.last_checked_date ? (
                      <div className="flex items-center justify-center gap-1">
                        <Calendar className="h-3.5 w-3.5" />
                        {new Date(price.last_checked_date).toLocaleDateString('pt-BR')}
                      </div>
                    ) : '-'}
                  </TableCell>
                  {(onDeletePrice || onEditPrice) && (
                    <TableCell>
                      <div className="flex gap-1">
                        {onEditPrice && (
                          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => onEditPrice(price)}>
                            <Pencil className="h-4 w-4" />
                          </Button>
                        )}
                        {onDeletePrice && (
                          <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:text-destructive" onClick={() => onDeletePrice(price.id)}>
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  )}
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
