import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useCreateShoppingList } from '@/hooks/travel/useShoppingList';
import { useDestinations } from '@/hooks/travel/useDestinations';

interface CreateShoppingListDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultDestinationId?: string;
}

export function CreateShoppingListDialog({ open, onOpenChange, defaultDestinationId }: CreateShoppingListDialogProps) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [destinationId, setDestinationId] = useState(defaultDestinationId || '');

  const { data: destinations } = useDestinations();
  const activeDestinations = destinations?.filter(d => d.is_active) || [];
  const createList = useCreateShoppingList();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    await createList.mutateAsync({ name: name.trim(), description: description.trim() || undefined, destination_id: destinationId || undefined });
    setName(''); setDescription(''); setDestinationId(defaultDestinationId || '');
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader><DialogTitle>Nova Lista de Compras</DialogTitle></DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2"><Label>Nome da Lista *</Label><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex: Eletrônicos para comprar" required /></div>
          <div className="space-y-2">
            <Label>Destino (opcional)</Label>
            <Select value={destinationId || '__none__'} onValueChange={(v) => setDestinationId(v === '__none__' ? '' : v)}>
              <SelectTrigger><SelectValue placeholder="Selecione um destino" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="__none__">Nenhum destino específico</SelectItem>
                {activeDestinations.map(dest => <SelectItem key={dest.id} value={dest.id}>{dest.country?.flag_emoji} {dest.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2"><Label>Descrição (opcional)</Label><Textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Detalhes sobre a lista..." rows={2} /></div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
            <Button type="submit" disabled={!name.trim() || createList.isPending}>{createList.isPending ? 'Criando...' : 'Criar Lista'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
