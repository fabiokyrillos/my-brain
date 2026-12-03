import { useState } from 'react';
import { Card } from '@/components/ui/card';
import TripDetailPhotos from './TripDetailPhotos';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Plus, Plane, Hotel, Car, Shield, UtensilsCrossed, Ticket, MoreHorizontal, X, Copy, ExternalLink, Pencil, MapPin } from 'lucide-react';
import { useTripDetails, useCreateTripDetail, useUpdateTripDetail, useDeleteTripDetail, type TripDetail, type TripDetailType } from '@/hooks/travel/useTripDetails';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { toast } from 'sonner';

const typeConfig: Record<TripDetailType, { label: string; icon: React.ElementType; color: string }> = {
  flight: { label: 'Voo', icon: Plane, color: 'bg-blue-500/10 text-blue-600' },
  hotel: { label: 'Hospedagem', icon: Hotel, color: 'bg-amber-500/10 text-amber-600' },
  transfer: { label: 'Transfer', icon: MapPin, color: 'bg-green-500/10 text-green-600' },
  car_rental: { label: 'Aluguel de Carro', icon: Car, color: 'bg-purple-500/10 text-purple-600' },
  insurance: { label: 'Seguro', icon: Shield, color: 'bg-red-500/10 text-red-600' },
  restaurant: { label: 'Restaurante', icon: UtensilsCrossed, color: 'bg-orange-500/10 text-orange-600' },
  activity: { label: 'Atividade', icon: Ticket, color: 'bg-teal-500/10 text-teal-600' },
  other: { label: 'Outro', icon: MoreHorizontal, color: 'bg-muted text-muted-foreground' },
};

const emptyForm = { type: 'flight' as TripDetailType, title: '', content: '', confirmation_code: '', start_datetime: '', end_datetime: '', location: '', link: '' };

interface Props {
  visitId: string;
  compact?: boolean;
}

