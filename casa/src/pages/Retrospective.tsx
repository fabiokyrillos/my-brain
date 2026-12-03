import { useState, useMemo } from "react";
import { useRetrospectiveEvents, RetrospectiveEvent } from "@/hooks/useRetrospectiveEvents";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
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
import { Plus, Trash2, Eye, EyeOff, Heart, User, Users, Pencil, Sparkles, Gift, Calendar as CalendarIcon, BarChart3, Clock } from "lucide-react";
import RetroTimeline from "@/components/RetroTimeline";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { toast } from "sonner";
import { cn, parseDateToLocal } from "@/lib/utils";
import { useHouseholdMembers, useHouseholdInvites } from "@/hooks/useHousehold";

const memberColors = [
  { color: "bg-sky-500/20 text-sky-300 border-sky-500/40", gradient: "from-sky-500/20 to-blue-500/10", statColor: "bg-sky-500" },
  { color: "bg-violet-500/20 text-violet-300 border-violet-500/40", gradient: "from-violet-500/20 to-purple-500/10", statColor: "bg-violet-500" },
  { color: "bg-amber-500/20 text-amber-300 border-amber-500/40", gradient: "from-amber-500/20 to-orange-500/10", statColor: "bg-amber-500" },
  { color: "bg-emerald-500/20 text-emerald-300 border-emerald-500/40", gradient: "from-emerald-500/20 to-green-500/10", statColor: "bg-emerald-500" },
];

const casalConfig = {
  color: "bg-pink-500/20 text-pink-300 border-pink-500/40",
  icon: <Heart className="h-3 w-3" />,
  gradient: "from-pink-500/20 to-rose-500/10",
  statColor: "bg-pink-500",
};

function useMarkerConfig() {
  const { data: members = [] } = useHouseholdMembers();
  const { data: invites = [] } = useHouseholdInvites();

  return useMemo(() => {
    const config: Record<string, { color: string; icon: React.ReactNode; gradient: string; statColor: string }> = {
      Casal: casalConfig,
    };

    // Add active members
    members.forEach((m: any, idx: number) => {
      const name = m.profiles?.display_name || "Membro";
      const style = memberColors[idx % memberColors.length];
      config[name] = { ...style, icon: <User className="h-3 w-3" /> };
    });

    // Add pending invites
    invites.forEach((inv: any, idx: number) => {
      const name = inv.display_name || inv.invited_email?.split("@")[0] || "Convidado";
      if (!config[name]) {
        const style = memberColors[(members.length + idx) % memberColors.length];
        config[name] = { ...style, icon: <User className="h-3 w-3" /> };
      }
    });

    return config;
  }, [members, invites]);
}

