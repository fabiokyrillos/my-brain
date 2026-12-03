import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { X, StickyNote, Plus, History } from "lucide-react";
import { Link } from "react-router-dom";
import { useSharedNotes, useCreateSharedNote, useToggleSharedNote, useDeleteSharedNote } from "@/hooks/useSharedNotes";
import type { SharedNote } from "@/hooks/useSharedNotes";
import { formatDistanceToNow } from "date-fns";
import { ptBR } from "date-fns/locale";

const NoteItem = ({ note, onToggle, onDelete }: {
  note: SharedNote;
  onToggle: () => void;
  onDelete: () => void;
}) => {
  const name = note.profiles?.display_name || "Usuário";
  const initials = name.slice(0, 1).toUpperCase();
  const timeAgo = formatDistanceToNow(new Date(note.created_at), { addSuffix: true, locale: ptBR });

  return (
    <div className="flex items-start gap-2.5 group py-1.5">
      <Button
        size="sm"
        variant="ghost"
        className="h-6 px-2 text-xs shrink-0 mt-0.5 text-primary hover:bg-primary/10"
        onClick={onToggle}
      >
        Concluir
      </Button>
      <div className="flex-1 min-w-0">
        <span className="text-sm">{note.content}</span>
        <div className="flex items-center gap-1.5 mt-0.5">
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
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
};

const SharedNotesWidget = () => {
  const [newNote, setNewNote] = useState("");
  const { data: notes = [] } = useSharedNotes();
  const createNote = useCreateSharedNote();
  const toggleNote = useToggleSharedNote();
  const deleteNote = useDeleteSharedNote();

  const handleAdd = () => {
    const trimmed = newNote.trim();
    if (!trimmed) return;
    createNote.mutate(trimmed);
    setNewNote("");
  };

  const pendingNotes = notes.filter((n) => !n.is_done);
  const doneCount = notes.filter((n) => n.is_done).length;

  return (
    <Card className="p-4 border-border space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <StickyNote className="h-4 w-4 text-primary" />
          <h3 className="text-sm font-semibold">Mural do Casal</h3>
        </div>
        {doneCount > 0 && (
          <Link
            to="/casa/mural-historico"
            className="flex items-center gap-1 text-xs text-muted-foreground hover:text-primary transition-colors"
          >
            <History className="h-3.5 w-3.5" />
            <span>Histórico ({doneCount})</span>
          </Link>
        )}
      </div>

      <div className="flex gap-2">
        <Input
          placeholder="Novo recado..."
          value={newNote}
          onChange={(e) => setNewNote(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleAdd()}
          className="h-8 text-sm bg-secondary border-border"
        />
        <Button size="sm" variant="ghost" className="h-8 px-2" onClick={handleAdd} disabled={!newNote.trim()}>
          <Plus className="h-4 w-4" />
        </Button>
      </div>

      {pendingNotes.length === 0 && doneCount === 0 && (
        <p className="text-xs text-muted-foreground text-center py-2">Nenhum recado ainda 📝</p>
      )}

      {pendingNotes.length === 0 && doneCount > 0 && (
        <p className="text-xs text-muted-foreground text-center py-2">Tudo concluído! ✅</p>
      )}

      <div className="space-y-1">
        {pendingNotes.map((note) => (
          <NoteItem
            key={note.id}
            note={note}
            onToggle={() => toggleNote.mutate({ id: note.id, is_done: true })}
            onDelete={() => deleteNote.mutate(note.id)}
          />
        ))}
      </div>
    </Card>
  );
};

export default SharedNotesWidget;