const TripDetailsSection = ({ visitId, compact = false }: Props) => {
  const { data: details = [] } = useTripDetails(visitId);
  const createDetail = useCreateTripDetail();
  const updateDetail = useUpdateTripDetail();
  const deleteDetail = useDeleteTripDetail();
  const [showAdd, setShowAdd] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);

  // datetime-local gives "YYYY-MM-DDTHH:mm" with no timezone.
  // Treat it as the user's LOCAL time and convert to a true ISO string
  // so Postgres timestamptz stores the correct UTC instant.
  const localToISO = (val: string): string | null => {
    if (!val) return null;
    const d = new Date(val); // browser parses datetime-local as local time
    if (isNaN(d.getTime())) return null;
    return d.toISOString();
  };

  // Convert stored ISO/timestamptz back to LOCAL "YYYY-MM-DDTHH:mm"
  // for use as datetime-local input value.
  const isoToLocalInput = (val: string | null): string => {
    if (!val) return '';
    const d = new Date(val);
    if (isNaN(d.getTime())) return '';
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  };

  const handleSave = async () => {
    if (!form.title.trim()) return;
    try {
      if (editingId) {
        await updateDetail.mutateAsync({
          id: editingId,
          type: form.type,
          title: form.title.trim(),
          content: form.content || null,
          confirmation_code: form.confirmation_code || null,
          start_datetime: localToISO(form.start_datetime),
          end_datetime: localToISO(form.end_datetime),
          location: form.location || null,
          link: form.link || null,
        });
        toast.success('Detalhe atualizado');
      } else {
        await createDetail.mutateAsync({
          visit_id: visitId,
          type: form.type,
          title: form.title.trim(),
          content: form.content || null,
          confirmation_code: form.confirmation_code || null,
          start_datetime: localToISO(form.start_datetime),
          end_datetime: localToISO(form.end_datetime),
          location: form.location || null,
          link: form.link || null,
        });
        toast.success('Detalhe adicionado!');
      }
      setShowAdd(false);
      setEditingId(null);
      setForm(emptyForm);
    } catch {
      toast.error('Erro ao salvar');
    }
  };

  const handleEdit = (d: TripDetail) => {
    setEditingId(d.id);
    setForm({
      type: d.type,
      title: d.title,
      content: d.content || '',
      confirmation_code: d.confirmation_code || '',
      start_datetime: isoToLocalInput(d.start_datetime),
      end_datetime: isoToLocalInput(d.end_datetime),
      location: d.location || '',
      link: d.link || '',
    });
    setShowAdd(true);
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteDetail.mutateAsync(id);
      toast.success('Detalhe removido');
    } catch {
      toast.error('Erro ao remover');
    }
  };

  const copyCode = (code: string) => {
    navigator.clipboard.writeText(code);
    toast.success('Código copiado!');
  };

  return (
    <div className="space-y-2">
      {!compact && (
        <div className="flex items-center justify-between">
          <h4 className="text-sm font-semibold text-foreground flex items-center gap-1.5">
            <Ticket className="h-4 w-4 text-primary" />
            Detalhes da Viagem
          </h4>
          <Dialog open={showAdd} onOpenChange={(open) => {
            setShowAdd(open);
            if (!open) { setEditingId(null); setForm(emptyForm); }
          }}>
            <DialogTrigger asChild>
              <Button variant="outline" size="sm" className="gap-1 h-7 text-xs">
                <Plus className="h-3 w-3" /> Adicionar
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-md">
              <DialogHeader>
                <DialogTitle>{editingId ? 'Editar Detalhe' : 'Novo Detalhe'}</DialogTitle>
              </DialogHeader>
              <div className="space-y-3">
                <Select value={form.type} onValueChange={(v) => setForm(f => ({ ...f, type: v as TripDetailType }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {Object.entries(typeConfig).map(([k, v]) => (
                      <SelectItem key={k} value={k}>
                        <span className="flex items-center gap-2">
                          <v.icon className="h-4 w-4" /> {v.label}
                        </span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Input placeholder="Título *" value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} />
                <Input placeholder="Código de confirmação" value={form.confirmation_code} onChange={e => setForm(f => ({ ...f, confirmation_code: e.target.value }))} />
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-xs text-muted-foreground">Início</label>
                    <Input type="datetime-local" value={form.start_datetime} onChange={e => setForm(f => ({ ...f, start_datetime: e.target.value }))} className="text-sm [&::-webkit-calendar-picker-indicator]:opacity-100 [&::-webkit-calendar-picker-indicator]:cursor-pointer" />
                  </div>
                  <div>
                    <label className="text-xs text-muted-foreground">Fim</label>
                    <Input type="datetime-local" value={form.end_datetime} onChange={e => setForm(f => ({ ...f, end_datetime: e.target.value }))} className="text-sm [&::-webkit-calendar-picker-indicator]:opacity-100 [&::-webkit-calendar-picker-indicator]:cursor-pointer" />
                  </div>
                </div>
                <Input placeholder="Local / Endereço" value={form.location} onChange={e => setForm(f => ({ ...f, location: e.target.value }))} />
                <Input placeholder="Link (reserva, voucher...)" value={form.link} onChange={e => setForm(f => ({ ...f, link: e.target.value }))} />
                <Textarea placeholder="Detalhes adicionais..." value={form.content} onChange={e => setForm(f => ({ ...f, content: e.target.value }))} className="min-h-[60px]" />
                <Button onClick={handleSave} disabled={!form.title.trim()} className="w-full">
                  {editingId ? 'Atualizar' : 'Salvar'}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      )}

      {details.length === 0 && !compact && (
        <p className="text-xs text-muted-foreground">Nenhum detalhe adicionado ainda</p>
      )}

      <div className="space-y-1.5">
        {details.map((d) => {
          const cfg = typeConfig[d.type] || typeConfig.other;
          const Icon = cfg.icon;
          return (
            <div key={d.id} className="flex items-start gap-2 p-2.5 rounded-lg bg-secondary/50 hover:bg-secondary transition-colors group">
              <div className={`p-1.5 rounded-md ${cfg.color} flex-shrink-0 mt-0.5`}>
                <Icon className="h-3.5 w-3.5" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium text-foreground truncate">{d.title}</span>
                  {d.confirmation_code && (
                    <Badge variant="outline" className="text-xs gap-1 cursor-pointer hover:bg-primary/10 font-mono"
                      onClick={() => copyCode(d.confirmation_code!)}>
                      <Copy className="h-2.5 w-2.5" />
                      {d.confirmation_code}
                    </Badge>
                  )}
                </div>
                {d.start_datetime && (
                  <p className="text-xs text-muted-foreground">
                    {format(new Date(d.start_datetime), "dd/MM · HH:mm", { locale: ptBR })}
                    {d.end_datetime && ` → ${format(new Date(d.end_datetime), "dd/MM · HH:mm", { locale: ptBR })}`}
                  </p>
                )}
                {d.location && <p className="text-xs text-muted-foreground truncate">📍 {d.location}</p>}
                {d.content && <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{d.content}</p>}
                {['flight', 'hotel', 'car_rental', 'activity'].includes(d.type) && (
                  <TripDetailPhotos tripDetailId={d.id} />
                )}
              </div>
              <div className="flex gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0">
                {d.link && (
                  <a href={d.link} target="_blank" rel="noopener noreferrer"
                    className="p-1 rounded hover:bg-primary/10 text-muted-foreground hover:text-primary transition-colors">
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
                <button onClick={() => handleEdit(d)}
                  className="p-1 rounded hover:bg-primary/10 text-muted-foreground hover:text-primary transition-colors">
                  <Pencil className="h-3.5 w-3.5" />
                </button>
                <button onClick={() => handleDelete(d.id)}
                  className="p-1 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors">
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {compact && details.length === 0 && null}
    </div>
  );
};

export default TripDetailsSection;
