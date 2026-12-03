import { useState, useMemo } from "react";
import { format, addMonths, endOfYear, startOfMonth, endOfMonth } from "date-fns";
import { ptBR } from "date-fns/locale";
import { ChevronLeft, ChevronRight, Plus, Trash2, Edit2, Check, X, Eye } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { useBudgets } from "@/hooks/useBudgets";
import { useExpenses } from "@/hooks/useExpenses";
import { cn } from "@/lib/utils";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ScrollArea } from "@/components/ui/scroll-area";

const EXPENSE_CATEGORIES = [
  "Alimentação",
  "Transporte",
  "Moradia",
  "Saúde",
  "Educação",
  "Lazer",
  "Vestuário",
  "Serviços",
  "Outros",
];

interface BudgetManagerProps {
  startDate?: string;
  endDate?: string;
}

export function BudgetManager({ startDate: filterStartDate, endDate: filterEndDate }: BudgetManagerProps = {}) {
  const isExternalFilter = !!filterStartDate && !!filterEndDate;
  const externalStart = filterStartDate ? new Date(filterStartDate) : new Date();
  const externalEnd = filterEndDate ? new Date(filterEndDate) : new Date();

  const [currentDate, setCurrentDate] = useState(new Date());
  const [dialogOpen, setDialogOpen] = useState(false);
  const [newCategory, setNewCategory] = useState("");
  const [newAmount, setNewAmount] = useState("");
  const [replicateRestOfYear, setReplicateRestOfYear] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editAmount, setEditAmount] = useState("");
  const [viewCategory, setViewCategory] = useState<string | null>(null);

  const activeStart = isExternalFilter ? externalStart : startOfMonth(currentDate);
  const activeEnd = isExternalFilter ? externalEnd : endOfMonth(currentDate);

  const sDate = format(startOfMonth(activeStart), "yyyy-MM-dd");
  const eDate = format(endOfMonth(activeEnd), "yyyy-MM-dd");

  const { budgets: rawBudgets, createBudget, updateBudget, deleteBudget } = useBudgets(activeStart, activeEnd);
  const { data: expensesData } = useExpenses(sDate, eDate);
  const expenses = expensesData?.data ?? [];

  // Aggregate budgets by category when viewing a range
  const budgets = useMemo(() => {
    if (!isExternalFilter || sDate === format(startOfMonth(activeEnd), "yyyy-MM-dd")) return rawBudgets;
    const map = new Map<string, { id: string; category: string; amount: number; month: string; created_at: string; updated_at: string }>();
    rawBudgets.forEach(b => {
      const existing = map.get(b.category);
      if (existing) {
        existing.amount += b.amount;
      } else {
        map.set(b.category, { ...b });
      }
    });
    return Array.from(map.values());
  }, [rawBudgets, isExternalFilter, sDate, activeEnd]);

  const spendingByCategory = expenses.reduce((acc, exp) => {
    const cat = exp.category;
    acc[cat] = (acc[cat] || 0) + Number(exp.amount);
    return acc;
  }, {} as Record<string, number>);

  const handlePrevMonth = () => setCurrentDate(addMonths(currentDate, -1));
  const handleNextMonth = () => setCurrentDate(addMonths(currentDate, 1));

  const handleCreate = () => {
    if (!newCategory || !newAmount) return;
    const amount = parseFloat(newAmount);

    createBudget.mutate({ category: newCategory, amount, month: currentDate });

    if (replicateRestOfYear) {
      const endYear = endOfYear(currentDate);
      let next = addMonths(currentDate, 1);
      while (next <= endYear) {
        createBudget.mutate({ category: newCategory, amount, month: next });
        next = addMonths(next, 1);
      }
    }

    setNewCategory("");
    setNewAmount("");
    setReplicateRestOfYear(false);
    setDialogOpen(false);
  };

  const handleUpdate = (id: string) => {
    if (!editAmount) return;
    updateBudget.mutate({ id, amount: parseFloat(editAmount) });
    setEditingId(null);
    setEditAmount("");
  };

  const usedCategories = budgets.map((b) => b.category);
  const availableCategories = EXPENSE_CATEGORIES.filter(
    (c) => !usedCategories.includes(c)
  );

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg">Orçamentos</CardTitle>
          {!isExternalFilter && (
            <div className="flex items-center gap-2">
              <Button variant="ghost" size="icon" onClick={handlePrevMonth}>
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <span className="text-sm font-medium min-w-[100px] text-center capitalize">
                {format(currentDate, "MMM yyyy", { locale: ptBR })}
              </span>
              <Button variant="ghost" size="icon" onClick={handleNextMonth}>
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {budgets.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-4">
            Nenhum orçamento definido para este mês
          </p>
        ) : (
          budgets.map((budget) => {
            const spent = spendingByCategory[budget.category] || 0;
            const percentage = Math.min((spent / budget.amount) * 100, 100);
            const isOverBudget = spent > budget.amount;
            const categoryExpenses = expenses.filter(e => e.category === budget.category);

            return (
              <div key={budget.id} className="space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium">{budget.category}</span>
                  {editingId === budget.id ? (
                    <div className="flex items-center gap-1">
                      <Input
                        type="number"
                        value={editAmount}
                        onChange={(e) => setEditAmount(e.target.value)}
                        className="w-24 h-7 text-xs"
                        placeholder="Valor"
                      />
                      <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => handleUpdate(budget.id)}>
                        <Check className="h-3 w-3" />
                      </Button>
                      <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => setEditingId(null)}>
                        <X className="h-3 w-3" />
                      </Button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2">
                      <span className={cn(isOverBudget && "text-destructive")}>
                        R$ {spent.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                        <span className="text-muted-foreground">
                          {" "}/ R$ {budget.amount.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                        </span>
                      </span>
                      <Button size="icon" variant="ghost" className="h-6 w-6" title="Ver transações" onClick={() => setViewCategory(viewCategory === budget.category ? null : budget.category)}>
                        <Eye className="h-3 w-3" />
                      </Button>
                      <Button size="icon" variant="ghost" className="h-6 w-6" onClick={() => { setEditingId(budget.id); setEditAmount(budget.amount.toString()); }}>
                        <Edit2 className="h-3 w-3" />
                      </Button>
                      <Button size="icon" variant="ghost" className="h-6 w-6 text-destructive" onClick={() => deleteBudget.mutate(budget.id)}>
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    </div>
                  )}
                </div>
                <Progress value={percentage} className={cn("h-2", isOverBudget && "[&>div]:bg-destructive")} />
                {isOverBudget && (
                  <p className="text-xs text-destructive">
                    Excedido em R$ {(spent - budget.amount).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                  </p>
                )}
                {viewCategory === budget.category && categoryExpenses.length > 0 && (
                  <div className="mt-1 border border-border rounded-md bg-muted/30">
                    <ScrollArea className="max-h-48">
                      <div className="p-2 space-y-1">
                        {categoryExpenses
                          .sort((a, b) => Number(b.amount) - Number(a.amount))
                          .map((exp) => (
                            <div key={exp.id} className="flex items-center justify-between text-xs py-1 px-2 rounded hover:bg-muted/50">
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="text-muted-foreground shrink-0">{format(new Date(exp.date), "dd/MM")}</span>
                                <span className="truncate">{exp.description}</span>
                              </div>
                              <span className="font-medium text-expense shrink-0 ml-2">
                                R$ {Number(exp.amount).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                              </span>
                            </div>
                          ))}
                      </div>
                    </ScrollArea>
                  </div>
                )}
              </div>
            );
          })
        )}

        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button variant="outline" size="sm" className="w-full mt-2">
              <Plus className="h-4 w-4 mr-2" />
              Adicionar Orçamento
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Novo Orçamento</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 pt-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">Categoria</label>
                <Select value={newCategory} onValueChange={setNewCategory}>
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione uma categoria" />
                  </SelectTrigger>
                  <SelectContent>
                    {availableCategories.map((cat) => (
                      <SelectItem key={cat} value={cat}>
                        {cat}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Valor Limite</label>
                <Input
                  type="number"
                  placeholder="R$ 0,00"
                  value={newAmount}
                  onChange={(e) => setNewAmount(e.target.value)}
                />
              </div>
              <div className="flex items-center space-x-2">
                <Checkbox
                  id="replicate"
                  checked={replicateRestOfYear}
                  onCheckedChange={(checked) => setReplicateRestOfYear(!!checked)}
                />
                <label htmlFor="replicate" className="text-sm text-muted-foreground cursor-pointer">
                  Replicar para os meses restantes do ano
                </label>
              </div>
              <Button onClick={handleCreate} className="w-full">
                Criar Orçamento
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  );
}
