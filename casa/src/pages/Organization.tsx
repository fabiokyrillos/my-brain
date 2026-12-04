import { useState, useEffect, useRef, useMemo } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Plus, CalendarIcon, X, Filter, ArrowUpDown, AlertTriangle, Clock, CheckCircle2, Dice5 } from "lucide-react";
import { cn } from "@/lib/utils";
import { useOrganization, useUpdateOrganization, useDeleteOrganization, useCreateOrganization } from "@/hooks/useOrganization";
import { useCreateOrganizationRecord, useOrganizationRecords } from "@/hooks/useOrganizationRecords";
import { useHouseholdMembers, useHouseholdInvites } from "@/hooks/useHousehold";
import { format, parseISO, addDays, differenceInDays } from "date-fns";
import { ptBR } from "date-fns/locale";
import { toast } from "sonner";
import { OrganizationTaskCard } from "@/components/OrganizationTaskCard";
import {
  Dialog,
  DialogContent,
  DialogDescription,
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
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

type StatusFilter = "all" | "overdue" | "pending" | "ok";
type SortOption = "due" | "name" | "frequency";

const Organization = () => {
  const [searchQuery, setSearchQuery] = useState("");
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [sortBy, setSortBy] = useState<SortOption>("due");
  const [newTask, setNewTask] = useState({ title: "", frequency_days: 7 });
  const [editingTask, setEditingTask] = useState<{ id: string; title: string; frequency_days: number } | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [completeTaskId, setCompleteTaskId] = useState<string | null>(null);
  const [completedBy, setCompletedBy] = useState<string>("");
  const [completionDate, setCompletionDate] = useState<Date>(new Date());
  const [justCompletedId, setJustCompletedId] = useState<string | null>(null);
  const [isRaffleOpen, setIsRaffleOpen] = useState(false);
  const [raffleResult, setRaffleResult] = useState<string | null>(null);
  const [isRaffling, setIsRaffling] = useState(false);
  const raffleIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const completingRef = useRef(false);
  const [completing, setCompleting] = useState(false);
  const [raffleDisplay, setRaffleDisplay] = useState("?");

  const { data: tasks = [], isLoading } = useOrganization();
  const { data: allRecords = [] } = useOrganizationRecords();
  const { data: householdMembersData = [] } = useHouseholdMembers();
  const { data: householdInvites = [] } = useHouseholdInvites();
  const createTask = useCreateOrganization();
  const updateTask = useUpdateOrganization();
  const deleteTask = useDeleteOrganization();
  const createRecord = useCreateOrganizationRecord();

  const memberNames = useMemo(() => {
    const activeNames = (householdMembersData as any[])
      .map((m: any) => m.profiles?.display_name)
      .filter(Boolean) as string[];
    
    // Include pending invitees using display_name or email prefix
    const inviteNames = (householdInvites as any[])
      .map((inv: any) => {
        if (inv.display_name) return inv.display_name;
        const email = inv.invited_email || "";
        return email.split("@")[0].charAt(0).toUpperCase() + email.split("@")[0].slice(1);
      })
      .filter(Boolean) as string[];
    
    return [...activeNames, ...inviteNames];
  }, [householdMembersData, householdInvites]);

  const tasksWithStatus = tasks.map((task) => {
    const daysUntilDue = differenceInDays(parseISO(task.next_due_date), new Date());
    let status: "overdue" | "pending" | "ok" = "ok";
    if (daysUntilDue < 0) status = "overdue";
    else if (daysUntilDue <= 3) status = "pending";
    return { ...task, status, daysUntilDue };
  });

  const filteredByStatus = statusFilter === "all"
    ? tasksWithStatus
    : tasksWithStatus.filter(t => t.status === statusFilter);

  const filteredBySearch = filteredByStatus.filter((task) =>
    task.title.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const sortedTasks = [...filteredBySearch].sort((a, b) => {
    if (sortBy === "due") {
      if (a.status === "overdue" && b.status !== "overdue") return -1;
      if (b.status === "overdue" && a.status !== "overdue") return 1;
      return a.daysUntilDue - b.daysUntilDue;
    }
    if (sortBy === "name") return a.title.localeCompare(b.title);
    if (sortBy === "frequency") return a.frequency_days - b.frequency_days;
    return 0;
  });

  const statusCounts = {
    all: tasksWithStatus.length,
    overdue: tasksWithStatus.filter(t => t.status === "overdue").length,
    pending: tasksWithStatus.filter(t => t.status === "pending").length,
    ok: tasksWithStatus.filter(t => t.status === "ok").length,
  };

  const handleCompleteClick = (taskId: string) => {
    setCompleteTaskId(taskId);
    setCompletedBy("");
    setCompletionDate(new Date());
  };

  const handleCompleteConfirm = async () => {
    // One execution per confirmation. State alone cannot hold a second call
    // back: two activations of the button a few milliseconds apart both run
    // before React renders the disabled state, and each one wrote a record.
    if (completingRef.current) return;
    if (!completeTaskId || !completedBy) {
      toast.error("Selecione quem completou a tarefa");
      return;
    }

    const task = tasks.find((t) => t.id === completeTaskId);
    if (!task) return;

    completingRef.current = true;
    setCompleting(true);
    try {
      await createRecord.mutateAsync({
        organization_id: completeTaskId,
        completed_date: format(completionDate, "yyyy-MM-dd"),
        completed_by: completedBy,
      });

      const newDueDate = format(addDays(completionDate, task.frequency_days), "yyyy-MM-dd");
      await updateTask.mutateAsync({
        id: completeTaskId,
        next_due_date: newDueDate,
        status: "pending",
      });

      setJustCompletedId(completeTaskId);
      setTimeout(() => setJustCompletedId(null), 1500);
      setCompleteTaskId(null);
      toast.success("Ciclo reiniciado", {
        description: `Próxima execução em ${task.frequency_days} dias`,
      });
    } catch {
      toast.error("Erro ao concluir tarefa");
    } finally {
      completingRef.current = false;
      setCompleting(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteConfirmId) return;
    try {
      await deleteTask.mutateAsync(deleteConfirmId);
      setDeleteConfirmId(null);
      toast.success("Tarefa excluída!");
    } catch {
      toast.error("Erro ao excluir tarefa");
    }
  };

  const handleCreateTask = async () => {
    if (!newTask.title || !newTask.frequency_days) {
      toast.error("Preencha todos os campos");
      return;
    }

    try {
      const nextDueDate = format(addDays(new Date(), newTask.frequency_days), "yyyy-MM-dd");
      await createTask.mutateAsync({
        title: newTask.title,
        frequency_days: newTask.frequency_days,
        next_due_date: nextDueDate,
        status: "pending",
      });

      setNewTask({ title: "", frequency_days: 7 });
      setIsCreateOpen(false);
      toast.success("Tarefa criada!");
    } catch {
      toast.error("Erro ao criar tarefa");
    }
  };

  const handleEditSave = async () => {
    if (!editingTask || !editingTask.title.trim()) return;
    try {
      await updateTask.mutateAsync({
        id: editingTask.id,
        title: editingTask.title.trim(),
        frequency_days: editingTask.frequency_days,
      });
      setEditingTask(null);
      toast.success("Tarefa atualizada!");
    } catch {
      toast.error("Erro ao atualizar tarefa");
    }
  };

  const handleStartRaffle = () => {
    setIsRaffleOpen(true);
    setRaffleResult(null);
    setIsRaffling(true);
    setRaffleDisplay("?");

    const names = memberNames.length > 0 ? memberNames : ["Sem membros"];
    let count = 0;
    raffleIntervalRef.current = setInterval(() => {
      setRaffleDisplay(names[count % names.length]);
      count++;
    }, 120);

    setTimeout(() => {
      if (raffleIntervalRef.current) clearInterval(raffleIntervalRef.current);
      const winner = names[Math.floor(Math.random() * names.length)];
      setRaffleDisplay(winner);
      setRaffleResult(winner);
      setIsRaffling(false);
      import("canvas-confetti").then((mod) => {
        mod.default({ particleCount: 80, spread: 60, origin: { y: 0.6 } });
      });
    }, 2000);
  };

  return (
    <div className="flex-1 p-4 md:p-6 pb-24 md:pb-6 overflow-x-hidden overflow-y-auto">
      <div className="max-w-4xl mx-auto space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CalendarIcon className="h-6 w-6 text-primary" />
            <h1 className="text-2xl font-bold">Organização</h1>
          </div>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="outline" className="gap-1.5" onClick={handleStartRaffle}>
              <Dice5 className="h-4 w-4" />
              Sortear
            </Button>
            <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
              <DialogTrigger asChild>
                <Button size="sm" className="gap-1.5">
                  <Plus className="h-4 w-4" />
                  Nova tarefa
                </Button>
              </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Nova Tarefa</DialogTitle>
                <DialogDescription>Crie uma nova tarefa recorrente para organização da casa</DialogDescription>
              </DialogHeader>
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="title">Título da tarefa</Label>
                  <Input id="title" placeholder="Ex: Limpar cooktop" value={newTask.title} onChange={(e) => setNewTask({ ...newTask, title: e.target.value })} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="frequency">Frequência (dias)</Label>
                  <Input id="frequency" type="number" placeholder="7" value={newTask.frequency_days} onChange={(e) => setNewTask({ ...newTask, frequency_days: parseInt(e.target.value) || 7 })} />
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setIsCreateOpen(false)}>Cancelar</Button>
                <Button onClick={handleCreateTask}>Criar</Button>
              </DialogFooter>
            </DialogContent>
            </Dialog>
          </div>
        </div>

        {/* Status Summary */}
        {!isLoading && tasksWithStatus.length > 0 && (
          <div className="grid grid-cols-3 gap-2">
            <div className="flex items-center gap-2 rounded-lg bg-destructive/10 border border-destructive/20 px-3 py-2.5">
              <AlertTriangle className="h-4 w-4 text-destructive flex-shrink-0" />
              <div className="min-w-0">
                <p className="text-lg font-bold text-destructive leading-none">{statusCounts.overdue}</p>
                <p className="text-xs text-destructive/70 mt-0.5">Atrasadas</p>
              </div>
            </div>
            <div className="flex items-center gap-2 rounded-lg bg-amber-500/10 border border-amber-500/20 px-3 py-2.5">
              <Clock className="h-4 w-4 text-amber-500 flex-shrink-0" />
              <div className="min-w-0">
                <p className="text-lg font-bold text-amber-500 leading-none">{statusCounts.pending}</p>
                <p className="text-xs text-amber-500/70 mt-0.5">Próximas</p>
              </div>
            </div>
            <div className="flex items-center gap-2 rounded-lg bg-income/10 border border-income/20 px-3 py-2.5">
              <CheckCircle2 className="h-4 w-4 text-income flex-shrink-0" />
              <div className="min-w-0">
                <p className="text-lg font-bold text-income leading-none">{statusCounts.ok}</p>
                <p className="text-xs text-income/70 mt-0.5">Em dia</p>
              </div>
            </div>
          </div>
        )}

        {/* Hint */}
        <p className="text-xs text-muted-foreground/60 italic">
          Deslize para direita para concluir • Deslize para esquerda para editar
        </p>

        {/* Search + Filters */}
        <div className="space-y-3">
          <div className="relative">
            <Input
              placeholder="Buscar tarefa..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="bg-secondary border-border pr-9"
            />
            {searchQuery && (
              <button type="button" onClick={() => setSearchQuery("")} className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex items-center gap-1.5 flex-wrap">
              <Filter className="h-3.5 w-3.5 text-muted-foreground" />
              {([
                { key: "all" as StatusFilter, label: "Todas", count: statusCounts.all },
                { key: "overdue" as StatusFilter, label: "Atrasadas", count: statusCounts.overdue },
                { key: "pending" as StatusFilter, label: "Próximas", count: statusCounts.pending },
                { key: "ok" as StatusFilter, label: "Em dia", count: statusCounts.ok },
              ]).map(f => (
                <button
                  key={f.key}
                  onClick={() => setStatusFilter(f.key)}
                  className={cn(
                    "text-xs px-2.5 py-1 rounded-full border transition-colors",
                    statusFilter === f.key
                      ? "bg-primary/10 border-primary/40 text-primary font-medium"
                      : "bg-secondary/50 border-border text-muted-foreground hover:text-foreground"
                  )}
                >
                  {f.label} {f.count > 0 && <span className="ml-0.5">({f.count})</span>}
                </button>
              ))}
            </div>

            <div className="ml-auto flex items-center gap-1.5">
              <ArrowUpDown className="h-3.5 w-3.5 text-muted-foreground" />
              <Select value={sortBy} onValueChange={(v) => setSortBy(v as SortOption)}>
                <SelectTrigger className="h-7 w-[120px] text-xs bg-secondary border-border">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="due">Vencimento</SelectItem>
                  <SelectItem value="name">Nome</SelectItem>
                  <SelectItem value="frequency">Frequência</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>

        {/* Tasks List */}
        <div className="space-y-2">
          {isLoading ? (
            <Card className="p-8 text-center"><p className="text-muted-foreground">Carregando...</p></Card>
          ) : sortedTasks.length === 0 ? (
            <Card className="p-8 text-center">
              <p className="text-muted-foreground">
                {statusFilter !== "all" ? "Nenhuma tarefa com este filtro" : "Nenhuma tarefa encontrada. Crie uma para começar!"}
              </p>
            </Card>
          ) : (
            sortedTasks.map((task) => (
              <OrganizationTaskCard
                key={task.id}
                task={task}
                records={allRecords.filter((r) => r.organization_id === task.id)}
                onComplete={handleCompleteClick}
                onEdit={(t) => setEditingTask(t)}
                onDelete={(id) => setDeleteConfirmId(id)}
                justCompleted={justCompletedId === task.id}
              />
            ))
          )}
        </div>

        {/* Complete Task Dialog */}
        <Dialog open={completeTaskId !== null} onOpenChange={(open) => !open && setCompleteTaskId(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Registrar Execução</DialogTitle>
              <DialogDescription>O ciclo será reiniciado automaticamente após confirmar</DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="completed-by">Quem executou?</Label>
                <Select value={completedBy} onValueChange={setCompletedBy}>
                  <SelectTrigger id="completed-by"><SelectValue placeholder="Selecione..." /></SelectTrigger>
                  <SelectContent>
                    {memberNames.map((name) => (
                      <SelectItem key={name} value={name}>{name}</SelectItem>
                    ))}
                    {memberNames.length === 0 && (
                      <SelectItem value="Eu" disabled>Nenhum membro encontrado</SelectItem>
                    )}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Data</Label>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button variant="outline" className={cn("w-full justify-start text-left font-normal", !completionDate && "text-muted-foreground")}>
                      <CalendarIcon className="mr-2 h-4 w-4" />
                      {completionDate ? format(completionDate, "dd/MM/yyyy", { locale: ptBR }) : "Selecionar data"}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar mode="single" selected={completionDate} onSelect={(date) => date && setCompletionDate(date)} disabled={(date) => date > new Date()} initialFocus className="pointer-events-auto" />
                  </PopoverContent>
                </Popover>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setCompleteTaskId(null)}>Cancelar</Button>
              <Button onClick={handleCompleteConfirm} disabled={completing}>{completing ? "Gravando..." : "Concluir"}</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Edit Task Dialog */}
        <Dialog open={editingTask !== null} onOpenChange={(open) => !open && setEditingTask(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Editar Tarefa</DialogTitle>
              <DialogDescription>Altere o título ou a frequência da tarefa</DialogDescription>
            </DialogHeader>
            {editingTask && (
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label>Título</Label>
                  <Input value={editingTask.title} onChange={(e) => setEditingTask({ ...editingTask, title: e.target.value })} />
                </div>
                <div className="space-y-2">
                  <Label>Frequência (dias)</Label>
                  <Input type="number" value={editingTask.frequency_days} onChange={(e) => setEditingTask({ ...editingTask, frequency_days: parseInt(e.target.value) || 7 })} />
                </div>
              </div>
            )}
            <DialogFooter>
              <Button variant="outline" onClick={() => setEditingTask(null)}>Cancelar</Button>
              <Button onClick={handleEditSave}>Salvar</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Delete Confirmation */}
        <AlertDialog open={deleteConfirmId !== null} onOpenChange={(open) => !open && setDeleteConfirmId(null)}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Excluir tarefa?</AlertDialogTitle>
              <AlertDialogDescription>
                Esta ação não pode ser desfeita. Todo o histórico de conclusões desta tarefa será perdido.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancelar</AlertDialogCancel>
              <AlertDialogAction onClick={handleDeleteConfirm} className="bg-destructive hover:bg-destructive/90">
                Excluir
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* Raffle Dialog */}
        <Dialog open={isRaffleOpen} onOpenChange={(open) => { if (!isRaffling) setIsRaffleOpen(open); }}>
          <DialogContent className="max-w-xs text-center">
            <DialogHeader>
              <DialogTitle>🎲 Quem faz?</DialogTitle>
            </DialogHeader>
            <div className="py-8">
              <div className={`text-4xl font-bold transition-all ${isRaffling ? "animate-pulse" : ""}`}>
                {raffleDisplay}
              </div>
              {raffleResult && !isRaffling && (
                <p className="text-sm text-muted-foreground mt-4">
                  {raffleResult} foi sorteado(a)! 🎉
                </p>
              )}
            </div>
            <DialogFooter className="sm:justify-center">
              {!isRaffling && (
                <Button variant="outline" onClick={() => setIsRaffleOpen(false)}>Fechar</Button>
              )}
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
};

export default Organization;
