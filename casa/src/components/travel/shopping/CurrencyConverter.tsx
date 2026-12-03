import { useState, useMemo } from 'react';
import { RefreshCw, ArrowRightLeft, Info } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { useCurrencyConverter, useExchangeRates } from '@/hooks/travel/useCurrencyConversion';
import { CURRENCIES } from '@/types/shopping';

interface CurrencyConverterProps {
  defaultFromCurrency?: string;
  defaultToCurrency?: string;
  defaultAmount?: number;
}

export function CurrencyConverter({
  defaultFromCurrency = 'USD',
  defaultToCurrency = 'BRL',
  defaultAmount,
}: CurrencyConverterProps) {
  const [amount, setAmount] = useState<string>(defaultAmount?.toString() || '100');
  const [fromCurrency, setFromCurrency] = useState(defaultFromCurrency);
  const [toCurrency, setToCurrency] = useState(defaultToCurrency);
  
  const { convert, getRate } = useCurrencyConverter();
  const { data: rates } = useExchangeRates();

  const convertedAmount = useMemo(() => {
    const numAmount = parseFloat(amount);
    if (isNaN(numAmount)) return null;
    return convert(numAmount, fromCurrency, toCurrency);
  }, [amount, fromCurrency, toCurrency, convert]);

  const rate = useMemo(() => getRate(fromCurrency, toCurrency), [fromCurrency, toCurrency, getRate]);

  const getCurrencySymbol = (code: string) => CURRENCIES.find(c => c.code === code)?.symbol || code;
  const getCurrencyName = (code: string) => CURRENCIES.find(c => c.code === code)?.name || code;

  const swapCurrencies = () => {
    setFromCurrency(toCurrency);
    setToCurrency(fromCurrency);
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <ArrowRightLeft className="h-5 w-5" />
          Conversor de Moedas
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger><Info className="h-4 w-4 text-muted-foreground" /></TooltipTrigger>
              <TooltipContent><p>Taxas aproximadas para referência</p></TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-[1fr,auto,1fr] gap-2 items-end">
          <div className="space-y-1.5">
            <label className="text-xs text-muted-foreground">De</label>
            <Select value={fromCurrency} onValueChange={setFromCurrency}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {CURRENCIES.map(c => <SelectItem key={c.code} value={c.code}>{c.symbol} {c.code}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <Button variant="ghost" size="icon" onClick={swapCurrencies} className="mb-0.5">
            <RefreshCw className="h-4 w-4" />
          </Button>
          <div className="space-y-1.5">
            <label className="text-xs text-muted-foreground">Para</label>
            <Select value={toCurrency} onValueChange={setToCurrency}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {CURRENCIES.map(c => <SelectItem key={c.code} value={c.code}>{c.symbol} {c.code}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </div>
        <div className="space-y-1.5">
          <label className="text-xs text-muted-foreground">Valor</label>
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">{getCurrencySymbol(fromCurrency)}</span>
            <Input type="number" value={amount} onChange={(e) => setAmount(e.target.value)} className="pl-8" placeholder="0.00" />
          </div>
        </div>
        <div className="p-4 bg-muted rounded-lg text-center">
          {convertedAmount !== null ? (
            <>
              <p className="text-2xl font-bold">{getCurrencySymbol(toCurrency)} {convertedAmount.toFixed(2)}</p>
              <p className="text-xs text-muted-foreground mt-1">{getCurrencyName(toCurrency)}</p>
            </>
          ) : (
            <p className="text-muted-foreground">Digite um valor para converter</p>
          )}
        </div>
        {rate && (
          <div className="flex items-center justify-center gap-2">
            <Badge variant="outline" className="text-xs">1 {fromCurrency} = {rate.toFixed(4)} {toCurrency}</Badge>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
