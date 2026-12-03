import { useState, useMemo, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Loader2, Search, CalendarClock, ArrowRight } from "lucide-react";
import { format, addMonths, addWeeks, addDays } from "date-fns";
import { parseDateToLocal } from "@/lib/utils";
import { ScrollArea } from "@/components/ui/scroll-area";

interface BulkFixDatesDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  transactionType: "income" | "expense";
  /** Pre-selected transaction IDs (from selection mode) */
  selectedIds?: Set<string>;
  onSuccess?: () => void;
}

type IntervalType = "monthly" | "weekly" | "biweekly" | "daily";

export const BulkFixDatesDialog = ({ open, onOpenChange, transactionType, selectedIds, onSuccess }: BulkFixDatesDialogProps) => {
  const [searchTerm, setSearchTerm] = useState("");
  const [transactions, setTransactions] = useState<any[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [isApplying, setIsApplying] = useState(false);
  const [startDate, setStartDate] = useState("");
  const [interval, setInterval] = useState<IntervalType>("monthly");
  const [hasSearched, setHasSearched] = useState(false);
  const queryClient = useQueryClient();

  const table = transactionType === "income" ? "incomes" : "expenses";
  const hasPreselection = selectedIds && selectedIds.size > 0;

  // Load pre-selected transactions when dialog opens
  useEffect(() => {
    if (open && hasPreselection) {
      loadPreselected();
    }
  }, [open, hasPreselection]);

  const loadPreselected = async () => {
    if (!selectedIds || selectedIds.size === 0) return;
    setIsSearching(true);
    setHasSearched(true);
    try {
      const ids = Array.from(selectedIds);
      const { data, error } = await supabase
        .from(table)
        .select("id, description, date, amount, category")
        .in("id", ids)
        .order("date", { ascending: true });
      if (error) throw error;
      setTransactions(data || []);
      if (data?.length && !startDate) {
        setStartDate(data[0].date);
      }
    } catch {
      toast.error("Erro ao carregar transações");
    } finally {
      setIsSearching(false);
    }
  };

  const handleSearch = async () => {
    if (!searchTerm.trim()) return;
    setIsSearching(true);
    setHasSearched(true);
    try {
      const { data, error } = await supabase
        .from(table)
        .select("id, description, date, amount, category")
        .ilike("description", `%${searchTerm.trim()}%`)
        .order("date", { ascending: true })
        .limit(200);
      if (error) throw error;
      setTransactions(data || []);
      if (data?.length && !startDate) {
        setStartDate(data[0].date);
      }
    } catch {
      toast.error("Erro ao buscar transações");
    } finally {
      setIsSearching(false);
    }
  };

  const preview = useMemo(() => {
    if (!startDate || !transactions.length) return [];
    return transactions.map((t, i) => {
      let newDate: Date;
      const base = new Date(startDate + "T12:00:00");
      switch (interval) {
        case "monthly": newDate = addMonths(base, i); break;
        case "weekly": newDate = addWeeks(base, i); break;
        case "biweekly": newDate = addWeeks(base, i * 2); break;
        case "daily": newDate = addDays(base, i); break;
      }
      return {
        ...t,
        oldDate: t.date,
        newDate: format(newDate, "yyyy-MM-dd"),
        newDateDisplay: format(newDate, "dd/MM/yyyy"),
        oldDateDisplay: format(parseDateToLocal(t.date), "dd/MM/yyyy"),
      };
    });
  }, [transactions, startDate, interval]);

  const handleApply = async () => {
    if (!preview.length) return;
    setIsApplying(true);
    try {
      const batchSize = 50;
      for (let i = 0; i < preview.length; i += batchSize) {
        const batch = preview.slice(i, i + batchSize);
        await Promise.all(
          batch.map((t) => supabase.from(table).update({ date: t.newDate }).eq("id", t.id))
        );
      }
      queryClient.invalidateQueries({ queryKey: [transactionType === "income" ? "incomes" : "expenses"] });
      toast.success(`${preview.length} datas corrigidas com sucesso`);
      onOpenChange(false);
      onSuccess?.();
      resetState();
    } catch {
      toast.error("Erro ao corrigir datas");
    } finally {
      setIsApplying(false);
    }
  };

  const resetState = () => {
    setSearchTerm("");
    setTransactions([]);
    setStartDate("");
    setHasSearched(false);
  };

  const changedCount = preview.filter((t) => t.oldDate !== t.newDate).length;

  return (
    <Dialog open={open} onOpenChange={(v) => { onOpenChange(v); if (!v) resetState(); }}>
      <DialogContent className="max-w-lg max-h-[90vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CalendarClock className="h-5 w-5" />
            Corrigir Datas em Sequência
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 flex-1 overflow-hidden flex flex-col">
          {/* Search - only show when no preselection */}
          {!hasPreselection && (
            <div className="space-y-2">
              <Label>Buscar por descrição</Label>
              <div className="flex gap-2">
                <Input
                  placeholder="Ex: Vivo - iPhone"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleSearch()}
                />
                <Button onClick={handleSearch} disabled={isSearching || !searchTerm.trim()} size="icon" variant="outline">
                  {isSearching ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
                </Button>
              </div>
            </div>
          )}

          {isSearching && (
            <div className="flex items-center justify-center py-4">
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            </div>
          )}

          {hasSearched && !isSearching && transactions.length === 0 && (
            <p className="text-sm text-muted-foreground text-center py-4">Nenhuma transação encontrada.</p>
          )}

          {transactions.length > 0 && (
            <>
              <p className="text-sm text-muted-foreground">
                {transactions.length} transação(ões) {hasPreselection ? "selecionada(s)" : "encontrada(s)"}
              </p>

              {/* Config */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-xs">Data inicial</Label>
                  <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">Intervalo</Label>
                  <Select value={interval} onValueChange={(v) => setInterval(v as IntervalType)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="monthly">Mensal</SelectItem>
                      <SelectItem value="biweekly">Quinzenal</SelectItem>
                      <SelectItem value="weekly">Semanal</SelectItem>
                      <SelectItem value="daily">Diário</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Preview */}
              {preview.length > 0 && (
                <div className="space-y-1.5">
                  <Label className="text-xs">Prévia ({changedCount} alteração(ões))</Label>
                  <ScrollArea className="h-[240px] rounded-md border">
                    <div className="p-2 space-y-1">
                      {preview.map((t, i) => {
                        const changed = t.oldDate !== t.newDate;
                        return (
                          <div key={t.id} className={`flex items-center gap-2 text-xs p-1.5 rounded ${changed ? "bg-accent/50" : ""}`}>
                            <span className="text-muted-foreground w-5 text-right">{i + 1}.</span>
                            <span className={`font-mono ${changed ? "text-destructive line-through" : "text-muted-foreground"}`}>
                              {t.oldDateDisplay}
                            </span>
                            {changed && (
                              <>
                                <ArrowRight className="h-3 w-3 text-muted-foreground shrink-0" />
                                <span className="font-mono text-foreground font-medium">{t.newDateDisplay}</span>
                              </>
                            )}
                            <span className="truncate text-muted-foreground ml-auto">{t.description}</span>
                          </div>
                        );
                      })}
                    </div>
                  </ScrollArea>
                </div>
              )}
            </>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => { onOpenChange(false); resetState(); }} disabled={isApplying}>
            Cancelar
          </Button>
          <Button onClick={handleApply} disabled={isApplying || changedCount === 0}>
            {isApplying && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Corrigir {changedCount} data{changedCount !== 1 ? "s" : ""}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
