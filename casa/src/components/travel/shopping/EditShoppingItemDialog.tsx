import { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useUpdateShoppingItem } from '@/hooks/travel/useShopping';
import { SHOPPING_CATEGORIES, SHOPPING_PRIORITIES, type ShoppingPriority } from '@/types/shopping';
import type { ShoppingItem } from '@/types/shopping';
import { Plus } from 'lucide-react';

interface EditShoppingItemDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  item: ShoppingItem;
}

export function EditShoppingItemDialog({ open, onOpenChange, item }: EditShoppingItemDialogProps) {
  const [productName, setProductName] = useState('');
  const [category, setCategory] = useState('');
  const [customCategory, setCustomCategory] = useState('');
  const [showCustomCategory, setShowCustomCategory] = useState(false);
  const [imageUrl, setImageUrl] = useState('');
  const [notes, setNotes] = useState('');
  const [priority, setPriority] = useState<ShoppingPriority>('medium');

  const updateItem = useUpdateShoppingItem();

  useEffect(() => {
    if (item) {
      setProductName(item.product_name);
      setImageUrl(item.image_url || '');
      setNotes(item.notes || '');
      setPriority((item.priority as ShoppingPriority) || 'medium');
      if (item.category && !SHOPPING_CATEGORIES.includes(item.category as any)) {
        setShowCustomCategory(true);
        setCustomCategory(item.category);
        setCategory('');
      } else {
        setCategory(item.category || '');
        setShowCustomCategory(false);
        setCustomCategory('');
      }
    }
  }, [item]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!productName.trim()) return;
    const finalCategory = showCustomCategory ? customCategory.trim() : category;
    await updateItem.mutateAsync({
      id: item.id,
      product_name: productName.trim(),
      category: finalCategory || null,
      image_url: imageUrl || null,
      notes: notes || null,
      priority,
    });
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader><DialogTitle>Editar Produto</DialogTitle></DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2"><Label>Nome do Produto *</Label><Input value={productName} onChange={(e) => setProductName(e.target.value)} placeholder="Ex: iPhone 16 Pro Max" required /></div>
          <div className="space-y-2">
            <Label>Categoria</Label>
            {!showCustomCategory ? (
              <div className="flex gap-2">
                <Select value={category} onValueChange={setCategory}>
                  <SelectTrigger className="flex-1"><SelectValue placeholder="Selecione uma categoria" /></SelectTrigger>
                  <SelectContent>{SHOPPING_CATEGORIES.map(cat => <SelectItem key={cat} value={cat}>{cat}</SelectItem>)}</SelectContent>
                </Select>
                <Button type="button" variant="outline" size="icon" onClick={() => { setShowCustomCategory(true); setCategory(''); }}><Plus className="h-4 w-4" /></Button>
              </div>
            ) : (
              <div className="flex gap-2">
                <Input value={customCategory} onChange={(e) => setCustomCategory(e.target.value)} placeholder="Nova categoria..." className="flex-1" />
                <Button type="button" variant="outline" onClick={() => { setShowCustomCategory(false); setCustomCategory(''); }}>Cancelar</Button>
              </div>
            )}
          </div>
          <div className="space-y-2">
            <Label>Prioridade</Label>
            <Select value={priority} onValueChange={(v) => setPriority(v as ShoppingPriority)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{SHOPPING_PRIORITIES.map(p => <SelectItem key={p.value} value={p.value}>{p.emoji} {p.label}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="space-y-2"><Label>URL da Imagem</Label><Input type="url" value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} placeholder="https://..." /></div>
          <div className="space-y-2"><Label>Observações</Label><Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Modelo, cor, especificações..." rows={2} /></div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
            <Button type="submit" disabled={!productName.trim() || updateItem.isPending}>{updateItem.isPending ? 'Salvando...' : 'Salvar'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