const EventCard = ({
  event,
  onToggle,
  onDelete,
  onEdit,
  markerConfig,
}: {
  event: RetrospectiveEvent;
  onToggle: () => void;
  onDelete: () => void;
  onEdit: () => void;
  markerConfig: Record<string, { color: string; icon: React.ReactNode; gradient: string; statColor: string }>;
}) => {
  const config = markerConfig[event.marker] || casalConfig;
  const displayDate = event.event_date || event.created_at;

  return (
    <Card className={`group relative overflow-hidden border-border/40 bg-gradient-to-br ${config.gradient} backdrop-blur-sm hover:border-border transition-all duration-300`}>
      <CardContent className="p-4">
        <div className="flex items-start gap-3">
          <Checkbox
            checked={event.is_in_pot}
            onCheckedChange={onToggle}
            className="mt-1 h-5 w-5"
          />
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap mb-2">
              <h3 className={`font-semibold text-base ${event.is_in_pot ? "line-through text-muted-foreground" : "text-foreground"}`}>
                {event.title}
              </h3>
              <Badge variant="outline" className={`${config.color} text-xs font-medium`}>
                {config.icon}
                <span className="ml-1">{event.marker}</span>
              </Badge>
            </div>
            {event.description && (
              <p className="text-sm text-muted-foreground leading-relaxed">{event.description}</p>
            )}
            <p className="text-xs text-muted-foreground/60 mt-3 flex items-center gap-1">
              <CalendarIcon className="h-3 w-3" />
              {format(event.event_date ? parseDateToLocal(event.event_date) : new Date(event.created_at), "dd 'de' MMMM 'de' yyyy", { locale: ptBR })}
            </p>
          </div>
          <div className="flex flex-col gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
            <Button
              variant="ghost"
              size="icon"
              onClick={onEdit}
              className="h-8 w-8 text-muted-foreground hover:text-primary"
            >
              <Pencil className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={onDelete}
              className="h-8 w-8 text-muted-foreground hover:text-destructive"
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

const Retrospective = () => {
  const currentYear = new Date().getFullYear();
  const [selectedYear, setSelectedYear] = useState<number>(currentYear);
  const { events, pendingEvents, hiddenEvents, isLoading, addEvent, updateEvent, toggleInPot, deleteEvent } = useRetrospectiveEvents(selectedYear);
  const markerConfig = useMarkerConfig();
  const markerNames = Object.keys(markerConfig);

  // Form state
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [marker, setMarker] = useState<string>("");
  const [eventDate, setEventDate] = useState<Date | undefined>(undefined);
  const [isFormOpen, setIsFormOpen] = useState(false);

  // Edit dialog state
  const [editingEvent, setEditingEvent] = useState<RetrospectiveEvent | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editMarker, setEditMarker] = useState("");
  const [editEventDate, setEditEventDate] = useState<Date | undefined>(undefined);

  // Delete confirmation state
  const [deleteConfirmEvent, setDeleteConfirmEvent] = useState<RetrospectiveEvent | null>(null);

  // Draw state
  const [drawnEvent, setDrawnEvent] = useState<RetrospectiveEvent | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);

  const years = Array.from({ length: 5 }, (_, i) => currentYear - i);

  // Statistics - dynamic based on markers used in events
  const usedMarkers = [...new Set(events.map(e => e.marker))];
  const stats: Record<string, number> = {};
  usedMarkers.forEach(m => { stats[m] = events.filter(e => e.marker === m).length; });
  const totalEvents = events.length;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !marker) return;

    addEvent.mutate({ 
      title: title.trim(), 
      description: description.trim(), 
      marker,
      event_date: eventDate ? format(eventDate, "yyyy-MM-dd") : null
    });
    setTitle("");
    setDescription("");
    setMarker("");
    setEventDate(undefined);
    setIsFormOpen(false);
  };

  const handleEditSubmit = () => {
    if (!editingEvent || !editTitle.trim() || !editMarker) return;

    updateEvent.mutate({
      id: editingEvent.id,
      title: editTitle.trim(),
      description: editDescription.trim(),
      marker: editMarker,
      event_date: editEventDate ? format(editEventDate, "yyyy-MM-dd") : null
    });
    setEditingEvent(null);
  };

  const openEditDialog = (event: RetrospectiveEvent) => {
    setEditingEvent(event);
    setEditTitle(event.title);
    setEditDescription(event.description || "");
    setEditMarker(event.marker);
    setEditEventDate(event.event_date ? parseDateToLocal(event.event_date) : undefined);
  };

  const handleDeleteConfirm = () => {
    if (deleteConfirmEvent) {
      deleteEvent.mutate(deleteConfirmEvent.id);
      setDeleteConfirmEvent(null);
    }
  };

  const handleDraw = () => {
    if (hiddenEvents.length === 0) {
      toast.error("Nenhum evento no potinho para sortear!");
      return;
    }

    setIsDrawing(true);
    setDrawnEvent(null);

    let iterations = 0;
    const maxIterations = 15;
    const interval = setInterval(() => {
      const randomIndex = Math.floor(Math.random() * hiddenEvents.length);
      setDrawnEvent(hiddenEvents[randomIndex]);
      iterations++;

      if (iterations >= maxIterations) {
        clearInterval(interval);
        setIsDrawing(false);
        const finalIndex = Math.floor(Math.random() * hiddenEvents.length);
        setDrawnEvent(hiddenEvents[finalIndex]);
        toast.success("Evento sorteado! 🎉");
      }
    }, 100);
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold flex items-center gap-2">
            <Sparkles className="h-7 w-7 text-primary" />
            Retrospectiva
          </h1>
          <p className="text-muted-foreground mt-1">Momentos marcantes do ano</p>
        </div>

        <div className="flex items-center gap-3">
          <Select value={selectedYear.toString()} onValueChange={(v) => setSelectedYear(Number(v))}>
            <SelectTrigger className="w-32 bg-card border-border">
              <CalendarIcon className="h-4 w-4 mr-2 text-muted-foreground" />
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {years.map((year) => (
                <SelectItem key={year} value={year.toString()}>
                  {year}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Enhanced Statistics */}
      {totalEvents > 0 && (
        <Card className="border-border/40 bg-card/60 backdrop-blur-sm">
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-4">
              <BarChart3 className="h-5 w-5 text-primary" />
              <h3 className="font-semibold">Estatísticas de {selectedYear}</h3>
              <span className="text-sm text-muted-foreground ml-auto">{totalEvents} evento{totalEvents !== 1 ? 's' : ''}</span>
            </div>
            <div className={`grid gap-4 mb-4`} style={{ gridTemplateColumns: `repeat(${Math.min(usedMarkers.length, 4)}, 1fr)` }}>
              {usedMarkers.map((key) => {
                const config = markerConfig[key] || casalConfig;
                const percentage = totalEvents > 0 ? (stats[key] / totalEvents) * 100 : 0;
                return (
                  <div key={key} className="text-center">
                    <div className="flex items-center justify-center gap-1 mb-2">
                      <Badge variant="outline" className={`${config.color} text-xs`}>
                        {config.icon}
                        <span className="ml-1">{key}</span>
                      </Badge>
                    </div>
                    <p className="text-2xl font-bold">{stats[key]}</p>
                    <div className="w-full bg-muted rounded-full h-1.5 mt-2">
                      <div 
                        className={`${config.statColor} h-1.5 rounded-full transition-all duration-500`} 
                        style={{ width: `${percentage}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
            {/* Summary sentence */}
            <div className="text-xs text-muted-foreground text-center border-t border-border pt-3 mt-3">
              {usedMarkers.map((key, idx) => (
                <span key={key}>
                  {idx > 0 && " • "}
                  {key === "Casal" ? "💕" : "👤"} {stats[key]} de {key}
                </span>
              ))}
              {events.filter(e => e.is_in_pot).length > 0 && (
                <span> • 🫙 {events.filter(e => e.is_in_pot).length} no potinho</span>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Add Event Form */}
      <Card className="border-border/40 bg-card/60 backdrop-blur-sm">
        <CardContent className="p-4">
          {!isFormOpen ? (
            <Button
              variant="ghost"
              className="w-full justify-start text-muted-foreground hover:text-foreground h-12"
              onClick={() => setIsFormOpen(true)}
            >
              <Plus className="h-5 w-5 mr-2" />
              Adicionar novo evento...
            </Button>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <Input
                  placeholder="Título do evento"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="bg-background/50 border-border"
                  autoFocus
                />
                <Select value={marker} onValueChange={setMarker}>
                  <SelectTrigger className="bg-background/50 border-border">
                    <SelectValue placeholder="Quem está marcando?" />
                  </SelectTrigger>
                  <SelectContent>
                    {markerNames.map((name) => {
                      const cfg = markerConfig[name];
                      return (
                        <SelectItem key={name} value={name}>
                          <span className="flex items-center gap-2">
                            {cfg.icon} {name}
                          </span>
                        </SelectItem>
                      );
                    })}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      className={cn(
                        "justify-start text-left font-normal bg-background/50 border-border",
                        !eventDate && "text-muted-foreground"
                      )}
                    >
                      <CalendarIcon className="mr-2 h-4 w-4" />
                      {eventDate ? format(eventDate, "dd/MM/yyyy") : "Data do evento (opcional)"}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar
                      mode="single"
                      selected={eventDate}
                      onSelect={setEventDate}
                      initialFocus
                      locale={ptBR}
                      className={cn("p-3 pointer-events-auto")}
                    />
                  </PopoverContent>
                </Popover>
              </div>
              <Textarea
                placeholder="Descrição (opcional)"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="bg-background/50 border-border resize-none"
                rows={2}
              />
              <div className="flex gap-2">
                <Button type="submit" disabled={!title.trim() || !marker || addEvent.isPending}>
                  <Plus className="h-4 w-4 mr-2" />
                  Adicionar
                </Button>
                <Button type="button" variant="ghost" onClick={() => { setIsFormOpen(false); setEventDate(undefined); }}>
                  Cancelar
                </Button>
              </div>
            </form>
          )}
        </CardContent>
      </Card>

      {/* Draw Section */}
      {hiddenEvents.length > 0 && (
        <Card className="border-primary/30 bg-gradient-to-br from-primary/10 to-accent/5">
          <CardContent className="p-6">
            <div className="flex flex-col sm:flex-row items-center gap-4">
              <div className="flex-1 text-center sm:text-left">
                <h3 className="font-semibold text-lg flex items-center gap-2 justify-center sm:justify-start">
                  <Gift className="h-5 w-5 text-primary" />
                  Potinho de Memórias
                </h3>
                <p className="text-sm text-muted-foreground mt-1">
                  {hiddenEvents.length} evento{hiddenEvents.length !== 1 ? 's' : ''} guardado{hiddenEvents.length !== 1 ? 's' : ''} para reviver
                </p>
              </div>
              <Button
                onClick={handleDraw}
                disabled={isDrawing}
                className="gradient-primary text-primary-foreground font-semibold px-6"
              >
                <Sparkles className={`h-4 w-4 mr-2 ${isDrawing ? 'animate-spin' : ''}`} />
                {isDrawing ? 'Sorteando...' : 'Sortear Evento'}
              </Button>
            </div>

            {drawnEvent && !isDrawing && (
              <div className="mt-4 p-4 rounded-lg bg-background/50 border border-primary/30">
                <p className="text-xs text-primary font-medium uppercase tracking-wide mb-2">🎉 Evento Sorteado</p>
                <h4 className="font-semibold text-lg">{drawnEvent.title}</h4>
                {drawnEvent.description && (
                  <p className="text-sm text-muted-foreground mt-1">{drawnEvent.description}</p>
                )}
                <Badge variant="outline" className={`${markerConfig[drawnEvent.marker].color} mt-2`}>
                  {markerConfig[drawnEvent.marker].icon}
                  <span className="ml-1">{drawnEvent.marker}</span>
                </Badge>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Events Tabs */}
      <Tabs defaultValue="timeline" className="w-full">
        <TabsList className="w-full sm:w-auto bg-card border border-border">
          <TabsTrigger value="timeline" className="flex-1 sm:flex-none flex items-center gap-2">
            <Clock className="h-4 w-4" />
            <span className="hidden sm:inline">Timeline</span>
          </TabsTrigger>
          <TabsTrigger value="pending" className="flex-1 sm:flex-none flex items-center gap-2">
            <Eye className="h-4 w-4" />
            <span className="hidden sm:inline">Pendentes</span>
            <Badge variant="secondary" className="ml-1 h-5 px-1.5">{pendingEvents.length}</Badge>
          </TabsTrigger>
          <TabsTrigger value="hidden" className="flex-1 sm:flex-none flex items-center gap-2">
            <EyeOff className="h-4 w-4" />
            <span className="hidden sm:inline">No Potinho</span>
            <Badge variant="secondary" className="ml-1 h-5 px-1.5">{hiddenEvents.length}</Badge>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="timeline" className="mt-4">
          <RetroTimeline events={events} />
        </TabsContent>

        <TabsContent value="pending" className="mt-4">
          {isLoading ? (
            <div className="text-center py-12 text-muted-foreground">Carregando eventos...</div>
          ) : pendingEvents.length === 0 ? (
            <Card className="border-dashed border-border/60 bg-card/30">
              <CardContent className="py-12 text-center">
                <Sparkles className="h-10 w-10 mx-auto text-muted-foreground/40 mb-3" />
                <p className="text-muted-foreground">Nenhum evento pendente</p>
                <p className="text-sm text-muted-foreground/60 mt-1">Adicione seu primeiro momento marcante!</p>
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-3">
              {pendingEvents.map((event) => (
                <EventCard
                  key={event.id}
                  event={event}
                  markerConfig={markerConfig}
                  onToggle={() => toggleInPot.mutate({ id: event.id, is_in_pot: true })}
                  onDelete={() => setDeleteConfirmEvent(event)}
                  onEdit={() => openEditDialog(event)}
                />
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="hidden" className="mt-4">
          {hiddenEvents.length === 0 ? (
            <Card className="border-dashed border-border/60 bg-card/30">
              <CardContent className="py-12 text-center">
                <Gift className="h-10 w-10 mx-auto text-muted-foreground/40 mb-3" />
                <p className="text-muted-foreground">Nenhum evento no potinho</p>
                <p className="text-sm text-muted-foreground/60 mt-1">Marque eventos como concluídos para guardá-los aqui</p>
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-3">
              {hiddenEvents.map((event) => (
                <EventCard
                  key={event.id}
                  event={event}
                  markerConfig={markerConfig}
                  onToggle={() => toggleInPot.mutate({ id: event.id, is_in_pot: false })}
                  onDelete={() => setDeleteConfirmEvent(event)}
                  onEdit={() => openEditDialog(event)}
                />
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* Edit Dialog */}
      <Dialog open={!!editingEvent} onOpenChange={(open) => !open && setEditingEvent(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Editar Evento</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <Input
              placeholder="Título do evento"
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
            />
            <Select value={editMarker} onValueChange={setEditMarker}>
              <SelectTrigger>
                <SelectValue placeholder="Quem está marcando?" />
              </SelectTrigger>
              <SelectContent>
                {markerNames.map((name) => {
                  const cfg = markerConfig[name];
                  return (
                    <SelectItem key={name} value={name}>
                      <span className="flex items-center gap-2">
                        {cfg.icon} {name}
                      </span>
                    </SelectItem>
                  );
                })}
              </SelectContent>
            </Select>
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  className={cn(
                    "w-full justify-start text-left font-normal",
                    !editEventDate && "text-muted-foreground"
                  )}
                >
                  <CalendarIcon className="mr-2 h-4 w-4" />
                  {editEventDate ? format(editEventDate, "dd/MM/yyyy") : "Data do evento (opcional)"}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <Calendar
                  mode="single"
                  selected={editEventDate}
                  onSelect={setEditEventDate}
                  initialFocus
                  locale={ptBR}
                  className={cn("p-3 pointer-events-auto")}
                />
              </PopoverContent>
            </Popover>
            <Textarea
              placeholder="Descrição (opcional)"
              value={editDescription}
              onChange={(e) => setEditDescription(e.target.value)}
              rows={3}
            />
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setEditingEvent(null)}>
              Cancelar
            </Button>
            <Button onClick={handleEditSubmit} disabled={!editTitle.trim() || !editMarker || updateEvent.isPending}>
              Salvar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={!!deleteConfirmEvent} onOpenChange={(open) => !open && setDeleteConfirmEvent(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir evento?</AlertDialogTitle>
            <AlertDialogDescription>
              Tem certeza que deseja excluir "{deleteConfirmEvent?.title}"? Esta ação não pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteConfirm} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default Retrospective;
