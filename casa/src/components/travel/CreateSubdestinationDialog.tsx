import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useCreateSubdestination } from '@/hooks/travel/useSubdestinations';
import { CoverUpload } from '@/components/travel/CoverUpload';
import { Plus, Loader2 } from 'lucide-react';
import { toast } from 'sonner';

export function CreateSubdestinationDialog({ destinationId, parentSubdestinationId, trigger, open: controlledOpen, onOpenChange: controlledOnOpenChange }: {
  destinationId?: string; parentSubdestinationId?: string; trigger?: React.ReactNode;
  open?: boolean; onOpenChange?: (open: boolean) => void;
}) {
  const [internalOpen, setInternalOpen] = useState(false);
  const open = controlledOpen !== undefined ? controlledOpen : internalOpen;
  const setOpen = controlledOnOpenChange || setInternalOpen;

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [coverUrl, setCoverUrl] = useState('');
  const createSub = useCreateSubdestination();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name) { toast.error('Preencha o nome'); return; }
    try {
      await createSub.mutateAsync({ name, destination_id: destinationId, parent_subdestination_id: parentSubdestinationId, description: description || undefined, cover_image_url: coverUrl || undefined });
      toast.success('Subdestino criado!'); setOpen(false); setName(''); setDescription(''); setCoverUrl('');
    } catch { toast.error('Erro ao criar subdestino'); }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {trigger !== undefined && <DialogTrigger asChild>{trigger || <Button variant="outline" size="sm" className="gap-1"><Plus className="h-4 w-4" />Novo Subdestino</Button>}</DialogTrigger>}
      <DialogContent className="sm:max-w-md">
        <DialogHeader><DialogTitle>Criar Subdestino</DialogTitle></DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <CoverUpload currentUrl={coverUrl || null} onUpload={setCoverUrl} onRemove={() => setCoverUrl('')} folder="subdestination-covers" />
          <div className="space-y-2"><Label>Nome *</Label><Input value={name} onChange={e => setName(e.target.value)} placeholder="Ex: Cruzeiro Caribe" required /></div>
          <div className="space-y-2"><Label>Descrição</Label><Textarea value={description} onChange={e => setDescription(e.target.value)} placeholder="Opcional" rows={2} /></div>
          <Button type="submit" className="w-full" disabled={createSub.isPending}>{createSub.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Criar Subdestino</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
