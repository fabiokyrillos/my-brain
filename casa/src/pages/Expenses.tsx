import { useState, useMemo, useEffect } from "react";
import { Card } from "@/components/ui/card";
import { Bar, BarChart, ResponsiveContainer, XAxis, YAxis, Tooltip, Cell } from "recharts";
import { useExpenses } from "@/hooks/useExpenses";
import { differenceInDays, format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import { Search, Plus, X, CheckSquare, SlidersHorizontal, CalendarClock, Copy, Pencil, Trash2, Loader2 } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CategorySection } from "@/components/CategorySection";
import { Button } from "@/components/ui/button";
import { TransactionDialog } from "@/components/TransactionDialog";
import { DateRangeFilter } from "@/components/DateRangeFilter";
import { parseDateToLocal } from "@/lib/utils";
import { BulkEditCategoryDialog } from "@/components/BulkEditCategoryDialog";
import { BulkFixDatesDialog } from "@/components/BulkFixDatesDialog";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Pagination, PaginationContent, PaginationItem, PaginationLink, PaginationNext, PaginationPrevious } from "@/components/ui/pagination";
import { useDateFilter } from "@/contexts/DateFilterContext";
import { SortableTableHead } from "@/components/SortableTableHead";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { ExpenseCategoryAnalysis } from "@/components/ExpenseCategoryAnalysis";
import { BudgetManager } from "@/components/BudgetManager";
import { Checkbox } from "@/components/ui/checkbox";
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

type SortDirection = "asc" | "desc" | null;

const ITEMS_PER_PAGE = 50;

