import { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { SHOPPING_CATEGORIES } from '@/types/shopping';
import { cn } from '@/lib/utils';
import { useUpdateListItem, type ShoppingListItem } from '@/hooks/travel/useShoppingList';
import { useCreateShoppingItem } from '@/hooks/travel/useShopping';

interface EditListItemDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  item: ShoppingListItem | null;
  listId: string;
  destinationId?: string;
}

export function EditListItemDialog({ open, onOpenChange, item, listId, destinationId }: EditListItemDialogProps) {
  const [name, setName] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [notes, setNotes] = useState('');
  const [category, setCategory] = useState('');

  const updateItem = useUpdateListItem();
  const createShoppingItem = useCreateShoppingItem();

  useEffect(() => {
    if (item) {
      setName(item.shopping_item?.product_name || item.custom_name || '');
      setQuantity(String(item.quantity));
      setNotes(item.notes || '');
      setCategory(item.shopping_item?.category || '');
    }
  }, [item]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!item || !name.trim()) return;

    const isCustom = !item.shopping_item_id;
    const categoryChanged = category && category !== (item.shopping_item?.category || '');

    // If it's a custom item (no product linked) and user set a category, create a product
    if (isCustom && category) {
      const product = await createShoppingItem.mutateAsync({
        product_name: name.trim(),
        category: category || undefined,
        destination_ids: destinationId ? [destinationId] : [],
      });
      await updateItem.mutateAsync({
        id: item.id,
        listId,
        shopping_item_id: product.id,
        custom_name: null,
        quantity: parseInt(quantity) || 1,
        notes: notes.trim() || null,
      });
    } else if (!isCustom && item.shopping_item_id) {
      // Update the linked shopping item if category changed
      if (categoryChanged) {
        const { supabase } = await import('@/integrations/supabase/client');
        await supabase.from('shopping_items').update({ 
          product_name: name.trim(), 
          category: category || null 
        }).eq('id', item.shopping_item_id);
      }
      await updateItem.mutateAsync({
        id: item.id,
        listId,
        quantity: parseInt(quantity) || 1,
        notes: notes.trim() || null,
      });
    } else {
      await updateItem.mutateAsync({
        id: item.id,
        listId,
        custom_name: name.trim(),
        quantity: parseInt(quantity) || 1,
        notes: notes.trim() || null,
      });
    }

    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader><DialogTitle>Editar Item</DialogTitle></DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label>Nome *</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label>Categoria</Label>
            <p className="text-xs text-muted-foreground">Ao definir uma categoria, o item será salvo como produto na seção de Compras</p>
            <div className="flex flex-wrap gap-1.5">
              {SHOPPING_CATEGORIES.map((cat) => (
                <button key={cat} type="button" onClick={() => setCategory(category === cat ? '' : cat)}
                  className={cn("inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium transition-all",
                    category === cat ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:bg-muted/80"
                  )}>
                  {cat}
                </button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Quantidade</Label>
              <Input type="number" min="1" value={quantity} onChange={(e) => setQuantity(e.target.value)} />
            </div>
          </div>
          <div className="space-y-2">
            <Label>Observações</Label>
            <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
            <Button type="submit" disabled={updateItem.isPending || createShoppingItem.isPending || !name.trim()}>
              {(updateItem.isPending || createShoppingItem.isPending) ? 'Salvando...' : 'Salvar'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
