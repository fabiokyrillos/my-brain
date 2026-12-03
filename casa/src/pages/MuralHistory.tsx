import { useState, useMemo } from "react";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { History, Undo2, X, StickyNote, Search } from "lucide-react";
import { useSharedNotes, useToggleSharedNote, useDeleteSharedNote } from "@/hooks/useSharedNotes";
import type { SharedNote } from "@/hooks/useSharedNotes";
import { formatDistanceToNow, parseISO, isAfter, subDays, subMonths } from "date-fns";
import { ptBR } from "date-fns/locale";

const HistoryNoteItem = ({ note, onRestore, onDelete }: {
  note: SharedNote;
  onRestore: () => void;
  onDelete: () => void;
}) => {
  const name = note.profiles?.display_name || "Usuário";
  const initials = name.slice(0, 1).toUpperCase();
  const timeAgo = formatDistanceToNow(new Date(note.created_at), { addSuffix: true, locale: ptBR });

  return (
    <div className="flex items-start gap-3 group py-3 px-4 rounded-lg bg-secondary/50 hover:bg-secondary transition-colors">
      <button
        onClick={onRestore}
        title="Restaurar"
        className="mt-0.5 shrink-0 text-muted-foreground hover:text-primary transition-colors"
      >
        <Undo2 className="h-4 w-4" />
      </button>
      <div className="flex-1 min-w-0">
        <span className="text-sm line-through text-muted-foreground">
          {note.content}
        </span>
        <div className="flex items-center gap-1.5 mt-1">
          <Avatar className="h-4 w-4">
            {note.profiles?.avatar_url ? (
              <AvatarImage src={note.profiles.avatar_url} alt={name} />
            ) : null}
            <AvatarFallback className="text-[8px] bg-primary/10 text-primary font-medium">
              {initials}
            </AvatarFallback>
          </Avatar>
          <span className="text-xs text-muted-foreground">{name} · {timeAgo}</span>
        </div>
      </div>
      <button
        onClick={onDelete}
        className="opacity-0 group-hover:opacity-100 transition-opacity text-muted-foreground hover:text-destructive mt-0.5 shrink-0"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
};

const MuralHistory = () => {
  const { data: notes = [] } = useSharedNotes();
  const toggleNote = useToggleSharedNote();
  const deleteNote = useDeleteSharedNote();

  const [search, setSearch] = useState("");
  const [period, setPeriod] = useState("all");

  const doneNotes = notes.filter((n) => n.is_done);

  const filteredNotes = useMemo(() => {
    let result = doneNotes;

    // Search filter
    if (search.trim()) {
      const q = search.toLowerCase();
      result = result.filter((n) =>
        n.content.toLowerCase().includes(q) ||
        (n.profiles?.display_name || "").toLowerCase().includes(q)
      );
    }

    // Period filter
    const now = new Date();
    if (period === "7d") {
      result = result.filter((n) => isAfter(parseISO(n.created_at), subDays(now, 7)));
    } else if (period === "30d") {
      result = result.filter((n) => isAfter(parseISO(n.created_at), subDays(now, 30)));
    } else if (period === "3m") {
      result = result.filter((n) => isAfter(parseISO(n.created_at), subMonths(now, 3)));
    }

    return result;
  }, [doneNotes, search, period]);

  return (
    <div className="container max-w-2xl mx-auto p-4 md:p-6 space-y-4">
      <div className="flex items-center gap-2">
        <History className="h-5 w-5 text-primary" />
        <h1 className="text-lg font-bold">Histórico do Mural</h1>
        <span className="text-xs text-muted-foreground bg-secondary px-2 py-0.5 rounded-full">
          {doneNotes.length}
        </span>
      </div>

      {/* Filters */}
      {doneNotes.length > 0 && (
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Buscar recados..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-8 h-9 text-sm"
            />
          </div>
          <Select value={period} onValueChange={setPeriod}>
            <SelectTrigger className="w-[130px] h-9 text-sm">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos</SelectItem>
              <SelectItem value="7d">Última semana</SelectItem>
              <SelectItem value="30d">Último mês</SelectItem>
              <SelectItem value="3m">Últimos 3 meses</SelectItem>
            </SelectContent>
          </Select>
        </div>
      )}

      {filteredNotes.length === 0 ? (
        <Card className="p-8 border-border flex flex-col items-center gap-2 text-center">
          <StickyNote className="h-8 w-8 text-muted-foreground/50" />
          <p className="text-sm text-muted-foreground">
            {doneNotes.length === 0 ? "Nenhum recado concluído ainda" : "Nenhum resultado encontrado"}
          </p>
        </Card>
      ) : (
        <div className="space-y-2">
          {filteredNotes.map((note) => (
            <HistoryNoteItem
              key={note.id}
              note={note}
              onRestore={() => toggleNote.mutate({ id: note.id, is_done: false })}
              onDelete={() => deleteNote.mutate(note.id)}
            />
          ))}
        </div>
      )}
    </div>
  );
};

export default MuralHistory;
