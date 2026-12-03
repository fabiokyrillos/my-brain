import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { useStores, useCreateStore, useCreateStorePrice } from '@/hooks/travel/useShopping';
import { CURRENCIES } from '@/types/shopping';
import { Plus, Store, CalendarIcon } from 'lucide-react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { cn } from '@/lib/utils';

interface AddPriceDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  shoppingItemId: string;
  destinationId: string;
}

export function AddPriceDialog({ open, onOpenChange, shoppingItemId, destinationId }: AddPriceDialogProps) {
  const [storeId, setStoreId] = useState('');
  const [price, setPrice] = useState('');
  const [currency, setCurrency] = useState('USD');
  const [link, setLink] = useState('');
  const [notes, setNotes] = useState('');
  const [priceDate, setPriceDate] = useState<Date>(new Date());
  const [showNewStore, setShowNewStore] = useState(false);
  const [newStoreName, setNewStoreName] = useState('');

  const { data: stores } = useStores();
  const createStore = useCreateStore();
  const createPrice = useCreateStorePrice();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!storeId || !price) return;
    await createPrice.mutateAsync({
      shopping_item_id: shoppingItemId,
      store_id: storeId,
      destination_id: destinationId,
      price: parseFloat(price),
      currency,
      link: link || undefined,
      notes: notes || undefined,
      last_checked_date: format(priceDate, 'yyyy-MM-dd'),
    });
    setStoreId(''); setPrice(''); setCurrency('USD'); setLink(''); setNotes(''); setPriceDate(new Date());
    onOpenChange(false);
  };

  const handleCreateStore = async () => {
    if (!newStoreName.trim()) return;
    const store = await createStore.mutateAsync({ store_name: newStoreName.trim() });
    setStoreId(store.id);
    setNewStoreName('');
    setShowNewStore(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader><DialogTitle>Adicionar Preço</DialogTitle></DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          {!showNewStore ? (
            <div className="space-y-2">
              <Label>Loja *</Label>
              <div className="flex gap-2">
                <Select value={storeId} onValueChange={setStoreId}>
                  <SelectTrigger className="flex-1"><SelectValue placeholder="Selecione uma loja" /></SelectTrigger>
                  <SelectContent>
                    {stores?.map(store => (
                      <SelectItem key={store.id} value={store.id}>
                        <div className="flex items-center gap-2">
                          {store.logo_url ? <img src={store.logo_url} alt="" className="w-4 h-4 rounded" /> : <Store className="h-4 w-4 text-muted-foreground" />}
                          {store.store_name}
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button type="button" variant="outline" size="icon" onClick={() => setShowNewStore(true)}><Plus className="h-4 w-4" /></Button>
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <Label>Nova Loja</Label>
              <div className="flex gap-2">
                <Input value={newStoreName} onChange={(e) => setNewStoreName(e.target.value)} placeholder="Nome da loja" />
                <Button type="button" onClick={handleCreateStore} disabled={!newStoreName.trim() || createStore.isPending}>{createStore.isPending ? '...' : 'Criar'}</Button>
                <Button type="button" variant="outline" onClick={() => setShowNewStore(false)}>Cancelar</Button>
              </div>
            </div>
          )}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Preço *</Label>
              <Input type="number" step="0.01" min="0" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="0.00" required />
            </div>
            <div className="space-y-2">
              <Label>Moeda</Label>
              <Select value={currency} onValueChange={setCurrency}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{CURRENCIES.map(c => <SelectItem key={c.code} value={c.code}>{c.symbol} {c.code}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          </div>
          <div className="space-y-2">
            <Label>Data do Preço</Label>
            <Popover>
              <PopoverTrigger asChild>
                <Button type="button" variant="outline" className={cn("w-full justify-start text-left font-normal", !priceDate && "text-muted-foreground")}>
                  <CalendarIcon className="mr-2 h-4 w-4" />
                  {priceDate ? format(priceDate, "dd/MM/yyyy", { locale: ptBR }) : "Selecione uma data"}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <Calendar mode="single" selected={priceDate} onSelect={(date) => date && setPriceDate(date)} initialFocus locale={ptBR} />
              </PopoverContent>
            </Popover>
          </div>
          <div className="space-y-2"><Label>Link do Produto</Label><Input type="url" value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://..." /></div>
          <div className="space-y-2"><Label>Observações</Label><Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Promoção, cupom, condições..." rows={2} /></div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
            <Button type="submit" disabled={!storeId || !price || createPrice.isPending}>{createPrice.isPending ? 'Salvando...' : 'Salvar Preço'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
