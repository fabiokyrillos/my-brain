import { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { useUpdateStorePrice } from '@/hooks/travel/useShopping';
import { CURRENCIES } from '@/types/shopping';
import type { StorePrice, Store } from '@/types/shopping';
import { CalendarIcon, Store as StoreIcon } from 'lucide-react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { cn } from '@/lib/utils';

interface EditPriceDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  price: (StorePrice & { store: Store }) | null;
}

export function EditPriceDialog({ open, onOpenChange, price }: EditPriceDialogProps) {
  const [priceValue, setPriceValue] = useState('');
  const [currency, setCurrency] = useState('USD');
  const [link, setLink] = useState('');
  const [notes, setNotes] = useState('');
  const [priceDate, setPriceDate] = useState<Date | undefined>(undefined);

  const updatePrice = useUpdateStorePrice();

  useEffect(() => {
    if (price) {
      setPriceValue(String(price.price));
      setCurrency(price.currency);
      setLink(price.link || '');
      setNotes(price.notes || '');
      setPriceDate(price.last_checked_date ? new Date(price.last_checked_date) : new Date());
    }
  }, [price]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!price || !priceValue) return;
    await updatePrice.mutateAsync({
      id: price.id,
      price: parseFloat(priceValue),
      currency,
      link: link || undefined,
      notes: notes || undefined,
      last_checked_date: priceDate ? format(priceDate, 'yyyy-MM-dd') : undefined,
    });
    onOpenChange(false);
  };

  if (!price) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader><DialogTitle>Editar Preço</DialogTitle></DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="flex items-center gap-2 p-3 bg-muted rounded-lg">
            {price.store?.logo_url ? <img src={price.store.logo_url} alt="" className="w-6 h-6 rounded" /> : <StoreIcon className="h-5 w-5 text-muted-foreground" />}
            <span className="font-medium">{price.store?.store_name}</span>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2"><Label>Preço *</Label><Input type="number" step="0.01" min="0" value={priceValue} onChange={(e) => setPriceValue(e.target.value)} placeholder="0.00" required /></div>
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
                <Button variant="outline" className={cn("w-full justify-start text-left font-normal", !priceDate && "text-muted-foreground")}>
                  <CalendarIcon className="mr-2 h-4 w-4" />
                  {priceDate ? format(priceDate, "dd/MM/yyyy", { locale: ptBR }) : "Selecione uma data"}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <Calendar mode="single" selected={priceDate} onSelect={setPriceDate} initialFocus locale={ptBR} />
              </PopoverContent>
            </Popover>
          </div>
          <div className="space-y-2"><Label>Link do Produto</Label><Input type="url" value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://..." /></div>
          <div className="space-y-2"><Label>Observações</Label><Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Promoção, cupom, condições..." rows={2} /></div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
            <Button type="submit" disabled={!priceValue || updatePrice.isPending}>{updatePrice.isPending ? 'Salvando...' : 'Salvar'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
