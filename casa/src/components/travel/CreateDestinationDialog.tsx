import { useState, useMemo } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useCountries, useCreateDestination } from '@/hooks/travel/useDestinations';
import { CoverUpload } from '@/components/travel/CoverUpload';
import { Plus, Loader2, Search } from 'lucide-react';
import { toast } from 'sonner';
import { ScrollArea } from '@/components/ui/scroll-area';

export function CreateDestinationDialog({ trigger, open: controlledOpen, onOpenChange: controlledOnOpenChange }: {
  trigger?: React.ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  const [internalOpen, setInternalOpen] = useState(false);
  const open = controlledOpen !== undefined ? controlledOpen : internalOpen;
  const setOpen = controlledOnOpenChange || setInternalOpen;

  const [name, setName] = useState('');
  const [countryId, setCountryId] = useState('');
  const [countrySearch, setCountrySearch] = useState('');
  const [description, setDescription] = useState('');
  const [coverUrl, setCoverUrl] = useState('');
  const { data: countries } = useCountries();
  const createDestination = useCreateDestination();

  const filtered = useMemo(() => {
    if (!countries) return [];
    if (!countrySearch) return countries;
    return countries.filter(c => c.name.toLowerCase().includes(countrySearch.toLowerCase()));
  }, [countries, countrySearch]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !countryId) { toast.error('Preencha nome e país'); return; }
    try {
      await createDestination.mutateAsync({ name, country_id: countryId, description: description || undefined, cover_image_url: coverUrl || undefined });
      toast.success('Destino criado!');
      setOpen(false); setName(''); setCountryId(''); setCountrySearch(''); setDescription(''); setCoverUrl('');
    } catch { toast.error('Erro ao criar destino'); }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {trigger !== undefined && <DialogTrigger asChild>{trigger || <Button variant="outline" size="sm" className="gap-1"><Plus className="h-4 w-4" /><span className="hidden sm:inline">Novo Destino</span></Button>}</DialogTrigger>}
      <DialogContent className="w-[95vw] sm:max-w-md max-h-[90vh] overflow-hidden flex flex-col">
        <DialogHeader><DialogTitle>Criar Novo Destino</DialogTitle></DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4 flex-1 overflow-y-auto pr-2">
          <CoverUpload currentUrl={coverUrl || null} onUpload={setCoverUrl} onRemove={() => setCoverUrl('')} folder="destination-covers" />
          <div className="space-y-2"><Label>Nome *</Label><Input value={name} onChange={e => setName(e.target.value)} placeholder="Ex: Miami" required /></div>
          <div className="space-y-2">
            <Label>País *</Label>
            <div className="relative mb-2"><Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" /><Input placeholder="Buscar país..." value={countrySearch} onChange={e => setCountrySearch(e.target.value)} className="pl-9" /></div>
            <ScrollArea className="h-48 border rounded-md">
              <div className="p-2 space-y-1">
                {filtered.map(c => (
                  <button key={c.id} type="button" onClick={() => setCountryId(c.id)}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-md text-left transition-colors ${countryId === c.id ? 'bg-primary text-primary-foreground' : 'hover:bg-muted'}`}>
                    <span className="text-xl">{c.flag_emoji || '🌍'}</span><span className="text-sm font-medium">{c.name}</span>
                  </button>
                ))}
                {filtered.length === 0 && <p className="text-center text-muted-foreground py-4 text-sm">Nenhum país encontrado</p>}
              </div>
            </ScrollArea>
          </div>
          <div className="space-y-2"><Label>Descrição</Label><Textarea value={description} onChange={e => setDescription(e.target.value)} placeholder="Opcional" rows={2} /></div>
          <Button type="submit" className="w-full" disabled={createDestination.isPending}>{createDestination.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Criar Destino</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
