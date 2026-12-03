import { useState } from 'react';
import { useParams, useSearchParams, Link } from 'react-router-dom';
import { ChevronLeft, Store, Package, ExternalLink, TrendingDown, TrendingUp, Minus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useStoreProducts } from '@/hooks/travel/useShopping';
import { useDestinations } from '@/hooks/travel/useDestinations';
import { CURRENCIES } from '@/types/shopping';
import type { Store as StoreType } from '@/types/shopping';

export default function ShoppingStore() {
  const { id } = useParams<{ id: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedDestination = searchParams.get('destino') || '';
  const [sortBy, setSortBy] = useState<'savings' | 'price' | 'category'>('savings');

  const { data: destinations } = useDestinations();
  const activeDestinations = destinations?.filter(d => d.is_active) || [];

  const { data: store, isLoading: loadingStore } = useQuery({
    queryKey: ['store', id],
    queryFn: async () => {
      const { data, error } = await supabase.from('stores').select('*').eq('id', id).single();
      if (error) throw error;
      return data as StoreType;
    },
    enabled: !!id,
  });

  const { data: products, isLoading: loadingProducts } = useStoreProducts(id || '', selectedDestination);

  const getCurrencySymbol = (code: string) => CURRENCIES.find(c => c.code === code)?.symbol || code;
  const formatPrice = (price: number, currency: string) => `${getCurrencySymbol(currency)} ${price.toFixed(2)}`;
  const handleDestinationChange = (destId: string) => setSearchParams({ destino: destId });

  const sortedProducts = [...(products || [])].sort((a, b) => {
    switch (sortBy) {
      case 'savings': return a.savings - b.savings;
      case 'price': return Number(a.price) - Number(b.price);
      case 'category': return (a.shopping_item?.category || '').localeCompare(b.shopping_item?.category || '');
      default: return 0;
    }
  });

  const cheapestCount = products?.filter(p => p.is_cheapest).length || 0;
  const competitiveCount = products?.filter(p => !p.is_cheapest && p.savings < Number(p.price) * 0.1).length || 0;
  const expensiveCount = products?.filter(p => !p.is_cheapest && p.savings >= Number(p.price) * 0.1).length || 0;

  if (loadingStore) return <div className="flex-1 p-4 md:p-6 space-y-4"><Skeleton className="h-8 w-48" /><Skeleton className="h-64" /></div>;

  if (!store) return (
    <div className="flex-1 p-4 md:p-6 text-center py-12">
      <p className="text-muted-foreground">Loja não encontrada</p>
      <Link to="/viagens/compras"><Button variant="link">Voltar para Compras</Button></Link>
    </div>
  );

  return (
    <div className="flex-1 p-4 md:p-6 pb-24 md:pb-6 overflow-x-hidden overflow-y-auto">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex items-start gap-4">
          <Link to="/viagens/compras"><Button variant="ghost" size="icon"><ChevronLeft className="h-5 w-5" /></Button></Link>
          <div className="flex-1">
            <div className="flex items-center gap-4">
              {store.logo_url ? (
                <img src={store.logo_url} alt={store.store_name} className="w-16 h-16 object-contain rounded-lg bg-muted p-2" />
              ) : (
                <div className="w-16 h-16 rounded-lg bg-muted flex items-center justify-center"><Store className="h-8 w-8 text-muted-foreground/50" /></div>
              )}
              <div>
                <h1 className="text-2xl font-bold text-foreground">{store.store_name}</h1>
                {store.website_url && (
                  <a href={store.website_url} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline flex items-center gap-1 text-sm">
                    Visitar site <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
                {store.notes && <p className="text-muted-foreground mt-1 text-sm">{store.notes}</p>}
              </div>
            </div>
          </div>
        </div>

        <Card>
          <CardContent className="pt-4">
            <div className="space-y-1.5 max-w-xs">
              <label className="text-sm font-medium">Ver produtos em:</label>
              <Select value={selectedDestination} onValueChange={handleDestinationChange}>
                <SelectTrigger><SelectValue placeholder="Selecione um destino" /></SelectTrigger>
                <SelectContent>
                  {activeDestinations.map(dest => (
                    <SelectItem key={dest.id} value={dest.id}>{dest.country?.flag_emoji} {dest.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        {selectedDestination && products && products.length > 0 && (
          <div className="grid grid-cols-3 gap-4">
            <Card className="bg-green-50 dark:bg-green-950/20 border-green-200 dark:border-green-900">
              <CardContent className="pt-4 text-center">
                <TrendingDown className="h-6 w-6 text-green-600 mx-auto mb-2" />
                <p className="text-2xl font-bold text-green-600">{cheapestCount}</p>
                <p className="text-xs text-green-600/80">Melhor preço</p>
              </CardContent>
            </Card>
            <Card className="bg-yellow-50 dark:bg-yellow-950/20 border-yellow-200 dark:border-yellow-900">
              <CardContent className="pt-4 text-center">
                <Minus className="h-6 w-6 text-yellow-600 mx-auto mb-2" />
                <p className="text-2xl font-bold text-yellow-600">{competitiveCount}</p>
                <p className="text-xs text-yellow-600/80">Competitivo</p>
              </CardContent>
            </Card>
            <Card className="bg-red-50 dark:bg-red-950/20 border-red-200 dark:border-red-900">
              <CardContent className="pt-4 text-center">
                <TrendingUp className="h-6 w-6 text-red-600 mx-auto mb-2" />
                <p className="text-2xl font-bold text-red-600">{expensiveCount}</p>
                <p className="text-xs text-red-600/80">Mais caro</p>
              </CardContent>
            </Card>
          </div>
        )}

        {selectedDestination && (
          <Card>
            <CardHeader>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <CardTitle className="flex items-center gap-2"><Package className="h-5 w-5" />Produtos nesta loja</CardTitle>
                <Select value={sortBy} onValueChange={(v: any) => setSortBy(v)}>
                  <SelectTrigger className="w-[180px]"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="savings">Ordenar por economia</SelectItem>
                    <SelectItem value="price">Ordenar por preço</SelectItem>
                    <SelectItem value="category">Ordenar por categoria</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </CardHeader>
            <CardContent>
              {loadingProducts ? (
                <div className="space-y-2">{[1, 2, 3].map(i => <Skeleton key={i} className="h-16" />)}</div>
              ) : !products || products.length === 0 ? (
                <div className="text-center py-8">
                  <Package className="h-12 w-12 text-muted-foreground/50 mx-auto mb-4" />
                  <p className="text-muted-foreground">Nenhum produto desta loja neste destino</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {sortedProducts.map(product => {
                    const priceValue = Number(product.price);
                    const isCompetitive = !product.is_cheapest && product.savings < priceValue * 0.1;
                    return (
                      <Link key={product.id} to={`/viagens/compras/produto/${product.shopping_item_id}?destino=${selectedDestination}`} className="block">
                        <div className={`flex items-center gap-4 p-4 rounded-lg border transition-colors hover:bg-accent ${product.is_cheapest ? 'bg-green-50 dark:bg-green-950/20 border-green-200 dark:border-green-900' : ''} ${!product.is_cheapest && product.savings >= priceValue * 0.1 ? 'bg-red-50/50 dark:bg-red-950/10 border-red-200 dark:border-red-900' : ''}`}>
                          {product.shopping_item?.image_url ? (
                            <img src={product.shopping_item.image_url} alt="" className="w-12 h-12 object-cover rounded-lg bg-muted" />
                          ) : (
                            <div className="w-12 h-12 rounded-lg bg-muted flex items-center justify-center"><Package className="h-5 w-5 text-muted-foreground/50" /></div>
                          )}
                          <div className="flex-1 min-w-0">
                            <p className="font-medium truncate">{product.shopping_item?.product_name}</p>
                            {product.shopping_item?.category && <Badge variant="secondary" className="text-xs mt-1">{product.shopping_item.category}</Badge>}
                          </div>
                          <div className="text-right">
                            <p className="font-semibold">{formatPrice(priceValue, product.currency)}</p>
                            {product.is_cheapest ? (
                              <Badge className="bg-green-600 hover:bg-green-700 text-xs">Menor preço</Badge>
                            ) : (
                              <p className={`text-xs ${isCompetitive ? 'text-yellow-600' : 'text-destructive'}`}>+{formatPrice(product.savings, product.currency)}</p>
                            )}
                          </div>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
