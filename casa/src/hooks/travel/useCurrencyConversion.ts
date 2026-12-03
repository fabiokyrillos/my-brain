import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

interface ExchangeRate {
  from_currency: string;
  to_currency: string;
  rate: number;
}

export function useExchangeRates() {
  return useQuery({
    queryKey: ['exchange-rates'],
    queryFn: async () => {
      const { data, error } = await supabase.from('exchange_rates').select('*');
      if (error) throw error;
      return data as ExchangeRate[];
    },
    staleTime: 1000 * 60 * 60,
  });
}

export function useCurrencyConverter() {
  const { data: rates } = useExchangeRates();

  const convert = (amount: number, fromCurrency: string, toCurrency: string): number | null => {
    if (fromCurrency === toCurrency) return amount;
    if (!rates) return null;
    const directRate = rates.find(r => r.from_currency === fromCurrency && r.to_currency === toCurrency);
    if (directRate) return amount * directRate.rate;
    const toUsd = rates.find(r => r.from_currency === fromCurrency && r.to_currency === 'USD');
    const fromUsd = rates.find(r => r.from_currency === 'USD' && r.to_currency === toCurrency);
    if (toUsd && fromUsd) return amount * toUsd.rate * fromUsd.rate;
    return null;
  };

  const getRate = (fromCurrency: string, toCurrency: string): number | null => {
    if (fromCurrency === toCurrency) return 1;
    if (!rates) return null;
    const directRate = rates.find(r => r.from_currency === fromCurrency && r.to_currency === toCurrency);
    if (directRate) return directRate.rate;
    const toUsd = rates.find(r => r.from_currency === fromCurrency && r.to_currency === 'USD');
    const fromUsd = rates.find(r => r.from_currency === 'USD' && r.to_currency === toCurrency);
    if (toUsd && fromUsd) return toUsd.rate * fromUsd.rate;
    return null;
  };

  return { convert, getRate, rates };
}
