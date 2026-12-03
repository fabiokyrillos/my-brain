import { useState } from 'react';
import { Package, Search, Plus } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useAddListItem } from '@/hooks/travel/useShoppingList';
import { useCreateShoppingItem } from '@/hooks/travel/useShopping';
import { SHOPPING_CATEGORIES } from '@/types/shopping';
import { cn } from '@/lib/utils';
import type { ShoppingItem } from '@/types/shopping';

interface AddListItemDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  listId: string;
  shoppingItems: ShoppingItem[];
  destinationId?: string;
}

export function AddListItemDialog({ open, onOpenChange, listId, shoppingItems, destinationId }: AddListItemDialogProps) {
  const [tab, setTab] = useState<'existing' | 'custom' | 'new_product'>('existing');
  const [search, setSearch] = useState('');
  const [customName, setCustomName] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [notes, setNotes] = useState('');
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);

  // New product fields
  const [newProductName, setNewProductName] = useState('');
  const [newProductCategory, setNewProductCategory] = useState('');
  const [newProductNotes, setNewProductNotes] = useState('');

  const addItem = useAddListItem();
  const createShoppingItem = useCreateShoppingItem();

  const filteredItems = shoppingItems.filter(item =>
    item.product_name.toLowerCase().includes(search.toLowerCase()) || item.category?.toLowerCase().includes(search.toLowerCase())
  );

  const resetForm = () => {
    setSearch(''); setCustomName(''); setQuantity('1'); setNotes(''); setSelectedItemId(null);
    setNewProductName(''); setNewProductCategory(''); setNewProductNotes('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (tab === 'new_product') {
      if (!newProductName.trim()) return;
      const product = await createShoppingItem.mutateAsync({
        product_name: newProductName.trim(),
        category: newProductCategory || undefined,
        notes: newProductNotes.trim() || undefined,
        destination_ids: destinationId ? [destinationId] : [],
      });
      await addItem.mutateAsync({
        shopping_list_id: listId,
        shopping_item_id: product.id,
        quantity: parseInt(quantity) || 1,
        notes: notes.trim() || undefined,
      });
    } else if (tab === 'existing') {
      if (!selectedItemId) return;
      await addItem.mutateAsync({
        shopping_list_id: listId,
        shopping_item_id: selectedItemId,
        quantity: parseInt(quantity) || 1,
        notes: notes.trim() || undefined,
      });
    } else {
      if (!customName.trim()) return;
      await addItem.mutateAsync({
        shopping_list_id: listId,
        custom_name: customName.trim(),
        quantity: parseInt(quantity) || 1,
        notes: notes.trim() || undefined,
      });
    }

    resetForm();
    onOpenChange(false);
  };

  const isSubmitDisabled = addItem.isPending || createShoppingItem.isPending ||
    (tab === 'existing' && !selectedItemId) ||
    (tab === 'custom' && !customName.trim()) ||
    (tab === 'new_product' && !newProductName.trim());

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader><DialogTitle>Adicionar Item</DialogTitle></DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <Tabs value={tab} onValueChange={(v) => setTab(v as any)}>
            <TabsList className="w-full">
              <TabsTrigger value="existing" className="flex-1 text-xs">Existente</TabsTrigger>
              <TabsTrigger value="new_product" className="flex-1 text-xs gap-1"><Plus className="h-3 w-3" />Novo Produto</TabsTrigger>
              <TabsTrigger value="custom" className="flex-1 text-xs">Avulso</TabsTrigger>
            </TabsList>
            <TabsContent value="existing" className="space-y-4">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input placeholder="Buscar produto..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
              </div>
              <ScrollArea className="h-48 border rounded-lg">
                {filteredItems.length === 0 ? (
                  <div className="p-4 text-center text-muted-foreground text-sm">{shoppingItems.length === 0 ? 'Nenhum produto cadastrado ainda' : 'Nenhum produto encontrado'}</div>
                ) : (
                  <div className="p-2 space-y-1">
                    {filteredItems.map(item => (
                      <button key={item.id} type="button" onClick={() => setSelectedItemId(item.id)}
                        className={`w-full flex items-center gap-3 p-2 rounded-lg text-left transition-colors ${selectedItemId === item.id ? 'bg-primary/10 border border-primary' : 'hover:bg-muted'}`}>
                        {item.image_url ? <img src={item.image_url} alt="" className="w-10 h-10 rounded object-cover" /> : <div className="w-10 h-10 rounded bg-muted flex items-center justify-center"><Package className="h-5 w-5 text-muted-foreground/50" /></div>}
                        <div className="flex-1 min-w-0"><p className="font-medium truncate">{item.product_name}</p>{item.category && <p className="text-xs text-muted-foreground">{item.category}</p>}</div>
                      </button>
                    ))}
                  </div>
                )}
              </ScrollArea>
            </TabsContent>
            <TabsContent value="new_product" className="space-y-4">
              <div className="space-y-2">
                <Label>Nome do Produto *</Label>
                <Input value={newProductName} onChange={(e) => setNewProductName(e.target.value)} placeholder="Ex: AirPods Pro" />
              </div>
              <div className="space-y-2">
                <Label>Categoria</Label>
                <div className="flex flex-wrap gap-1.5">
                  {SHOPPING_CATEGORIES.map((cat) => (
                    <button key={cat} type="button" onClick={() => setNewProductCategory(newProductCategory === cat ? '' : cat)}
                      className={cn("inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium transition-all",
                        newProductCategory === cat ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:bg-muted/80"
                      )}>
                      {cat}
                    </button>
                  ))}
                </div>
              </div>
              <div className="space-y-2">
                <Label>Observações do Produto</Label>
                <Textarea value={newProductNotes} onChange={(e) => setNewProductNotes(e.target.value)} placeholder="Modelo, cor, especificações..." rows={2} />
              </div>
            </TabsContent>
            <TabsContent value="custom" className="space-y-4">
              <div className="space-y-2"><Label>Nome do Item *</Label><Input value={customName} onChange={(e) => setCustomName(e.target.value)} placeholder="Ex: Cabo USB-C" /></div>
            </TabsContent>
          </Tabs>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2"><Label>Quantidade</Label><Input type="number" min="1" value={quantity} onChange={(e) => setQuantity(e.target.value)} /></div>
          </div>
          <div className="space-y-2"><Label>Observações</Label><Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Cor, tamanho, modelo..." rows={2} /></div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
            <Button type="submit" disabled={isSubmitDisabled}>
              {(addItem.isPending || createShoppingItem.isPending) ? 'Adicionando...' : tab === 'new_product' ? 'Criar e Adicionar' : 'Adicionar'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
