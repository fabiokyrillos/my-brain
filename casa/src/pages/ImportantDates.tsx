import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CalendarHeart, Plus, Trash2, Heart, FileText, HelpCircle, Pencil } from "lucide-react";
import { useImportantDates, useCreateImportantDate, useUpdateImportantDate, useDeleteImportantDate } from "@/hooks/useImportantDates";
import { differenceInDays, parseISO, setYear, format, startOfDay } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

const categoryConfig: Record<string, { label: string; icon: React.ElementType; color: string }> = {
  aniversario: { label: "Aniversário", icon: Heart, color: "text-pink-500" },
  documento: { label: "Documento", icon: FileText, color: "text-amber-500" },
  outro: { label: "Outro", icon: HelpCircle, color: "text-blue-500" },
};

interface DateForm {
  title: string;
  event_date: string;
  is_recurring: boolean;
  category: string;
}

const emptyForm: DateForm = { title: "", event_date: "", is_recurring: true, category: "aniversario" };

const ImportantDates = () => {
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingDate, setEditingDate] = useState<(DateForm & { id: string }) | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [form, setForm] = useState<DateForm>(emptyForm);

  const { data: dates = [], isLoading } = useImportantDates();
  const createDate = useCreateImportantDate();
  const updateDate = useUpdateImportantDate();
  const deleteDate = useDeleteImportantDate();

  const today = startOfDay(new Date());
  const thisYear = today.getFullYear();

  const enriched = dates.map((d) => {
    const eventDate = startOfDay(parseISO(d.event_date));
    let nextOccurrence = d.is_recurring ? setYear(eventDate, thisYear) : eventDate;
    if (d.is_recurring && nextOccurrence < today) {
      nextOccurrence = setYear(eventDate, thisYear + 1);
    }
    const daysUntil = differenceInDays(nextOccurrence, today);
    return { ...d, nextOccurrence, daysUntil };
  }).sort((a, b) => a.daysUntil - b.daysUntil);

  const handleCreate = async () => {
    if (!form.title || !form.event_date) {
      toast.error("Preencha título e data");
      return;
    }
    try {
      await createDate.mutateAsync(form);
      setForm(emptyForm);
      setIsCreateOpen(false);
      toast.success("Data adicionada!");
    } catch {
      toast.error("Erro ao criar data");
    }
  };

  const handleEdit = (d: typeof enriched[number]) => {
    setEditingDate({
      id: d.id,
      title: d.title,
      event_date: d.event_date,
      is_recurring: d.is_recurring,
      category: d.category,
    });
  };

  const handleEditSave = async () => {
    if (!editingDate || !editingDate.title || !editingDate.event_date) {
      toast.error("Preencha título e data");
      return;
    }
    try {
      await updateDate.mutateAsync(editingDate);
      setEditingDate(null);
      toast.success("Data atualizada!");
    } catch {
      toast.error("Erro ao atualizar");
    }
  };

  const handleDelete = async () => {
    if (!deleteId) return;
    try {
      await deleteDate.mutateAsync(deleteId);
      setDeleteId(null);
      toast.success("Data removida!");
    } catch {
      toast.error("Erro ao remover");
    }
  };

  const renderFormFields = (f: DateForm, setF: (v: DateForm) => void) => (
    <div className="space-y-4">
      <div className="space-y-2">
        <Label>Título</Label>
        <Input placeholder="Ex: Aniversário de casamento" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} />
      </div>
      <div className="space-y-2">
        <Label>Data</Label>
        <Input type="date" value={f.event_date} onChange={(e) => setF({ ...f, event_date: e.target.value })} />
      </div>
      <div className="space-y-2">
        <Label>Categoria</Label>
        <Select value={f.category} onValueChange={(v) => setF({ ...f, category: v })}>
          <SelectTrigger><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="aniversario">🩷 Aniversário</SelectItem>
            <SelectItem value="documento">📄 Documento</SelectItem>
            <SelectItem value="outro">📌 Outro</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <div className="flex items-center justify-between">
        <Label>Recorrente (anual)</Label>
        <Switch checked={f.is_recurring} onCheckedChange={(v) => setF({ ...f, is_recurring: v })} />
      </div>
    </div>
  );

  return (
    <div className="flex-1 p-4 md:p-6 pb-24 md:pb-6 overflow-x-hidden overflow-y-auto">
      <div className="max-w-3xl mx-auto space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CalendarHeart className="h-6 w-6 text-primary" />
            <h1 className="text-2xl font-bold">Datas Importantes</h1>
          </div>
          <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
            <DialogTrigger asChild>
              <Button size="sm" className="gap-1.5">
                <Plus className="h-4 w-4" />
                Nova data
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Nova Data Importante</DialogTitle>
              </DialogHeader>
              {renderFormFields(form, setForm)}
              <DialogFooter>
                <Button variant="outline" onClick={() => setIsCreateOpen(false)}>Cancelar</Button>
                <Button onClick={handleCreate}>Salvar</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>

        {isLoading ? (
          <Card className="p-8 text-center"><p className="text-muted-foreground">Carregando...</p></Card>
        ) : enriched.length === 0 ? (
          <Card className="p-8 text-center">
            <p className="text-muted-foreground">Nenhuma data importante cadastrada ainda.</p>
          </Card>
        ) : (
          <div className="space-y-2">
            {enriched.map((d) => {
              const cat = categoryConfig[d.category] || categoryConfig.outro;
              const CatIcon = cat.icon;
              return (
                <Card key={d.id} className="p-4 border-border flex items-center gap-3">
                  <CatIcon className={`h-5 w-5 ${cat.color} flex-shrink-0`} />
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-sm truncate">{d.title}</p>
                    <p className="text-xs text-muted-foreground">
                      {format(d.nextOccurrence, "dd 'de' MMMM", { locale: ptBR })}
                      {d.is_recurring && " • Anual"}
                    </p>
                  </div>
                  <span className={`text-xs font-semibold whitespace-nowrap ${d.daysUntil <= 7 ? "text-primary" : d.daysUntil < 0 ? "text-destructive" : "text-muted-foreground"}`}>
                    {d.daysUntil === 0 ? "Hoje! 🎉" : d.daysUntil > 0 ? `${d.daysUntil}d` : `${Math.abs(d.daysUntil)}d atrás`}
                  </span>
                  <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground hover:text-primary" onClick={() => handleEdit(d)}>
                    <Pencil className="h-3.5 w-3.5" />
                  </Button>
                  <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground hover:text-destructive" onClick={() => setDeleteId(d.id)}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </Card>
              );
            })}
          </div>
        )}

        {/* Edit Dialog */}
        <Dialog open={editingDate !== null} onOpenChange={(open) => !open && setEditingDate(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Editar Data Importante</DialogTitle>
            </DialogHeader>
            {editingDate && renderFormFields(editingDate, (v) => setEditingDate({ ...editingDate, ...v }))}
            <DialogFooter>
              <Button variant="outline" onClick={() => setEditingDate(null)}>Cancelar</Button>
              <Button onClick={handleEditSave}>Salvar</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <AlertDialog open={deleteId !== null} onOpenChange={(open) => !open && setDeleteId(null)}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Remover data?</AlertDialogTitle>
              <AlertDialogDescription>Esta ação não pode ser desfeita.</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancelar</AlertDialogCancel>
              <AlertDialogAction onClick={handleDelete}>Remover</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </div>
  );
};

export default ImportantDates;