const Expenses = () => {
  const queryClient = useQueryClient();
  const { dateFilter } = useDateFilter();
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [startDate, setStartDate] = useState(dateFilter.startDate);
  const [endDate, setEndDate] = useState(dateFilter.endDate);
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkEditOpen, setBulkEditOpen] = useState(false);
  const [fixDatesOpen, setFixDatesOpen] = useState(false);
  const [currentPage, setCurrentPage] = useState(0);
  const [activeTab, setActiveTab] = useState("grouped");
  const [sortColumn, setSortColumn] = useState<string | null>(null);
  const [sortDirection, setSortDirection] = useState<SortDirection>(null);
  const [showValueFilter, setShowValueFilter] = useState(false);
  const [valueRange, setValueRange] = useState<[number, number]>([0, 0]);
  const [valueRangeActive, setValueRangeActive] = useState(false);
  const [selectedChartPeriod, setSelectedChartPeriod] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const normalizedNumericTerm = searchTerm.replace(",", ".").trim();
  const isNumericSearch = normalizedNumericTerm !== "" && !Number.isNaN(parseFloat(normalizedNumericTerm));
  const serverSearchTerm = isNumericSearch ? "" : searchTerm;

  const { data: expensesData, isLoading: isExpensesLoading } = useExpenses(startDate, endDate, serverSearchTerm, selectedCategory);
  const expenses = expensesData?.data ?? [];

  const handleSort = (column: string) => {
    if (sortColumn === column) {
      if (sortDirection === "asc") setSortDirection("desc");
      else if (sortDirection === "desc") { setSortColumn(null); setSortDirection(null); }
      else setSortDirection("asc");
    } else {
      setSortColumn(column);
      setSortDirection("asc");
    }
    setCurrentPage(0);
  };

  const handleDateRangeChange = (newStartDate: string, newEndDate: string) => {
    setStartDate(newStartDate);
    setEndDate(newEndDate);
    setCurrentPage(0);
  };

  const handleClearFilters = () => {
    setSearchTerm("");
    setSelectedCategory("all");
    setValueRangeActive(false);
    setSelectedChartPeriod(null);
    setCurrentPage(0);
  };

  const maxExpenseValue = useMemo(() => {
    if (!expenses.length) return 1000;
    return Math.ceil(Math.max(...expenses.map((e) => Number(e.amount))));
  }, [expenses]);

  useEffect(() => {
    if (!valueRangeActive && maxExpenseValue > 0) {
      setValueRange([0, maxExpenseValue]);
    }
  }, [maxExpenseValue, valueRangeActive]);

  const allCategories = useMemo(() => {
    const cats = new Set(expenses.map((exp) => exp.category));
    return Array.from(cats).sort();
  }, [expenses]);

  const handleSelectionChange = (id: string, checked: boolean) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  };

  const handleSelectAllDetailed = () => {
    const visibleIds = detailedExpenses.map((e) => e.id);
    const allSelected = visibleIds.every((id) => selectedIds.has(id));
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allSelected) {
        visibleIds.forEach((id) => next.delete(id));
      } else {
        visibleIds.forEach((id) => next.add(id));
      }
      return next;
    });
  };

  const handleCancelSelection = () => {
    setSelectionMode(false);
    setSelectedIds(new Set());
  };

  const handleBulkEditSuccess = () => {
    setSelectionMode(false);
    setSelectedIds(new Set());
  };

  const handleDeleteDetailed = async (id: string) => {
    setDeletingId(id);
    try {
      const { error } = await supabase.from("expenses").delete().eq("id", id);
      if (error) throw error;
      queryClient.invalidateQueries({ queryKey: ["expenses"] });
      toast.success("Despesa excluída com sucesso");
    } catch (error) {
      console.error("Error deleting expense:", error);
      toast.error("Erro ao excluir transação");
    } finally {
      setDeletingId(null);
    }
  };

  const { summary, chartData, groupedTransactions, filteredTransactions } = useMemo(() => {
    const filtered = expenses.filter((exp) => {
      const amt = Number(exp.amount);
      const matchesValue = !valueRangeActive || (amt >= valueRange[0] && amt <= valueRange[1]);

      const numericSearch = parseFloat(normalizedNumericTerm);
      const matchesAmountSearch =
        !isNumericSearch ||
        (!Number.isNaN(numericSearch) &&
          (amt.toFixed(2).includes(numericSearch.toFixed(2)) || String(amt).includes(normalizedNumericTerm)));

      const matchesPeriod =
        !selectedChartPeriod ||
        (() => {
          const date = parseDateToLocal(exp.date);
          const days = differenceInDays(new Date(endDate), new Date(startDate)) + 1;
          const showDaily = days < 31;
          const key = showDaily
            ? format(date, "dd/MM", { locale: ptBR })
            : format(date, "MMM-yy", { locale: ptBR });
          return key === selectedChartPeriod;
        })();

      return matchesValue && matchesPeriod && matchesAmountSearch;
    });

    const total = filtered.reduce((sum, exp) => sum + Number(exp.amount), 0);
    const hasClientFilters = valueRangeActive || Boolean(selectedChartPeriod) || isNumericSearch;
    const count = hasClientFilters ? filtered.length : (expensesData?.count ?? filtered.length);
    const days = differenceInDays(new Date(endDate), new Date(startDate)) + 1;

    const isMonthlyAverage = days >= 32;
    let average: number;

    if (isMonthlyAverage) {
      const monthsWithTransactions = new Set(
        filtered.map((exp) => format(parseDateToLocal(exp.date), "yyyy-MM"))
      ).size;
      average = monthsWithTransactions > 0 ? total / monthsWithTransactions : 0;
    } else {
      average = days > 0 ? total / days : 0;
    }

    const showDaily = days < 31;

    const timeMap = new Map<string, { value: number; date: Date }>();
    filtered.forEach((exp) => {
      const date = parseDateToLocal(exp.date);
      const key = showDaily
        ? format(date, "dd/MM", { locale: ptBR })
        : format(date, "MMM-yy", { locale: ptBR });
      const existing = timeMap.get(key);
      timeMap.set(key, {
        value: (existing?.value || 0) + Number(exp.amount),
        date: existing?.date || date,
      });
    });

    const chartData = Array.from(timeMap.entries())
      .map(([month, { value, date }]) => ({ month, value, date }))
      .sort((a, b) => a.date.getTime() - b.date.getTime());

    const grouped = new Map<string, Map<string, typeof filtered>>();
    filtered.forEach((exp) => {
      if (!grouped.has(exp.category)) grouped.set(exp.category, new Map());
      const date = parseDateToLocal(exp.date);
      const yearMonth = format(date, "yyyy-MM");
      const categoryGroup = grouped.get(exp.category)!;
      if (!categoryGroup.has(yearMonth)) categoryGroup.set(yearMonth, []);
      categoryGroup.get(yearMonth)!.push(exp);
    });

    return {
      summary: { total, average, count, isMonthlyAverage },
      chartData,
      groupedTransactions: grouped,
      filteredTransactions: filtered,
    };
  }, [expenses, expensesData?.count, valueRangeActive, valueRange, normalizedNumericTerm, isNumericSearch, selectedChartPeriod, endDate, startDate]);

  const detailedSortedExpenses = useMemo(() => {
    const items = [...filteredTransactions];
    if (!sortColumn || !sortDirection) {
      return items.sort((a, b) => parseDateToLocal(b.date).getTime() - parseDateToLocal(a.date).getTime());
    }
    const getValue = (expense: (typeof filteredTransactions)[number]) => {
      if (sortColumn === "date") return parseDateToLocal(expense.date).getTime();
      if (sortColumn === "amount") return Number(expense.amount);
      if (sortColumn === "description") return expense.description;
      if (sortColumn === "category") return expense.category;
      if (sortColumn === "type") return expense.type;
      return "";
    };
    return items.sort((a, b) => {
      const aValue = getValue(a);
      const bValue = getValue(b);
      if (typeof aValue === "number" && typeof bValue === "number") {
        return sortDirection === "asc" ? aValue - bValue : bValue - aValue;
      }
      const aText = String(aValue ?? "");
      const bText = String(bValue ?? "");
      return sortDirection === "asc" ? aText.localeCompare(bText, "pt-BR") : bText.localeCompare(aText, "pt-BR");
    });
  }, [filteredTransactions, sortColumn, sortDirection]);

  const totalDetailedPages = Math.max(1, Math.ceil(detailedSortedExpenses.length / ITEMS_PER_PAGE));

  const detailedExpenses = useMemo(() => {
    const from = currentPage * ITEMS_PER_PAGE;
    return detailedSortedExpenses.slice(from, from + ITEMS_PER_PAGE);
  }, [detailedSortedExpenses, currentPage]);

  useEffect(() => { setCurrentPage(0); }, [searchTerm, selectedCategory, startDate, endDate, valueRangeActive, valueRange, selectedChartPeriod]);
  useEffect(() => { if (currentPage > totalDetailedPages - 1) setCurrentPage(totalDetailedPages - 1); }, [currentPage, totalDetailedPages]);

  return (
    <div className="flex-1 p-4 md:p-6 pb-24 md:pb-6 overflow-x-hidden overflow-y-auto">
      <div className="max-w-7xl mx-auto space-y-4 md:space-y-6">
        <div className="flex flex-col gap-3 md:gap-4">
          <div className="flex items-center justify-between">
            <h1 className="text-xl md:text-3xl font-bold">Despesas</h1>
            <TransactionDialog
              trigger={
                <Button className="gap-2">
                  <Plus className="h-4 w-4" />
                  <span className="hidden sm:inline">Adicionar</span>
                </Button>
              }
              type="expense"
            />
          </div>

          <DateRangeFilter onDateRangeChange={handleDateRangeChange} onClearFilters={handleClearFilters} />

          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1 min-w-0">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Buscar por descrição ou valor..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-9 pr-9"
              />
              {searchTerm && (
                <button type="button" onClick={() => setSearchTerm("")} className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground" aria-label="Limpar busca">
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
            <Select value={selectedCategory} onValueChange={setSelectedCategory}>
              <SelectTrigger className="w-full sm:w-[220px]">
                <SelectValue placeholder="Todas as categorias" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas as categorias</SelectItem>
                {allCategories.map((cat) => (
                  <SelectItem key={cat} value={cat}>{cat}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button variant={showValueFilter ? "default" : "outline"} size="icon" onClick={() => setShowValueFilter(!showValueFilter)} title="Filtro por valor">
              <SlidersHorizontal className="h-4 w-4" />
            </Button>
          </div>
          {showValueFilter && (
            <Card className="p-4 border-border">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium text-foreground">Filtro por valor</p>
                  {valueRangeActive && (
                    <Button variant="ghost" size="sm" onClick={() => { setValueRangeActive(false); setValueRange([0, maxExpenseValue]); }}>
                      <X className="h-3 w-3 mr-1" /> Limpar
                    </Button>
                  )}
                </div>
                <Slider min={0} max={maxExpenseValue} step={1} value={[Math.round(valueRange[0]), Math.round(valueRange[1])]} onValueChange={(v) => { setValueRange(v as [number, number]); setValueRangeActive(true); }} className="w-full" />
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs text-muted-foreground">R$</span>
                    <Input type="number" step="0.01" min={0} max={valueRange[1]} value={valueRange[0]} onChange={(e) => { const v = parseFloat(e.target.value) || 0; setValueRange([v, valueRange[1]]); setValueRangeActive(true); }} className="w-28 h-8 text-xs" />
                  </div>
                  <span className="text-xs text-muted-foreground">até</span>
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs text-muted-foreground">R$</span>
                    <Input type="number" step="0.01" min={valueRange[0]} max={maxExpenseValue} value={valueRange[1]} onChange={(e) => { const v = parseFloat(e.target.value) || 0; setValueRange([valueRange[0], v]); setValueRangeActive(true); }} className="w-28 h-8 text-xs" />
                  </div>
                </div>
              </div>
            </Card>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 md:gap-4">
          <Card className="p-4 md:p-6 border-border">
            <p className="text-xs md:text-sm text-muted-foreground mb-1 md:mb-2">Total do período</p>
            <p className="text-xl md:text-3xl font-bold text-expense">
              R$ {summary.total.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
            </p>
          </Card>
          <Card className="p-4 md:p-6 border-border">
            <p className="text-xs md:text-sm text-muted-foreground mb-1 md:mb-2">
              Média {summary.isMonthlyAverage ? "mensal" : "diária"}
            </p>
            <p className="text-xl md:text-3xl font-bold text-expense">
              R$ {summary.average.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
            </p>
          </Card>
          <Card className="p-4 md:p-6 border-border">
            <p className="text-xs md:text-sm text-muted-foreground mb-1 md:mb-2">Quantidade de lançamentos</p>
            <p className="text-xl md:text-3xl font-bold">{summary.count}</p>
          </Card>
        </div>

        <Card className="p-4 md:p-6 border-border">
          <div className="flex items-center justify-between mb-4 md:mb-6">
            <h2 className="text-base md:text-xl font-semibold">Análise por gráfico e informações</h2>
            {selectedChartPeriod && (
              <Button variant="outline" size="sm" onClick={() => setSelectedChartPeriod(null)} className="gap-1.5">
                <X className="h-3 w-3" />
                {selectedChartPeriod}
              </Button>
            )}
          </div>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={chartData}>
              <XAxis dataKey="month" stroke="hsl(var(--muted-foreground))" fontSize={12} tickLine={false} axisLine={false} />
              <YAxis stroke="hsl(var(--muted-foreground))" fontSize={12} tickLine={false} axisLine={false} tickFormatter={(value) => `${value / 1000}k`} />
              <Tooltip contentStyle={{ backgroundColor: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: "8px" }} formatter={(value: number) => `R$ ${value.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`} />
              <Bar dataKey="value" fill="hsl(var(--destructive))" radius={[8, 8, 0, 0]} cursor="pointer" onClick={(data) => { if (data?.month) setSelectedChartPeriod((prev) => (prev === data.month ? null : data.month)); }}>
                {chartData.map((entry, index) => (
                  <Cell key={index} opacity={!selectedChartPeriod || entry.month === selectedChartPeriod ? 1 : 0.3} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </Card>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="grouped">Agrupada</TabsTrigger>
            <TabsTrigger value="detailed">Detalhada</TabsTrigger>
            <TabsTrigger value="visual">Visual</TabsTrigger>
            <TabsTrigger value="budgets">Orçamentos</TabsTrigger>
          </TabsList>

          <TabsContent value="grouped" className="mt-4">
            <Card className="p-4 md:p-6 border-border">
              <div className="flex items-center justify-between mb-3 md:mb-4">
                <h2 className="text-base md:text-xl font-semibold">Todas as Transações</h2>
                <div className="flex items-center gap-2">
                  {selectionMode && selectedIds.size > 0 && (
                    <Badge variant="secondary">
                      {selectedIds.size} selecionada{selectedIds.size !== 1 ? "s" : ""}
                    </Badge>
                  )}
                  <Button variant="outline" size="sm" onClick={() => setFixDatesOpen(true)} className="gap-1.5">
                    <CalendarClock className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Corrigir Datas</span>
                  </Button>
                  <Button variant={selectionMode ? "default" : "outline"} size="sm" onClick={() => setSelectionMode(!selectionMode)} className="gap-1.5">
                    <CheckSquare className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">{selectionMode ? "Cancelar" : "Selecionar"}</span>
                  </Button>
                </div>
              </div>
              {Array.from(groupedTransactions.entries()).length === 0 ? (
                <p className="text-center text-muted-foreground py-8">Nenhuma transação encontrada</p>
              ) : (
                <div className="space-y-4">
                  {Array.from(groupedTransactions.entries())
                    .sort(([, mapA], [, mapB]) => {
                      const totalA = Array.from(mapA.values()).flat().reduce((s, t) => s + Number(t.amount), 0);
                      const totalB = Array.from(mapB.values()).flat().reduce((s, t) => s + Number(t.amount), 0);
                      return totalB - totalA;
                    })
                    .map(([category, monthMap]) => {
                      const categoryTotal = Array.from(monthMap.values()).flat().reduce((sum, t) => sum + Number(t.amount), 0);
                      const categoryCount = Array.from(monthMap.values()).flat().length;
                      return (
                        <CategorySection
                          key={category}
                          category={category}
                          total={categoryTotal}
                          count={categoryCount}
                          monthMap={monthMap}
                          isExpense
                          selectionMode={selectionMode}
                          selectedIds={selectedIds}
                          onSelectionChange={handleSelectionChange}
                        />
                      );
                    })}
                </div>
              )}
            </Card>
          </TabsContent>

          <TabsContent value="detailed" className="mt-4">
            <Card className="p-4 md:p-6 border-border">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-base md:text-xl font-semibold">Lista Detalhada</h2>
                <div className="flex items-center gap-2">
                  {selectionMode && selectedIds.size > 0 && (
                    <Badge variant="secondary">
                      {selectedIds.size} selecionada{selectedIds.size !== 1 ? "s" : ""}
                    </Badge>
                  )}
                  <Button variant="outline" size="sm" onClick={() => setFixDatesOpen(true)} className="gap-1.5">
                    <CalendarClock className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Corrigir Datas</span>
                  </Button>
                  {selectionMode && detailedExpenses.length > 0 && (
                    <Button variant="outline" size="sm" onClick={handleSelectAllDetailed} className="gap-1.5">
                      <CheckSquare className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">
                        {detailedExpenses.every((e) => selectedIds.has(e.id)) ? "Desselecionar" : "Selecionar todos"}
                      </span>
                    </Button>
                  )}
                  <Button variant={selectionMode ? "default" : "outline"} size="sm" onClick={() => setSelectionMode(!selectionMode)} className="gap-1.5">
                    <CheckSquare className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">{selectionMode ? "Cancelar" : "Selecionar"}</span>
                  </Button>
                </div>
              </div>
              {isExpensesLoading ? (
                <p className="text-center text-muted-foreground py-8">Carregando...</p>
              ) : detailedSortedExpenses.length === 0 ? (
                <p className="text-center text-muted-foreground py-8">Nenhuma transação encontrada</p>
              ) : (
                <>
                  <div className="rounded-md border">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          {selectionMode && <TableHead className="w-8" />}
                          <SortableTableHead column="date" currentSortColumn={sortColumn} currentSortDirection={sortDirection} onSort={handleSort}>Data</SortableTableHead>
                          <SortableTableHead column="description" currentSortColumn={sortColumn} currentSortDirection={sortDirection} onSort={handleSort}>Descrição</SortableTableHead>
                          <SortableTableHead column="category" currentSortColumn={sortColumn} currentSortDirection={sortDirection} onSort={handleSort}>Categoria</SortableTableHead>
                          <SortableTableHead column="type" currentSortColumn={sortColumn} currentSortDirection={sortDirection} onSort={handleSort}>Tipo</SortableTableHead>
                          <SortableTableHead column="amount" currentSortColumn={sortColumn} currentSortDirection={sortDirection} onSort={handleSort} className="text-right">Valor</SortableTableHead>
                          <TableHead className="text-right">Ações</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {detailedExpenses.map((expense) => (
                          <TableRow key={expense.id}>
                            {selectionMode && (
                              <TableCell className="w-8">
                                <Checkbox
                                  checked={selectedIds.has(expense.id)}
                                  onCheckedChange={(checked) => handleSelectionChange(expense.id, !!checked)}
                                />
                              </TableCell>
                            )}
                            <TableCell className="whitespace-nowrap">
                              {format(parseDateToLocal(expense.date), "dd/MM/yyyy")}
                            </TableCell>
                            <TableCell className="font-medium">{expense.description}</TableCell>
                            <TableCell>{expense.category}</TableCell>
                            <TableCell>{expense.type}</TableCell>
                            <TableCell className="text-right text-expense font-semibold">
                              R$ {Number(expense.amount).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                            </TableCell>
                            <TableCell>
                              <div className="flex items-center justify-end gap-1">
                                <TransactionDialog
                                  trigger={<Button variant="ghost" size="icon" className="h-8 w-8"><Copy className="h-4 w-4" /></Button>}
                                  type="expense"
                                  transaction={{ type: "expense", description: expense.description, category: expense.category, amount: Number(expense.amount), date: expense.date }}
                                />
                                <TransactionDialog
                                  trigger={<Button variant="ghost" size="icon" className="h-8 w-8"><Pencil className="h-4 w-4" /></Button>}
                                  type="expense"
                                  transaction={{ id: expense.id, type: "expense", description: expense.description, category: expense.category, amount: Number(expense.amount), date: expense.date }}
                                />
                                <AlertDialog>
                                  <AlertDialogTrigger asChild>
                                    <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:text-destructive" disabled={deletingId === expense.id}>
                                      {deletingId === expense.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                                    </Button>
                                  </AlertDialogTrigger>
                                  <AlertDialogContent>
                                    <AlertDialogHeader>
                                      <AlertDialogTitle>Confirmar exclusão</AlertDialogTitle>
                                      <AlertDialogDescription>Tem certeza que deseja excluir esta transação? Esta ação não pode ser desfeita.</AlertDialogDescription>
                                    </AlertDialogHeader>
                                    <AlertDialogFooter>
                                      <AlertDialogCancel>Cancelar</AlertDialogCancel>
                                      <AlertDialogAction onClick={() => handleDeleteDetailed(expense.id)} className="bg-destructive hover:bg-destructive/90">Excluir</AlertDialogAction>
                                    </AlertDialogFooter>
                                  </AlertDialogContent>
                                </AlertDialog>
                              </div>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                  {totalDetailedPages > 1 && (
                    <Pagination className="mt-4">
                      <PaginationContent>
                        <PaginationItem>
                          <PaginationPrevious onClick={() => setCurrentPage(Math.max(0, currentPage - 1))} className={currentPage === 0 ? "pointer-events-none opacity-50" : "cursor-pointer"} />
                        </PaginationItem>
                        {Array.from({ length: Math.min(5, totalDetailedPages) }, (_, i) => {
                          const page = currentPage < 3 ? i : currentPage - 2 + i;
                          if (page >= totalDetailedPages) return null;
                          return (
                            <PaginationItem key={page}>
                              <PaginationLink onClick={() => setCurrentPage(page)} isActive={currentPage === page} className="cursor-pointer">{page + 1}</PaginationLink>
                            </PaginationItem>
                          );
                        })}
                        <PaginationItem>
                          <PaginationNext onClick={() => setCurrentPage(Math.min(totalDetailedPages - 1, currentPage + 1))} className={currentPage >= totalDetailedPages - 1 ? "pointer-events-none opacity-50" : "cursor-pointer"} />
                        </PaginationItem>
                      </PaginationContent>
                    </Pagination>
                  )}
                </>
              )}
            </Card>
          </TabsContent>

          <TabsContent value="visual" className="mt-4">
            <ExpenseCategoryAnalysis expenses={filteredTransactions} />
          </TabsContent>

          <TabsContent value="budgets" className="mt-4">
            <div className="max-w-2xl mx-auto">
              <BudgetManager startDate={startDate} endDate={endDate} />
            </div>
          </TabsContent>
        </Tabs>

        {selectionMode && selectedIds.size > 0 && (
          <div className="fixed bottom-20 md:bottom-6 left-0 right-0 mx-auto max-w-md z-50">
            <Card className="p-4 shadow-lg border-2">
              <div className="flex items-center justify-between gap-4">
                <p className="text-sm font-medium">
                  {selectedIds.size} item{selectedIds.size !== 1 ? "ns" : ""} selecionado{selectedIds.size !== 1 ? "s" : ""}
                </p>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" onClick={handleCancelSelection}>Cancelar</Button>
                  <Button variant="outline" size="sm" onClick={() => setFixDatesOpen(true)}>
                    <CalendarClock className="h-3.5 w-3.5 mr-1.5" />
                    Corrigir Datas
                  </Button>
                  <Button size="sm" onClick={() => setBulkEditOpen(true)}>Editar</Button>
                </div>
              </div>
            </Card>
          </div>
        )}
      </div>

      <BulkEditCategoryDialog
        open={bulkEditOpen}
        onOpenChange={setBulkEditOpen}
        selectedIds={selectedIds}
        transactionType="expense"
        availableCategories={allCategories}
        onSuccess={handleBulkEditSuccess}
      />
      <BulkFixDatesDialog
        open={fixDatesOpen}
        onOpenChange={setFixDatesOpen}
        transactionType="expense"
        selectedIds={selectionMode ? selectedIds : undefined}
        onSuccess={handleBulkEditSuccess}
      />
    </div>
  );
};

export default Expenses;
