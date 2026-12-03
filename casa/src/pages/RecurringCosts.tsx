import { useMemo, useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Plus, Trash2, Edit, Calendar, TrendingUp, TrendingDown, AlertCircle, CheckCircle, Clock, Minus, X, CreditCard, Receipt, PieChart, ChevronDown, ChevronRight, Filter } from "lucide-react";
import { useRecurringCosts } from "@/hooks/useRecurringCosts";
import { RecurringCostDialog } from "@/components/RecurringCostDialog";
import { RecurringCostTransactions } from "@/components/RecurringCostTransactions";
import { useExpenses } from "@/hooks/useExpenses";
import { isSameMonth, subMonths, startOfMonth } from "date-fns";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { parseDateToLocal } from "@/lib/utils";
import { cn } from "@/lib/utils";
import { ResponsiveContainer, PieChart as RechartsPie, Pie, Cell, Tooltip } from "recharts";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

const COLORS = [
  "hsl(217, 91%, 60%)", "hsl(142, 76%, 36%)", "hsl(0, 72%, 51%)",
  "hsl(43, 96%, 56%)", "hsl(280, 65%, 60%)", "hsl(24, 96%, 56%)",
  "hsl(180, 65%, 60%)", "hsl(330, 65%, 55%)", "hsl(60, 70%, 45%)",
  "hsl(200, 80%, 50%)",
];

