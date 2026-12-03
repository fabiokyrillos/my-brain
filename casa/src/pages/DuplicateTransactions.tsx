import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { AlertTriangle, ChevronLeft, ChevronRight, Trash2, EyeOff, Eye } from "lucide-react";
import { format, startOfMonth, endOfMonth, addMonths } from "date-fns";
import { ptBR } from "date-fns/locale";
import { toast } from "sonner";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

interface RawTransaction {
  id: string;
  description: string;
  category: string;
  amount: number;
  date: string;
  created_by_name?: string | null;
}

interface DuplicateGroup {
  key: string;
  description: string;
  amount: number;
  type: "income" | "expense";
  items: (RawTransaction & { type: "income" | "expense" })[];
  isDismissed: boolean;
}

const DuplicateTransactions = () => {
  const [allMonths, setAllMonths] = useState(true);
  const [currentDate, setCurrentDate] = useState(new Date());
  const [showDismissed, setShowDismissed] = useState(false);
  const queryClient = useQueryClient();

  const startDate = allMonths ? undefined : format(startOfMonth(currentDate), "yyyy-MM-dd");
  const endDate = allMonths ? undefined : format(endOfMonth(currentDate), "yyyy-MM-dd");

  const { data: incomes } = useQuery({
    queryKey: ["incomes-dup", startDate, endDate],
    queryFn: async () => {
      let q = supabase
        .from("incomes")
        .select("id, description, category, amount, date, created_by_name")
        .order("date", { ascending: true });
      if (startDate && endDate) {
        q = q.gte("date", startDate).lte("date", endDate);
      }
      const { data, error } = await q;
      if (error) throw error;
      return data || [];
    },
  });

  const { data: expenses } = useQuery({
    queryKey: ["expenses-dup", startDate, endDate],
    queryFn: async () => {
      let q = supabase
        .from("expenses")
        .select("id, description, category, amount, date, created_by_name")
        .order("date", { ascending: true });
      if (startDate && endDate) {
        q = q.gte("date", startDate).lte("date", endDate);
      }
      const { data, error } = await q;
      if (error) throw error;
      return data || [];
    },
  });

  const { data: dismissedKeys } = useQuery({
    queryKey: ["dismissed-duplicates"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("dismissed_duplicates")
        .select("duplicate_key");
      if (error) throw error;
      return new Set((data || []).map((d) => d.duplicate_key));
    },
  });

  const getMonthKey = (date: string) => date.substring(0, 7);

  const duplicateGroups = useMemo(() => {
    const groups: DuplicateGroup[] = [];
    const map = new Map<string, DuplicateGroup>();
    const dismissed = dismissedKeys || new Set<string>();

    const process = (items: RawTransaction[], type: "income" | "expense") => {
      // Group by month + description + amount
      const monthMap = new Map<string, RawTransaction[]>();
      for (const item of items) {
        const mk = `${getMonthKey(item.date)}|${type}|${item.description.toLowerCase().trim()}|${Number(item.amount)}`;
        if (!monthMap.has(mk)) monthMap.set(mk, []);
        monthMap.get(mk)!.push(item);
      }

      for (const [mk, monthItems] of monthMap) {
        if (monthItems.length > 1) {
          const first = monthItems[0];
          const baseKey = `${type}|${first.description.toLowerCase().trim()}|${Number(first.amount)}`;
          const fullKey = mk; // includes month
          if (!map.has(fullKey)) {
            map.set(fullKey, {
              key: fullKey,
              description: first.description,
              amount: Number(first.amount),
              type,
              items: [],
              isDismissed: dismissed.has(fullKey),
            });
          }
          const group = map.get(fullKey)!;
          for (const item of monthItems) {
            group.items.push({ ...item, type, amount: Number(item.amount) });
          }
        }
      }
    };

    if (incomes) process(incomes, "income");
    if (expenses) process(expenses, "expense");

    for (const group of map.values()) {
      groups.push(group);
    }

    return groups.sort((a, b) => b.items.length - a.items.length);
  }, [incomes, expenses, dismissedKeys]);

  const visibleGroups = useMemo(
    () => (showDismissed ? duplicateGroups : duplicateGroups.filter((g) => !g.isDismissed)),
    [duplicateGroups, showDismissed]
  );

  const handleDelete = async (id: string, type: "income" | "expense") => {
    const table = type === "income" ? "incomes" : "expenses";
    const { error } = await supabase.from(table).delete().eq("id", id);
    if (error) {
      toast.error("Erro ao excluir transação");
    } else {
      toast.success("Transação excluída");
      queryClient.invalidateQueries({ queryKey: [`${type}s-dup`] });
      queryClient.invalidateQueries({ queryKey: [table] });
      queryClient.invalidateQueries({ queryKey: [`${type}s`] });
    }
  };

  const handleDismiss = async (key: string) => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const { data: profile } = await supabase
      .from("profiles")
      .select("household_id")
      .eq("user_id", user.id)
      .single();

    const { error } = await supabase.from("dismissed_duplicates").insert({
      duplicate_key: key,
      user_id: user.id,
      household_id: profile?.household_id,
    });

    if (error) {
      toast.error("Erro ao ignorar duplicata");
    } else {
      toast.success("Duplicata ignorada");
      queryClient.invalidateQueries({ queryKey: ["dismissed-duplicates"] });
    }
  };

  const handleUndismiss = async (key: string) => {
    const { error } = await supabase
      .from("dismissed_duplicates")
      .delete()
      .eq("duplicate_key", key);

    if (error) {
      toast.error("Erro ao restaurar alerta");
    } else {
      toast.success("Alerta restaurado");
      queryClient.invalidateQueries({ queryKey: ["dismissed-duplicates"] });
    }
  };

  const totalActive = duplicateGroups.filter((g) => !g.isDismissed).reduce((s, g) => s + g.items.length - 1, 0);
  const totalDismissed = duplicateGroups.filter((g) => g.isDismissed).length;

  return (
    <div className="flex-1 p-4 md:p-6 pb-24 md:pb-6 overflow-x-hidden overflow-y-auto">
      <div className="max-w-4xl mx-auto space-y-4 md:space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-xl md:text-3xl font-bold">Transações Duplicadas</h1>
            <p className="text-muted-foreground text-sm mt-1">
              Transações com mesma descrição e valor no mesmo mês
            </p>
          </div>
        </div>

        {/* Controls */}
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2">
            <Switch id="all-months" checked={allMonths} onCheckedChange={setAllMonths} />
            <Label htmlFor="all-months" className="text-sm">Todos os meses</Label>
          </div>

          {!allMonths && (
            <div className="flex items-center gap-2">
              <Button variant="ghost" size="icon" onClick={() => setCurrentDate(addMonths(currentDate, -1))}>
                <ChevronLeft className="h-5 w-5" />
              </Button>
              <span className="text-base font-medium min-w-[160px] text-center capitalize">
                {format(currentDate, "MMMM yyyy", { locale: ptBR })}
              </span>
              <Button variant="ghost" size="icon" onClick={() => setCurrentDate(addMonths(currentDate, 1))}>
                <ChevronRight className="h-5 w-5" />
              </Button>
            </div>
          )}

          {totalDismissed > 0 && (
            <div className="flex items-center gap-2 ml-auto">
              <Switch id="show-dismissed" checked={showDismissed} onCheckedChange={setShowDismissed} />
              <Label htmlFor="show-dismissed" className="text-sm text-muted-foreground">
                Mostrar ignoradas ({totalDismissed})
              </Label>
            </div>
          )}
        </div>

        {/* Alert */}
        {totalActive > 0 && (
          <Card className="p-4 border-destructive/30 bg-destructive/5">
            <div className="flex items-center gap-3">
              <AlertTriangle className="h-5 w-5 text-destructive" />
              <div>
                <p className="font-medium">
                  {visibleGroups.filter((g) => !g.isDismissed).length} grupo(s) com possíveis duplicatas
                </p>
                <p className="text-sm text-muted-foreground">
                  {totalActive} transação(ões) potencialmente duplicada(s)
                </p>
              </div>
            </div>
          </Card>
        )}

        {visibleGroups.length === 0 && (
          <Card className="p-12 text-center">
            <p className="text-muted-foreground">Nenhuma duplicata encontrada. 🎉</p>
          </Card>
        )}

        {/* Groups */}
        <div className="space-y-4">
          {visibleGroups.map((group) => {
            const monthLabel = allMonths
              ? format(new Date(group.items[0].date + "T12:00:00"), "MMM/yy", { locale: ptBR })
              : null;

            return (
              <Card
                key={group.key}
                className={cn(
                  "overflow-hidden border-border",
                  group.isDismissed && "opacity-50"
                )}
              >
                <div className="p-4 bg-muted/30 border-b border-border flex items-center justify-between gap-2">
                  <div className="flex items-center gap-3 flex-wrap">
                    <Badge variant={group.type === "income" ? "default" : "destructive"} className="text-xs">
                      {group.type === "income" ? "Receita" : "Despesa"}
                    </Badge>
                    {monthLabel && (
                      <Badge variant="outline" className="text-xs capitalize">
                        {monthLabel}
                      </Badge>
                    )}
                    <span className="font-semibold">{group.description}</span>
                    <span className={cn("font-mono text-sm", group.type === "income" ? "text-income" : "text-expense")}>
                      R$ {group.amount.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className="text-xs">
                      {group.items.length}x
                    </Badge>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      title={group.isDismissed ? "Restaurar alerta" : "Ignorar duplicata"}
                      onClick={() => group.isDismissed ? handleUndismiss(group.key) : handleDismiss(group.key)}
                    >
                      {group.isDismissed ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4 text-muted-foreground" />}
                    </Button>
                  </div>
                </div>
                <div className="divide-y divide-border">
                  {group.items.map((item) => (
                    <div key={item.id} className="p-3 px-4 flex items-center justify-between hover:bg-secondary/30 transition-colors">
                      <div className="flex items-center gap-4">
                        <span className="text-sm font-mono text-muted-foreground min-w-[80px]">
                          {new Date(item.date + "T12:00:00").toLocaleDateString("pt-BR")}
                        </span>
                        <span className="text-sm text-muted-foreground">{item.category}</span>
                        {item.created_by_name && (
                          <span className="text-xs text-muted-foreground/60">· {item.created_by_name}</span>
                        )}
                      </div>
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive/60 hover:text-destructive">
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>Excluir transação?</AlertDialogTitle>
                            <AlertDialogDescription>
                              Tem certeza que deseja excluir "{item.description}" de{" "}
                              {new Date(item.date + "T12:00:00").toLocaleDateString("pt-BR")}?
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>Cancelar</AlertDialogCancel>
                            <AlertDialogAction onClick={() => handleDelete(item.id, item.type)}>
                              Excluir
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    </div>
                  ))}
                </div>
              </Card>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default DuplicateTransactions;
