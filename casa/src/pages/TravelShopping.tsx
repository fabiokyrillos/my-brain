import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useShoppingItems, useShoppingItemsWithPrices, useStores, useCreateShoppingItem, useCreateStore } from '@/hooks/travel/useShopping';
import { useDestinations } from '@/hooks/travel/useDestinations';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Plus, Search, ShoppingBag, Store, Loader2, Package, ClipboardList, TrendingDown, Filter, ExternalLink } from 'lucide-react';
import { toast } from 'sonner';
import { SHOPPING_CATEGORIES, CURRENCIES } from '@/types/shopping';
import { ShoppingListsTab } from '@/components/travel/shopping/ShoppingListsTab';

const TravelShopping = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = searchParams.get('tab') || 'produtos';
  const initialDestination = searchParams.get('destino') || '';

  const [activeTab, setActiveTab] = useState(initialTab);
  const [selectedDestination, setSelectedDestination] = useState(initialDestination);
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [search, setSearch] = useState('');
  const [showNewItem, setShowNewItem] = useState(false);
  const [showNewStore, setShowNewStore] = useState(false);
  const [newItemName, setNewItemName] = useState('');
  const [newItemCategory, setNewItemCategory] = useState('');
  const [newItemNotes, setNewItemNotes] = useState('');
  const [newStoreName, setNewStoreName] = useState('');
  const [newStoreUrl, setNewStoreUrl] = useState('');

  const { data: destinations } = useDestinations();
  const { data: stores, isLoading: loadingStores } = useStores();
  const { data: itemsWithPrices, isLoading: loadingItems } = useShoppingItemsWithPrices(selectedDestination);
  const { data: allItems } = useShoppingItems();
  const createItem = useCreateShoppingItem();
  const createStore = useCreateStore();

  const activeDestinations = destinations?.filter(d => d.is_active) || [];

  const filteredItems = itemsWithPrices?.filter(i => {
    if (search && !i.product_name.toLowerCase().includes(search.toLowerCase())) return false;
    if (selectedCategory !== 'all' && i.category !== selectedCategory) return false;
    return true;
  }) || [];

  const getCurrencySymbol = (code: string) => CURRENCIES.find(c => c.code === code)?.symbol || code;
  const formatPrice = (price: number, currency: string) => `${getCurrencySymbol(currency)} ${price.toFixed(2)}`;

  const handleTabChange = (tab: string) => {
    setActiveTab(tab);
    const params = new URLSearchParams(searchParams);
    params.set('tab', tab);
    setSearchParams(params);
  };

  const handleCreateItem = async () => {
    if (!newItemName.trim()) return;
    try {
      await createItem.mutateAsync({ product_name: newItemName.trim(), category: newItemCategory || undefined, notes: newItemNotes || undefined, destination_ids: selectedDestination ? [selectedDestination] : [] });
      setShowNewItem(false); setNewItemName(''); setNewItemCategory(''); setNewItemNotes('');
    } catch { toast.error('Erro ao criar produto'); }
  };

  const handleCreateStore = async () => {
    if (!newStoreName.trim()) return;
    try {
      await createStore.mutateAsync({ store_name: newStoreName.trim(), website_url: newStoreUrl || undefined });
      setShowNewStore(false); setNewStoreName(''); setNewStoreUrl('');
    } catch { toast.error('Erro ao criar loja'); }
  };

  return (
    <div className="flex-1 p-4 md:p-6 pb-24 md:pb-6 overflow-x-hidden overflow-y-auto">
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-foreground flex items-center gap-2"><ShoppingBag className="h-6 w-6 text-primary" />Compras de Viagem</h1>
            <p className="text-muted-foreground text-sm mt-1">Compare preços e planeje suas compras</p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => setShowNewStore(true)}><Store className="h-4 w-4 mr-2" />Nova Loja</Button>
            <Button size="sm" onClick={() => setShowNewItem(true)}><Plus className="h-4 w-4 mr-2" />Novo Produto</Button>
          </div>
        </div>

        <Tabs value={activeTab} onValueChange={handleTabChange}>
          <TabsList className="w-full grid grid-cols-3">
            <TabsTrigger value="produtos" className="gap-1"><Package className="h-4 w-4" />Produtos</TabsTrigger>
            <TabsTrigger value="lojas" className="gap-1"><Store className="h-4 w-4" />Lojas</TabsTrigger>
            <TabsTrigger value="listas" className="gap-1"><ClipboardList className="h-4 w-4" />Listas</TabsTrigger>
          </TabsList>

          <TabsContent value="produtos" className="space-y-4 mt-4">
            <Card>
              <CardContent className="pt-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-sm font-medium text-muted-foreground">Destino</label>
                    <Select value={selectedDestination} onValueChange={setSelectedDestination}>
                      <SelectTrigger><SelectValue placeholder="Selecione um destino" /></SelectTrigger>
                      <SelectContent>
                        {activeDestinations.map(dest => <SelectItem key={dest.id} value={dest.id}>{dest.country?.flag_emoji} {dest.name}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-sm font-medium text-muted-foreground">Categoria</label>
                    <Select value={selectedCategory} onValueChange={setSelectedCategory}>
                      <SelectTrigger><SelectValue placeholder="Todas" /></SelectTrigger>
                      <SelectContent><SelectItem value="all">Todas</SelectItem>{SHOPPING_CATEGORIES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-sm font-medium text-muted-foreground">Buscar</label>
                    <div className="relative"><Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" /><Input placeholder="Buscar produtos..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" /></div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {!selectedDestination ? (
              <div className="text-center py-12 text-muted-foreground"><Filter className="h-12 w-12 mx-auto mb-3 opacity-30" /><p className="text-lg font-medium">Selecione um destino</p><p className="text-sm">Escolha um destino para ver produtos e comparar preços</p></div>
            ) : loadingItems ? (
              <div className="flex justify-center py-12"><Loader2 className="h-8 w-8 animate-spin text-muted-foreground" /></div>
            ) : filteredItems.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredItems.map(item => (
                  <Link key={item.id} to={`/viagens/compras/produto/${item.id}?destino=${selectedDestination}`}>
                    <Card className="h-full hover:shadow-md transition-shadow cursor-pointer">
                      <CardContent className="pt-4">
                        <div className="flex gap-4">
                          {item.image_url ? <img src={item.image_url} alt={item.product_name} className="w-20 h-20 object-cover rounded-lg bg-muted" /> : <div className="w-20 h-20 rounded-lg bg-muted flex items-center justify-center"><Package className="h-8 w-8 text-muted-foreground/50" /></div>}
                          <div className="flex-1 min-w-0">
                            <h3 className="font-semibold truncate">{item.product_name}</h3>
                            {item.category && <Badge variant="secondary" className="mt-1 text-xs">{item.category}</Badge>}
                            {item.min_price !== undefined && item.best_store && (
                              <div className="mt-2 space-y-1">
                                <Badge className="bg-green-600 hover:bg-green-700">{formatPrice(item.min_price, item.prices[0]?.currency || 'USD')}</Badge>
                                <p className="text-xs text-muted-foreground">Melhor: {item.best_store.store_name}</p>
                              </div>
                            )}
                            {item.savings !== undefined && item.savings > 0 && (
                              <div className="mt-2 flex items-center gap-1 text-green-600"><TrendingDown className="h-3.5 w-3.5" /><span className="text-xs font-medium">Economia de até {item.savings_percent?.toFixed(0)}%</span></div>
                            )}
                            {item.prices.length === 0 && <p className="text-xs text-muted-foreground mt-2">Sem preços cadastrados</p>}
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  </Link>
                ))}
              </div>
            ) : (
              <div className="text-center py-12 text-muted-foreground"><Package className="h-12 w-12 mx-auto mb-3 opacity-30" /><p className="text-lg font-medium">Nenhum produto</p><p className="text-sm">Adicione produtos para comparar preços</p></div>
            )}

            {selectedDestination && stores && stores.length > 0 && (
              <Card>
                <CardContent className="pt-4">
                  <h3 className="font-semibold mb-3 flex items-center gap-2"><Store className="h-4 w-4" />Lojas</h3>
                  <div className="flex flex-wrap gap-2">
                    {stores.map(store => (
                      <Link key={store.id} to={`/viagens/compras/loja/${store.id}?destino=${selectedDestination}`}>
                        <Badge variant="outline" className="cursor-pointer hover:bg-accent py-2 px-3">
                          {store.logo_url ? <img src={store.logo_url} alt="" className="w-4 h-4 mr-2 rounded" /> : <Store className="h-4 w-4 mr-2" />}
                          {store.store_name}
                          {store.website_url && <ExternalLink className="h-3 w-3 ml-2 opacity-50" />}
                        </Badge>
                      </Link>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}
          </TabsContent>

          <TabsContent value="lojas" className="space-y-4 mt-4">
            <div className="flex justify-end"><Button onClick={() => setShowNewStore(true)} className="gap-2"><Plus className="h-4 w-4" />Loja</Button></div>
            {loadingStores ? <div className="flex justify-center py-12"><Loader2 className="h-8 w-8 animate-spin text-muted-foreground" /></div> : stores && stores.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {stores.map(store => (
                  <Card key={store.id} className="p-4 hover:shadow-md transition-shadow">
                    <div className="flex items-center gap-3">
                      {store.logo_url ? <img src={store.logo_url} alt={store.store_name} className="w-10 h-10 rounded-lg object-cover" /> : <div className="w-10 h-10 rounded-lg bg-muted flex items-center justify-center"><Store className="h-5 w-5 text-muted-foreground" /></div>}
                      <div className="flex-1 min-w-0">
                        <h3 className="font-semibold text-foreground">{store.store_name}</h3>
                        {store.website_url && <a href={store.website_url} target="_blank" rel="noopener noreferrer" className="text-xs text-primary hover:underline truncate block">{store.website_url}</a>}
                      </div>
                    </div>
                  </Card>
                ))}
              </div>
            ) : (
              <div className="text-center py-12 text-muted-foreground"><Store className="h-12 w-12 mx-auto mb-3 opacity-30" /><p className="text-lg font-medium">Nenhuma loja</p></div>
            )}
          </TabsContent>

          <TabsContent value="listas" className="mt-4">
            <ShoppingListsTab destinationId={selectedDestination || undefined} />
          </TabsContent>
        </Tabs>
      </div>

      <Dialog open={showNewItem} onOpenChange={setShowNewItem}>
        <DialogContent>
          <DialogHeader><DialogTitle>Novo Produto</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2"><Label>Nome *</Label><Input value={newItemName} onChange={e => setNewItemName(e.target.value)} placeholder="Nome do produto" /></div>
            <div className="space-y-2">
              <Label>Categoria</Label>
              <Select value={newItemCategory || '__none__'} onValueChange={v => setNewItemCategory(v === '__none__' ? '' : v)}>
                <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                <SelectContent><SelectItem value="__none__">Nenhuma</SelectItem>{SHOPPING_CATEGORIES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-2"><Label>Notas</Label><Input value={newItemNotes} onChange={e => setNewItemNotes(e.target.value)} placeholder="Observações..." /></div>
          </div>
          <DialogFooter><Button onClick={handleCreateItem} disabled={createItem.isPending}>Criar</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showNewStore} onOpenChange={setShowNewStore}>
        <DialogContent>
          <DialogHeader><DialogTitle>Nova Loja</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2"><Label>Nome *</Label><Input value={newStoreName} onChange={e => setNewStoreName(e.target.value)} placeholder="Nome da loja" /></div>
            <div className="space-y-2"><Label>Website</Label><Input value={newStoreUrl} onChange={e => setNewStoreUrl(e.target.value)} placeholder="https://..." /></div>
          </div>
          <DialogFooter><Button onClick={handleCreateStore} disabled={createStore.isPending}>Criar</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default TravelShopping;