const fmt = (v: number) => `R$ ${v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const RecurringCosts = () => {
  const { recurringCosts, isLoading, deleteRecurringCost, addRecurringCost } = useRecurringCosts();
  const [dismissedSuggestions, setDismissedSuggestions] = useState<Set<string>>(() => {
    try {
      const stored = localStorage.getItem("dismissed-recurring-suggestions");
      return stored ? new Set(JSON.parse(stored)) : new Set();
    } catch { return new Set(); }
  });
  const [selectedCost, setSelectedCost] = useState<{ name: string; category: string } | null>(null);
  const [creditCardOpen, setCreditCardOpen] = useState(true);
  const [billsOpen, setBillsOpen] = useState(true);
  const [suggestionsOpen, setSuggestionsOpen] = useState(true);
  const [categoryFilter, setCategoryFilter] = useState<string | null>(null);

  const { data: expensesData } = useExpenses();
  const expenses = expensesData?.data ?? [];

  const costsWithData = useMemo(() => {
    const today = new Date();
    const currentMonth = startOfMonth(today);
    const lastMonth = subMonths(currentMonth, 1);
    const twoMonthsAgo = subMonths(currentMonth, 2);

    return recurringCosts
      .map((cost) => {
        const relatedExpenses = expenses.filter(
          (exp) => exp.description === cost.expense_name && exp.category === cost.expense_category
        );

        const monthTotalsMap = new Map<string, number>();
        relatedExpenses.forEach((exp) => {
          const monthKey = exp.date.substring(0, 7);
          monthTotalsMap.set(monthKey, (monthTotalsMap.get(monthKey) || 0) + Number(exp.amount));
        });
        const monthTotalsArray = Array.from(monthTotalsMap.values());
        const monthlyAverage = monthTotalsArray.length > 0
          ? monthTotalsArray.reduce((s, v) => s + v, 0) / monthTotalsArray.length
          : 0;

        const getMonthTotal = (month: Date) =>
          relatedExpenses
            .filter((exp) => isSameMonth(parseDateToLocal(exp.date), month))
            .reduce((sum, exp) => sum + Number(exp.amount), 0);

        const lastMonthTotal = getMonthTotal(lastMonth);
        const twoMonthsAgoTotal = getMonthTotal(twoMonthsAgo);

        let trend: "up" | "down" | "stable" | "none" = "none";
        let trendPercent = 0;
        if (lastMonthTotal > 0 && twoMonthsAgoTotal > 0) {
          trendPercent = ((lastMonthTotal - twoMonthsAgoTotal) / twoMonthsAgoTotal) * 100;
          if (trendPercent > 5) trend = "up";
          else if (trendPercent < -5) trend = "down";
          else trend = "stable";
        }

        const paidThisMonth = relatedExpenses.some((exp) => isSameMonth(parseDateToLocal(exp.date), today));

        const currentDay = today.getDate();
        const dueDay = cost.due_day;
        let daysUntilDue: number = 999;
        let isPastDue = false;

        if (!cost.is_credit_card && dueDay > 0) {
          if (dueDay >= currentDay) {
            daysUntilDue = dueDay - currentDay;
          } else {
            isPastDue = true;
            daysUntilDue = -1;
          }
        }

        let status: "paid" | "pending" | "overdue" | "auto" = "pending";
        if (cost.is_credit_card) {
          status = paidThisMonth ? "paid" : "auto";
        } else if (paidThisMonth) {
          status = "paid";
        } else if (isPastDue) {
          status = "overdue";
        }

        return {
          ...cost, monthlyAverage, transactionCount: relatedExpenses.length,
          daysUntilDue, status, isPastDue, trend, trendPercent,
        };
      })
      .sort((a, b) => {
        if (a.status !== b.status) {
          if (a.status === "overdue") return -1;
          if (b.status === "overdue") return 1;
          if (a.status === "pending") return -1;
          if (b.status === "pending") return 1;
        }
        return a.daysUntilDue - b.daysUntilDue;
      });
  }, [recurringCosts, expenses]);

  // Apply category filter
  const filteredCosts = categoryFilter
    ? costsWithData.filter((c) => c.expense_category === categoryFilter)
    : costsWithData;

  const creditCardCosts = filteredCosts.filter((c) => c.is_credit_card);
  const billCosts = filteredCosts.filter((c) => !c.is_credit_card);

  const totalMonthlyEstimate = useMemo(() => costsWithData.reduce((s, c) => s + c.monthlyAverage, 0), [costsWithData]);
  const filteredTotal = filteredCosts.reduce((s, c) => s + c.monthlyAverage, 0);
  const creditCardTotal = creditCardCosts.reduce((s, c) => s + c.monthlyAverage, 0);
  const billsTotal = billCosts.reduce((s, c) => s + c.monthlyAverage, 0);

  // Category breakdown (always from all costs, not filtered)
  const categoryData = useMemo(() => {
    const catMap = new Map<string, number>();
    costsWithData.forEach((c) => {
      catMap.set(c.expense_category, (catMap.get(c.expense_category) || 0) + c.monthlyAverage);
    });
    return Array.from(catMap.entries())
      .map(([name, value], idx) => ({ name, value, color: COLORS[idx % COLORS.length] }))
      .sort((a, b) => b.value - a.value);
  }, [costsWithData]);

  // Suggestions
  const suggestions = useMemo(() => {
    const expenseFrequency = new Map<string, { count: number; category: string; avgAmount: number }>();
    expenses.forEach((exp) => {
      const key = `${exp.description}|${exp.category}`;
      const current = expenseFrequency.get(key) || { count: 0, category: exp.category, avgAmount: 0 };
      expenseFrequency.set(key, { count: current.count + 1, category: exp.category, avgAmount: current.avgAmount + Number(exp.amount) });
    });
    const expenseMonthlyOccurrences = new Map<string, Map<string, number>>();
    expenses.forEach((exp) => {
      const key = `${exp.description}|${exp.category}`;
      if (!expenseMonthlyOccurrences.has(key)) expenseMonthlyOccurrences.set(key, new Map());
      const monthKey = exp.date.substring(0, 7);
      expenseMonthlyOccurrences.get(key)!.set(monthKey, (expenseMonthlyOccurrences.get(key)!.get(monthKey) || 0) + 1);
    });
    const excludePatterns = /parcel|amazon|mercado livre|aliexpress|shein|shopee/i;
    return Array.from(expenseFrequency.entries())
      .filter(([key, data]) => {
        const [name] = key.split("|");
        const isAlreadyAdded = recurringCosts.some((cost) => cost.expense_name === name && cost.expense_category === data.category);
        const monthMap = expenseMonthlyOccurrences.get(key);
        const maxPerMonth = monthMap ? Math.max(...Array.from(monthMap.values())) : 0;
        return data.count >= 3 && maxPerMonth <= 4 && !isAlreadyAdded && !dismissedSuggestions.has(key) && !excludePatterns.test(name);
      })
      .map(([key]) => {
        const [name, category] = key.split("|");
        const relExp = expenses.filter((e) => e.description === name && e.category === category);
        const mTotals = new Map<string, number>();
        relExp.forEach((e) => { const mk = e.date.substring(0, 7); mTotals.set(mk, (mTotals.get(mk) || 0) + Number(e.amount)); });
        const vals = Array.from(mTotals.values());
        const avgMonthly = vals.length > 0 ? vals.reduce((s, v) => s + v, 0) / vals.length : 0;
        return { name, category, count: relExp.length, avgAmount: avgMonthly };
      })
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);
  }, [expenses, recurringCosts, dismissedSuggestions]);

  if (isLoading) {
    return (
      <div className="flex-1 p-4 md:p-6 pb-24 md:pb-6 overflow-x-hidden overflow-y-auto">
        <div className="max-w-7xl mx-auto">
          <p className="text-center text-muted-foreground">Carregando...</p>
        </div>
      </div>
    );
  }

  const renderCostRow = (cost: (typeof costsWithData)[0]) => (
    <div
      key={cost.id}
      className="flex items-center gap-3 p-3 rounded-lg border border-border hover:border-primary/40 transition-colors cursor-pointer bg-card"
      onClick={() => setSelectedCost({ name: cost.expense_name, category: cost.expense_category })}
    >
      <div className="flex-shrink-0">
        {cost.status === "paid" ? (
          <CheckCircle className="h-5 w-5 text-green-500" />
        ) : cost.status === "overdue" ? (
          <AlertCircle className="h-5 w-5 text-destructive" />
        ) : cost.status === "auto" ? (
          <CreditCard className="h-5 w-5 text-blue-500" />
        ) : (
          <Clock className="h-5 w-5 text-yellow-500" />
        )}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className="font-medium text-sm truncate">{cost.expense_name}</span>
          <Badge variant="outline" className="text-xs px-1.5 py-0">{cost.expense_category}</Badge>
        </div>
        <div className="flex items-center gap-3 text-xs text-muted-foreground mt-0.5">
          <span>{cost.cost_type === "fixed" ? "Fixo" : "Variável"}</span>
          {!cost.is_credit_card && cost.due_day > 0 && <span>Dia {cost.due_day}</span>}
          {cost.trend !== "none" && (
            <span className={cn(
              "inline-flex items-center gap-0.5",
              cost.trend === "up" ? "text-destructive" : cost.trend === "down" ? "text-income" : "text-muted-foreground"
            )}>
              {cost.trend === "up" && <TrendingUp className="h-3 w-3" />}
              {cost.trend === "down" && <TrendingDown className="h-3 w-3" />}
              {cost.trend === "stable" && <Minus className="h-3 w-3" />}
              {Math.abs(cost.trendPercent).toFixed(0)}%
            </span>
          )}
        </div>
      </div>
      <div className="text-right flex-shrink-0">
        <p className="font-semibold text-sm">{fmt(cost.monthlyAverage)}</p>
        <p className="text-xs text-muted-foreground">{cost.transactionCount} trans.</p>
      </div>
      <div className="flex gap-0.5 flex-shrink-0" onClick={(e) => e.stopPropagation()}>
        <RecurringCostDialog
          trigger={
            <Button variant="ghost" size="icon" className="h-7 w-7">
              <Edit className="h-3.5 w-3.5" />
            </Button>
          }
          editingCost={{
            id: cost.id, expense_name: cost.expense_name, expense_category: cost.expense_category,
            due_day: cost.due_day, cost_type: cost.cost_type, is_credit_card: cost.is_credit_card,
          }}
        />
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive">
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Remover custo recorrente?</AlertDialogTitle>
              <AlertDialogDescription>O custo "{cost.expense_name}" será removido do monitoramento.</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancelar</AlertDialogCancel>
              <AlertDialogAction onClick={() => deleteRecurringCost.mutate(cost.id)} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                Remover
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </div>
  );

  const SectionHeader = ({ icon: Icon, iconClass, title, count, open, onToggle, total }: {
    icon: React.ElementType; iconClass: string; title: string; count: number; open: boolean; onToggle: () => void; total: number;
  }) => (
    <button
      onClick={onToggle}
      className="flex items-center gap-2 w-full group hover:opacity-80 transition-opacity"
    >
      {open ? <ChevronDown className="h-4 w-4 text-muted-foreground" /> : <ChevronRight className="h-4 w-4 text-muted-foreground" />}
      <Icon className={cn("h-4 w-4", iconClass)} />
      <h2 className="font-semibold text-sm">{title}</h2>
      <Badge variant="outline" className="text-xs">{count}</Badge>
      <span className="ml-auto text-xs text-muted-foreground font-medium">{fmt(total)}</span>
    </button>
  );

  return (
    <div className="flex-1 p-4 md:p-6 pb-24 md:pb-6 overflow-x-hidden overflow-y-auto">
      <div className="max-w-7xl mx-auto space-y-5">
        {/* Header */}
        <div className="flex items-center justify-between">
          <h1 className="text-xl md:text-3xl font-bold">Custos Recorrentes</h1>
          <RecurringCostDialog
            trigger={
              <Button className="gap-2">
                <Plus className="h-4 w-4" />
                <span className="hidden sm:inline">Adicionar</span>
              </Button>
            }
          />
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Card className="p-4 border-border">
            <p className="text-xs text-muted-foreground mb-1">
              {categoryFilter ? `Categoria: ${categoryFilter}` : "Total Mensal Estimado"}
            </p>
            <p className="text-xl font-bold text-primary">{fmt(categoryFilter ? filteredTotal : totalMonthlyEstimate)}</p>
            <p className="text-xs text-muted-foreground mt-1">{filteredCosts.length} custos monitorados</p>
          </Card>
          <Card className="p-4 border-border">
            <div className="flex items-center gap-2 mb-1">
              <CreditCard className="h-3.5 w-3.5 text-blue-500" />
              <p className="text-xs text-muted-foreground">Cartão de Crédito</p>
            </div>
            <p className="text-xl font-bold">{fmt(creditCardTotal)}</p>
            <p className="text-xs text-muted-foreground mt-1">{creditCardCosts.length} item{creditCardCosts.length !== 1 ? "s" : ""}</p>
          </Card>
          <Card className="p-4 border-border">
            <div className="flex items-center gap-2 mb-1">
              <Receipt className="h-3.5 w-3.5 text-orange-500" />
              <p className="text-xs text-muted-foreground">Contas / Boletos</p>
            </div>
            <p className="text-xl font-bold">{fmt(billsTotal)}</p>
            <p className="text-xs text-muted-foreground mt-1">{billCosts.length} item{billCosts.length !== 1 ? "s" : ""}</p>
          </Card>
        </div>

        {/* Category filter badge */}
        {categoryFilter && (
          <div className="flex items-center gap-2">
            <Filter className="h-3.5 w-3.5 text-muted-foreground" />
            <span className="text-sm text-muted-foreground">Filtrando por:</span>
            <Badge variant="secondary" className="gap-1">
              {categoryFilter}
              <button onClick={() => setCategoryFilter(null)} className="ml-1 hover:text-destructive">
                <X className="h-3 w-3" />
              </button>
            </Badge>
          </div>
        )}

        {/* Main content grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Left: Cost sections (2 cols) */}
          <div className="lg:col-span-2 space-y-5">
            {/* Credit Card Section */}
            {(creditCardCosts.length > 0 || (!categoryFilter && costsWithData.some(c => c.is_credit_card))) && (
              <div className="space-y-2">
                <SectionHeader
                  icon={CreditCard} iconClass="text-blue-500" title="Cartão de Crédito"
                  count={creditCardCosts.length} open={creditCardOpen} onToggle={() => setCreditCardOpen(!creditCardOpen)}
                  total={creditCardTotal}
                />
                {creditCardOpen && (
                  <div className="space-y-1.5">
                    {creditCardCosts.length > 0 ? creditCardCosts.map(renderCostRow) : (
                      <p className="text-xs text-muted-foreground pl-8">Nenhum item nesta categoria</p>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Bills Section */}
            {(billCosts.length > 0 || (!categoryFilter && costsWithData.some(c => !c.is_credit_card))) && (
              <div className="space-y-2">
                <SectionHeader
                  icon={Receipt} iconClass="text-orange-500" title="Contas e Boletos"
                  count={billCosts.length} open={billsOpen} onToggle={() => setBillsOpen(!billsOpen)}
                  total={billsTotal}
                />
                {billsOpen && (
                  <div className="space-y-1.5">
                    {billCosts.length > 0 ? billCosts.map(renderCostRow) : (
                      <p className="text-xs text-muted-foreground pl-8">Nenhum item nesta categoria</p>
                    )}
                  </div>
                )}
              </div>
            )}

            {costsWithData.length === 0 && (
              <Card className="p-8 border-border">
                <div className="text-center text-muted-foreground space-y-2">
                  <Calendar className="h-12 w-12 mx-auto opacity-50" />
                  <p className="font-medium">Nenhum custo recorrente cadastrado</p>
                  <p className="text-sm">Adicione custos para começar o monitoramento</p>
                </div>
              </Card>
            )}

            {/* Suggestions */}
            {suggestions.length > 0 && !categoryFilter && (
              <div className="space-y-2">
                <button
                  onClick={() => setSuggestionsOpen(!suggestionsOpen)}
                  className="flex items-center gap-2 w-full group hover:opacity-80 transition-opacity"
                >
                  {suggestionsOpen ? <ChevronDown className="h-4 w-4 text-muted-foreground" /> : <ChevronRight className="h-4 w-4 text-muted-foreground" />}
                  <TrendingUp className="h-4 w-4 text-muted-foreground" />
                  <h2 className="font-semibold text-sm">Sugestões</h2>
                  <Badge variant="outline" className="text-xs">{suggestions.length}</Badge>
                </button>
                {suggestionsOpen && (
                  <div className="space-y-1.5">
                    {suggestions.map((s) => (
                      <div key={`${s.name}|${s.category}`} className="flex items-center gap-3 p-3 rounded-lg border border-dashed border-border bg-muted/30">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-medium text-sm truncate">{s.name}</span>
                            <Badge variant="outline" className="text-xs px-1.5 py-0">{s.category}</Badge>
                          </div>
                          <p className="text-xs text-muted-foreground mt-0.5">{s.count} transações · Média: {fmt(s.avgAmount)}</p>
                        </div>
                        <div className="flex gap-1 flex-shrink-0">
                          <Button size="sm" variant="outline" className="h-7 text-xs gap-1"
                            onClick={() => addRecurringCost.mutate({ expense_name: s.name, expense_category: s.category, due_day: 0, cost_type: "variable", is_credit_card: true })}>
                            <Plus className="h-3 w-3" /> Adicionar
                          </Button>
                          <Button size="sm" variant="ghost" className="h-7 w-7 p-0 text-muted-foreground hover:text-destructive"
                            onClick={() => {
                              const key = `${s.name}|${s.category}`;
                              const updated = new Set(dismissedSuggestions);
                              updated.add(key);
                              setDismissedSuggestions(updated);
                              localStorage.setItem("dismissed-recurring-suggestions", JSON.stringify([...updated]));
                              toast.success("Sugestão ignorada");
                            }}>
                            <X className="h-3 w-3" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right: Category pie chart with click-to-filter */}
          {categoryData.length > 0 && (
            <div>
              <Card className="p-4 border-border">
                <div className="flex items-center gap-2 mb-3">
                  <PieChart className="h-4 w-4 text-muted-foreground" />
                  <h2 className="font-semibold text-sm">Por Categoria</h2>
                  {categoryFilter && (
                    <Button variant="ghost" size="sm" className="h-5 text-xs px-1.5 ml-auto" onClick={() => setCategoryFilter(null)}>
                      Limpar filtro
                    </Button>
                  )}
                </div>
                <div className="h-[200px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <RechartsPie>
                      <Pie
                        data={categoryData}
                        cx="50%"
                        cy="50%"
                        innerRadius={45}
                        outerRadius={80}
                        paddingAngle={2}
                        dataKey="value"
                        cursor="pointer"
                        onClick={(data) => {
                          if (categoryFilter === data.name) {
                            setCategoryFilter(null);
                          } else {
                            setCategoryFilter(data.name);
                          }
                        }}
                      >
                        {categoryData.map((entry, idx) => (
                          <Cell
                            key={idx}
                            fill={entry.color}
                            opacity={categoryFilter && categoryFilter !== entry.name ? 0.3 : 1}
                            stroke={categoryFilter === entry.name ? "hsl(var(--foreground))" : "none"}
                            strokeWidth={categoryFilter === entry.name ? 2 : 0}
                          />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(value: number) => fmt(value)}
                        contentStyle={{
                          backgroundColor: "hsl(var(--card))",
                          border: "1px solid hsl(var(--border))",
                          borderRadius: "8px",
                          fontSize: "12px",
                        }}
                      />
                    </RechartsPie>
                  </ResponsiveContainer>
                </div>
                <div className="space-y-1.5 mt-2">
                  {categoryData.map((cat) => (
                    <button
                      key={cat.name}
                      onClick={() => setCategoryFilter(categoryFilter === cat.name ? null : cat.name)}
                      className={cn(
                        "flex items-center justify-between text-xs w-full rounded px-1.5 py-1 transition-colors hover:bg-muted",
                        categoryFilter === cat.name && "bg-muted ring-1 ring-primary/30"
                      )}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <div
                          className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                          style={{ backgroundColor: cat.color, opacity: categoryFilter && categoryFilter !== cat.name ? 0.3 : 1 }}
                        />
                        <span className={cn("truncate", categoryFilter && categoryFilter !== cat.name && "text-muted-foreground")}>{cat.name}</span>
                      </div>
                      <div className="flex items-center gap-2 flex-shrink-0">
                        <span className="font-semibold">{fmt(cat.value)}</span>
                        <span className="text-muted-foreground">({((cat.value / totalMonthlyEstimate) * 100).toFixed(0)}%)</span>
                      </div>
                    </button>
                  ))}
                </div>
              </Card>
            </div>
          )}
        </div>
      </div>

      {selectedCost && (
        <RecurringCostTransactions
          open={!!selectedCost}
          onOpenChange={(open) => !open && setSelectedCost(null)}
          expenseName={selectedCost.name}
          expenseCategory={selectedCost.category}
        />
      )}
    </div>
  );
};

export default RecurringCosts;
