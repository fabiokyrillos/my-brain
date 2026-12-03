import { useState } from 'react';
import { useParams, useSearchParams, Link, useNavigate } from 'react-router-dom';
import { ChevronLeft, Plus, Package, TrendingDown, Pencil, Trash2, MoreVertical } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useStorePrices, useDeleteStorePrice, useDeleteShoppingItem } from '@/hooks/travel/useShopping';
import { useDestinations } from '@/hooks/travel/useDestinations';
import { AddPriceDialog } from '@/components/travel/shopping/AddPriceDialog';
import { EditShoppingItemDialog } from '@/components/travel/shopping/EditShoppingItemDialog';
import { EditPriceDialog } from '@/components/travel/shopping/EditPriceDialog';
import { PriceComparisonTable } from '@/components/travel/shopping/PriceComparisonTable';
import { PriceHistoryChart } from '@/components/travel/shopping/PriceHistoryChart';
import { CurrencyConverter } from '@/components/travel/shopping/CurrencyConverter';
import { SHOPPING_PRIORITIES } from '@/types/shopping';
import type { ShoppingItem, StorePrice, Store } from '@/types/shopping';

export default function ShoppingProduct() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedDestination = searchParams.get('destino') || '';
  const [showAddPrice, setShowAddPrice] = useState(false);
  const [showEditProduct, setShowEditProduct] = useState(false);
  const [showDeleteProduct, setShowDeleteProduct] = useState(false);
  const [priceToDelete, setPriceToDelete] = useState<string | null>(null);
  const [priceToEdit, setPriceToEdit] = useState<(StorePrice & { store: Store }) | null>(null);

  const { data: destinations } = useDestinations();
  const activeDestinations = destinations?.filter(d => d.is_active) || [];

  const { data: product, isLoading: loadingProduct } = useQuery({
    queryKey: ['shopping-item', id],
    queryFn: async () => {
      const { data, error } = await supabase.from('shopping_items').select('*').eq('id', id).single();
      if (error) throw error;
      return data as ShoppingItem;
    },
    enabled: !!id,
  });

  const { data: prices, isLoading: loadingPrices } = useStorePrices(id || '', selectedDestination);
  const deletePrice = useDeleteStorePrice();
  const deleteProduct = useDeleteShoppingItem();

  const selectedDest = activeDestinations.find(d => d.id === selectedDestination);
  const baseCurrency = selectedDest?.default_currency || 'USD';

  const handleDestinationChange = (destId: string) => setSearchParams({ destino: destId });

  const handleDeleteProduct = async () => {
    if (!id) return;
    await deleteProduct.mutateAsync(id);
    navigate(`/viagens/compras`);
  };

  if (loadingProduct) {
    return <div className="flex-1 p-4 md:p-6 space-y-4"><Skeleton className="h-8 w-48" /><Skeleton className="h-64" /></div>;
  }

  if (!product) {
    return (
      <div className="flex-1 p-4 md:p-6 text-center py-12">
        <p className="text-muted-foreground">Produto não encontrado</p>
        <Link to="/viagens/compras"><Button variant="link">Voltar para Compras</Button></Link>
      </div>
    );
  }

  return (
    <div className="flex-1 p-4 md:p-6 pb-24 md:pb-6 overflow-x-hidden overflow-y-auto">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex items-start gap-4">
          <Link to="/viagens/compras">
            <Button variant="ghost" size="icon"><ChevronLeft className="h-5 w-5" /></Button>
          </Link>
          <div className="flex-1">
            <div className="flex flex-col sm:flex-row sm:items-start gap-4">
              {product.image_url ? (
                <img src={product.image_url} alt={product.product_name} className="w-24 h-24 object-cover rounded-lg bg-muted" />
              ) : (
                <div className="w-24 h-24 rounded-lg bg-muted flex items-center justify-center"><Package className="h-10 w-10 text-muted-foreground/50" /></div>
              )}
              <div className="flex-1">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h1 className="text-2xl font-bold text-foreground">{product.product_name}</h1>
                    <div className="flex flex-wrap gap-2 mt-1">
                      {product.category && <Badge variant="secondary">{product.category}</Badge>}
                      {product.priority && (
                        <Badge variant="outline">
                          {SHOPPING_PRIORITIES.find(p => p.value === product.priority)?.emoji}{' '}
                          {SHOPPING_PRIORITIES.find(p => p.value === product.priority)?.label}
                        </Badge>
                      )}
                    </div>
                    {product.notes && <p className="text-muted-foreground mt-2 text-sm">{product.notes}</p>}
                  </div>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild><Button variant="ghost" size="icon"><MoreVertical className="h-5 w-5" /></Button></DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onClick={() => setShowEditProduct(true)}><Pencil className="h-4 w-4 mr-2" />Editar Produto</DropdownMenuItem>
                      <DropdownMenuItem onClick={() => setShowDeleteProduct(true)} className="text-destructive focus:text-destructive"><Trash2 className="h-4 w-4 mr-2" />Excluir Produto</DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Destination Selector */}
        <Card>
          <CardContent className="pt-4">
            <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
              <div className="space-y-1.5 flex-1 max-w-xs">
                <label className="text-sm font-medium">Comparar preços em:</label>
                <Select value={selectedDestination} onValueChange={handleDestinationChange}>
                  <SelectTrigger><SelectValue placeholder="Selecione um destino" /></SelectTrigger>
                  <SelectContent>
                    {activeDestinations.map(dest => (
                      <SelectItem key={dest.id} value={dest.id}>{dest.country?.flag_emoji} {dest.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              {selectedDestination && (
                <Button onClick={() => setShowAddPrice(true)}><Plus className="h-4 w-4 mr-2" />Adicionar Preço</Button>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Price Comparison */}
        {selectedDestination && (
          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2"><TrendingDown className="h-5 w-5" />Comparação de Preços</CardTitle></CardHeader>
            <CardContent>
              {loadingPrices ? (
                <div className="space-y-2">{[1, 2, 3].map(i => <Skeleton key={i} className="h-12" />)}</div>
              ) : !prices || prices.length === 0 ? (
                <div className="text-center py-8">
                  <Package className="h-12 w-12 text-muted-foreground/50 mx-auto mb-4" />
                  <p className="text-muted-foreground mb-4">Nenhum preço cadastrado para este destino</p>
                  <Button onClick={() => setShowAddPrice(true)}><Plus className="h-4 w-4 mr-2" />Adicionar Primeiro Preço</Button>
                </div>
              ) : (
                <PriceComparisonTable prices={prices} baseCurrency={baseCurrency} onDeletePrice={setPriceToDelete} onEditPrice={setPriceToEdit} />
              )}
            </CardContent>
          </Card>
        )}

        {/* Price History */}
        {selectedDestination && prices && prices.length > 0 && (
          <PriceHistoryChart shoppingItemId={id!} destinationId={selectedDestination} />
        )}

        {/* Currency Converter */}
        {selectedDestination && <CurrencyConverter defaultFromCurrency={baseCurrency} defaultToCurrency="BRL" />}

        {/* Dialogs */}
        <AddPriceDialog open={showAddPrice} onOpenChange={setShowAddPrice} shoppingItemId={id!} destinationId={selectedDestination} />
        {product && <EditShoppingItemDialog open={showEditProduct} onOpenChange={setShowEditProduct} item={product} />}
        <EditPriceDialog open={!!priceToEdit} onOpenChange={(open) => !open && setPriceToEdit(null)} price={priceToEdit} />

        <AlertDialog open={!!priceToDelete} onOpenChange={() => setPriceToDelete(null)}>
          <AlertDialogContent>
            <AlertDialogHeader><AlertDialogTitle>Remover preço?</AlertDialogTitle><AlertDialogDescription>Esta ação não pode ser desfeita.</AlertDialogDescription></AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancelar</AlertDialogCancel>
              <AlertDialogAction onClick={() => { if (priceToDelete) { deletePrice.mutate(priceToDelete); setPriceToDelete(null); } }} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Remover</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        <AlertDialog open={showDeleteProduct} onOpenChange={setShowDeleteProduct}>
          <AlertDialogContent>
            <AlertDialogHeader><AlertDialogTitle>Excluir produto?</AlertDialogTitle><AlertDialogDescription>O produto e todos os seus preços serão removidos permanentemente.</AlertDialogDescription></AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancelar</AlertDialogCancel>
              <AlertDialogAction onClick={handleDeleteProduct} disabled={deleteProduct.isPending} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">{deleteProduct.isPending ? 'Excluindo...' : 'Excluir'}</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </div>
  );
}
