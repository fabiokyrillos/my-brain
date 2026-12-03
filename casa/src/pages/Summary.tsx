import { useState, useMemo } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useIncomes } from "@/hooks/useIncomes";
import { useExpenses } from "@/hooks/useExpenses";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { startOfMonth, endOfMonth, format, eachMonthOfInterval, startOfYear } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Loader2, TrendingUp, TrendingDown, DollarSign, ChevronDown, ChevronUp, Filter } from "lucide-react";
import { cn } from "@/lib/utils";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { DateRangeFilter } from "@/components/DateRangeFilter";
import SpendingHeatmap from "@/components/SpendingHeatmap";
import TopExpenses from "@/components/TopExpenses";
import { YearOverYearChart } from "@/components/YearOverYearChart";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";

interface MonthlyData {
  month: string;
  income: number;
  incomeCount: number;
  expense: number;
  expenseCount: number;
  balance: number;
  incomeTransactions?: any[];
  expenseTransactions?: any[];
}

interface ForecastMonth {
  month: string;
  income: number;
  expense: number;
  balance: number;
  confidence: string;
  insights: string;
}

interface Forecast {
  forecast: ForecastMonth[];
  summary: string;
}

const Summary = () => {
  const [forecastMonths, setForecastMonths] = useState<3 | 6 | 12>(6);
  const [forecast, setForecast] = useState<Forecast | null>(null);
  const [loading, setLoading] = useState(false);
  const [expandedMonth, setExpandedMonth] = useState<string | null>(null);
  const [expandedCategory, setExpandedCategory] = useState<string | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [transactionDialog, setTransactionDialog] = useState<{
    open: boolean;
    type: "income" | "expense";
    transactions: any[];
    month: string;
  }>({ open: false, type: "income", transactions: [], month: "" });

  // Date range state - default to current year
  const [startDate, setStartDate] = useState(format(startOfYear(new Date()), "yyyy-MM-dd"));
  const [endDate, setEndDate] = useState(format(endOfMonth(new Date()), "yyyy-MM-dd"));

  const handleDateRangeChange = (newStartDate: string, newEndDate: string) => {
    setStartDate(newStartDate);
    setEndDate(newEndDate);
  };

  const { data: allIncomesData } = useIncomes(startDate, endDate);
  const { data: allExpensesData } = useExpenses(startDate, endDate);
  const allIncomes = allIncomesData?.data ?? [];
  const allExpenses = allExpensesData?.data ?? [];

  // Available categories
  const availableCategories = useMemo(() => {
    const cats = new Set<string>();
    allExpenses.forEach(e => cats.add(e.category));
    allIncomes.forEach(i => cats.add(i.category));
    return Array.from(cats).sort();
  }, [allIncomes, allExpenses]);

  // Filtered data by category
  const filteredIncomes = useMemo(() => 
    categoryFilter === "all" ? allIncomes : allIncomes.filter(i => i.category === categoryFilter),
    [allIncomes, categoryFilter]
  );
  const filteredExpenses = useMemo(() => 
    categoryFilter === "all" ? allExpenses : allExpenses.filter(e => e.category === categoryFilter),
    [allExpenses, categoryFilter]
  );

  // Calculate totals and averages
  const kpiData = useMemo(() => {
    const totalIncome = filteredIncomes.reduce((sum, inc) => sum + Number(inc.amount), 0);
    const totalExpense = filteredExpenses.reduce((sum, exp) => sum + Number(exp.amount), 0);
    const totalBalance = totalIncome - totalExpense;

    const monthsWithData = new Set([
      ...filteredIncomes.map(inc => format(new Date(inc.date), "yyyy-MM")),
      ...filteredExpenses.map(exp => format(new Date(exp.date), "yyyy-MM"))
    ]).size;

    const monthCount = monthsWithData > 0 ? monthsWithData : 1;
    
    return {
      totalIncome,
      totalExpense,
      totalBalance,
      avgIncome: totalIncome / monthCount,
      avgExpense: totalExpense / monthCount,
      avgBalance: totalBalance / monthCount,
    };
  }, [filteredIncomes, filteredExpenses]);


  const monthlyData = useMemo(() => {
    const months = eachMonthOfInterval({
      start: new Date(startDate),
      end: new Date(endDate),
    });

    return months.map((month) => {
      const monthStart = format(startOfMonth(month), "yyyy-MM-dd");
      const monthEnd = format(endOfMonth(month), "yyyy-MM-dd");

      const monthIncomes = filteredIncomes.filter(
        (inc) => {
          const incDate = inc.date;
          return incDate >= monthStart && incDate <= monthEnd;
        }
      );
      const monthExpenses = filteredExpenses.filter(
        (exp) => {
          const expDate = exp.date;
          return expDate >= monthStart && expDate <= monthEnd;
        }
      );

      const income = monthIncomes.reduce((sum, inc) => sum + Number(inc.amount), 0);
      const expense = monthExpenses.reduce((sum, exp) => sum + Number(exp.amount), 0);

      return {
        month: format(month, "yyyy-MM"),
        monthLabel: format(month, "MMM/yyyy", { locale: ptBR }),
        income,
        incomeCount: monthIncomes.length,
        expense,
        expenseCount: monthExpenses.length,
        balance: income - expense,
        incomeTransactions: monthIncomes,
        expenseTransactions: monthExpenses,
      };
    })
    .filter((data) => data.income > 0 || data.expense > 0) // Only show months with data
    .reverse();
  }, [filteredIncomes, filteredExpenses, startDate, endDate]);

  // Prepare chart data
  const chartData = useMemo(() => {
    return monthlyData.slice().reverse().map((data) => ({
      month: data.monthLabel,
      receita: data.income,
      despesa: data.expense,
      saldo: data.balance,
    }));
  }, [monthlyData]);

  const generateForecast = async () => {
    setLoading(true);
    try {
      // Exclude current month from historical data
      const currentMonth = format(new Date(), "yyyy-MM");
      const historicalData = monthlyData
        .slice(0, 12)
        .map((m) => ({
          month: m.month,
          income: m.income,
          expense: m.expense,
          balance: m.balance,
        }));

      const { data, error } = await supabase.functions.invoke("financial-forecast", {
        body: { historicalData, months: forecastMonths },
      });

      if (error) throw error;
      setForecast(data);
      toast.success("Previsão gerada com sucesso!");
    } catch (error: any) {
      console.error("Forecast error:", error);
      toast.error(error.message || "Erro ao gerar previsão");
    } finally {
      setLoading(false);
    }
  };

  const showTransactions = (month: string, type: "income" | "expense", transactions: any[]) => {
    const monthLabel = format(new Date(month + "-01"), "MMMM/yyyy", { locale: ptBR });
    setTransactionDialog({
      open: true,
      type,
      transactions,
      month: monthLabel,
    });
    setExpandedCategory(null); // Reset expanded category when opening new dialog
  };

  // Group transactions by category
  const groupedByCategory = useMemo(() => {
    if (!transactionDialog.transactions.length) return [];
    
    const categoryMap = new Map<string, { transactions: any[]; total: number }>();
    
    transactionDialog.transactions.forEach((transaction) => {
      const category = transaction.category;
      if (!categoryMap.has(category)) {
        categoryMap.set(category, { transactions: [], total: 0 });
      }
      const group = categoryMap.get(category)!;
      group.transactions.push(transaction);
      group.total += Number(transaction.amount);
    });

    return Array.from(categoryMap.entries())
      .map(([category, data]) => ({
        category,
        total: data.total,
        count: data.transactions.length,
        transactions: data.transactions.sort((a, b) => 
          new Date(b.date).getTime() - new Date(a.date).getTime()
        ),
      }))
      .sort((a, b) => b.total - a.total);
  }, [transactionDialog.transactions]);

  return (
    <div className="flex-1 p-4 md:p-6 pb-24 md:pb-6 overflow-x-hidden overflow-y-auto">
      <div className="max-w-7xl mx-auto space-y-4 md:space-y-6">
        <div className="flex flex-col gap-3 md:gap-4">
          <h1 className="text-xl md:text-3xl font-bold">Resumo e Previsões</h1>
          <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center">
            <DateRangeFilter onDateRangeChange={handleDateRangeChange} />
            <div className="flex items-center gap-2">
              <Filter className="h-4 w-4 text-muted-foreground flex-shrink-0" />
              <Select value={categoryFilter} onValueChange={setCategoryFilter}>
                <SelectTrigger className="w-[180px] h-9 text-sm">
                  <SelectValue placeholder="Categoria" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todas categorias</SelectItem>
                  {availableCategories.map(cat => (
                    <SelectItem key={cat} value={cat}>{cat}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>

        {/* KPI Strip - Minimalist */}
        <Card className="p-4 border-border">
          <div className="flex flex-col md:flex-row md:items-center gap-4 md:gap-8">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1">
                <TrendingUp className="h-4 w-4 text-income flex-shrink-0" />
                <span className="text-xs text-muted-foreground">Receita</span>
              </div>
              <p className="text-lg font-bold text-income truncate">
                R$ {kpiData.totalIncome.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
              </p>
              <p className="text-xs text-muted-foreground">
                Média: R$ {kpiData.avgIncome.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}/mês
              </p>
            </div>
            <div className="hidden md:block w-px h-12 bg-border" />
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1">
                <TrendingDown className="h-4 w-4 text-expense flex-shrink-0" />
                <span className="text-xs text-muted-foreground">Despesa</span>
              </div>
              <p className="text-lg font-bold text-expense truncate">
                R$ {kpiData.totalExpense.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
              </p>
              <p className="text-xs text-muted-foreground">
                Média: R$ {kpiData.avgExpense.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}/mês
              </p>
            </div>
            <div className="hidden md:block w-px h-12 bg-border" />
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1">
                <DollarSign className="h-4 w-4 text-primary flex-shrink-0" />
                <span className="text-xs text-muted-foreground">Saldo</span>
              </div>
              <p className={cn("text-lg font-bold truncate", kpiData.totalBalance >= 0 ? "text-income" : "text-expense")}>
                R$ {kpiData.totalBalance.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
              </p>
              <p className="text-xs text-muted-foreground">
                Média: R$ {kpiData.avgBalance.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}/mês
              </p>
            </div>
          </div>
        </Card>

        {/* Combined Chart */}
        <Card>
          <CardHeader className="p-4 md:p-6">
            <CardTitle className="text-base md:text-xl">Análise Comparativa</CardTitle>
            <CardDescription className="text-xs md:text-sm">Receitas, despesas e saldo por mês</CardDescription>
          </CardHeader>
          <CardContent className="p-4 md:p-6 pt-0">
            <ResponsiveContainer width="100%" height={400}>
              <ComposedChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis
                  dataKey="month"
                  stroke="hsl(var(--muted-foreground))"
                  fontSize={12}
                  tickLine={false}
                />
                <YAxis
                  stroke="hsl(var(--muted-foreground))"
                  fontSize={12}
                  tickLine={false}
                  tickFormatter={(value) => `R$ ${(value / 1000).toFixed(0)}k`}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "hsl(var(--card))",
                    border: "1px solid hsl(var(--border))",
                    borderRadius: "8px",
                  }}
                  formatter={(value: number) =>
                    `R$ ${value.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`
                  }
                />
                <Legend />
                <Bar
                  dataKey="receita"
                  fill="hsl(var(--success))"
                  name="Receita"
                  radius={[8, 8, 0, 0]}
                />
                <Bar
                  dataKey="despesa"
                  fill="hsl(var(--destructive))"
                  name="Despesa"
                  radius={[8, 8, 0, 0]}
                />
                <Line
                  type="monotone"
                  dataKey="saldo"
                  stroke="hsl(var(--primary))"
                  strokeWidth={3}
                  name="Saldo"
                  dot={{ fill: "hsl(var(--primary))", r: 5 }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Year over Year */}
        <YearOverYearChart currentDate={new Date()} />

        {/* Heatmap + Top 5 */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <SpendingHeatmap expenses={allExpenses} startDate={startDate} endDate={endDate} />
          <TopExpenses expenses={allExpenses} />
        </div>

        {/* Historical Data */}
        <Card>
          <CardHeader className="p-4 md:p-6">
            <CardTitle className="text-base md:text-xl">Histórico Mensal</CardTitle>
            <CardDescription className="text-xs md:text-sm">Receitas, despesas e saldo dos últimos meses</CardDescription>
          </CardHeader>
          <CardContent className="p-4 md:p-6 pt-0">
            <div className="space-y-2">
              {monthlyData.map((data) => (
                <div key={data.month}>
                  <div
                    className="flex items-center justify-between p-3 md:p-4 rounded-lg hover:bg-secondary/50 transition-colors cursor-pointer"
                    onClick={() => setExpandedMonth(expandedMonth === data.month ? null : data.month)}
                  >
                    <div className="flex flex-col md:flex-row md:items-center gap-2 md:gap-4 flex-1 min-w-0">
                      <span className="font-medium capitalize text-sm md:text-base md:min-w-[100px]">{data.monthLabel}</span>
                      <div className="flex flex-wrap gap-3 md:gap-6 flex-1 text-xs md:text-sm">
                        <div className="flex items-center gap-1 md:gap-2">
                          <TrendingUp className="h-3 w-3 md:h-4 md:w-4 text-success flex-shrink-0" />
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              showTransactions(data.month, "income", data.incomeTransactions || []);
                            }}
                            className="text-success hover:underline truncate"
                          >
                            R$ {data.income.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                            <span className="text-muted-foreground ml-1">({data.incomeCount})</span>
                          </button>
                        </div>
                        <div className="flex items-center gap-1 md:gap-2">
                          <TrendingDown className="h-3 w-3 md:h-4 md:w-4 text-destructive flex-shrink-0" />
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              showTransactions(data.month, "expense", data.expenseTransactions || []);
                            }}
                            className="text-destructive hover:underline truncate"
                          >
                            R$ {data.expense.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                            <span className="text-muted-foreground ml-1">({data.expenseCount})</span>
                          </button>
                        </div>
                        <div className="flex items-center gap-1 md:gap-2">
                          <DollarSign className="h-3 w-3 md:h-4 md:w-4 text-primary flex-shrink-0" />
                          <span
                            className={cn(
                              "font-medium truncate",
                              data.balance >= 0 ? "text-success" : "text-destructive"
                            )}
                          >
                            R$ {data.balance.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                          </span>
                        </div>
                      </div>
                    </div>
                    {expandedMonth === data.month ? (
                      <ChevronUp className="h-4 w-4 md:h-5 md:w-5 text-muted-foreground flex-shrink-0" />
                    ) : (
                      <ChevronDown className="h-4 w-4 md:h-5 md:w-5 text-muted-foreground flex-shrink-0" />
                    )}
                  </div>
                  {expandedMonth === data.month && (
                    <div className="pl-6 md:pl-8 pr-3 md:pr-4 pb-3 md:pb-4 space-y-1 md:space-y-2">
                      <div className="text-xs md:text-sm text-muted-foreground">
                        <p>Média por receita: R$ {data.incomeCount > 0 ? (data.income / data.incomeCount).toLocaleString("pt-BR", { minimumFractionDigits: 2 }) : "0,00"}</p>
                        <p>Média por despesa: R$ {data.expenseCount > 0 ? (data.expense / data.expenseCount).toLocaleString("pt-BR", { minimumFractionDigits: 2 }) : "0,00"}</p>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Forecast Section */}
        <Card>
          <CardHeader className="p-4 md:p-6">
            <CardTitle className="text-base md:text-xl">Previsão com IA</CardTitle>
            <CardDescription className="text-xs md:text-sm">
              Gere previsões baseadas no histórico usando inteligência artificial
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 p-4 md:p-6 pt-0">
            <div className="flex gap-2">
              {[3, 6, 12].map((months) => (
                <Button
                  key={months}
                  variant={forecastMonths === months ? "default" : "outline"}
                  onClick={() => setForecastMonths(months as 3 | 6 | 12)}
                >
                  {months} meses
                </Button>
              ))}
              <Button onClick={generateForecast} disabled={loading} className="ml-auto">
                {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Gerar Previsão
              </Button>
            </div>

            {forecast && (
              <div className="space-y-4 mt-6">
                <div className="p-4 bg-secondary/50 rounded-lg">
                  <p className="text-sm">{forecast.summary}</p>
                </div>
                <div className="space-y-2">
                  {forecast.forecast.map((item) => (
                    <div
                      key={item.month}
                      className="p-4 rounded-lg border border-border space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-medium capitalize">
                          {format(new Date(item.month + "-01"), "MMMM/yyyy", { locale: ptBR })}
                        </span>
                        <span className={cn(
                          "text-xs px-2 py-1 rounded",
                          item.confidence === "high" && "bg-success/20 text-success",
                          item.confidence === "medium" && "bg-primary/20 text-primary",
                          item.confidence === "low" && "bg-destructive/20 text-destructive"
                        )}>
                          {item.confidence === "high" ? "Alta confiança" : 
                           item.confidence === "medium" ? "Média confiança" : "Baixa confiança"}
                        </span>
                      </div>
                      <div className="grid grid-cols-3 gap-4 text-sm">
                        <div>
                          <span className="text-muted-foreground">Receita: </span>
                          <span className="text-success font-medium">
                            R$ {item.income.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                          </span>
                        </div>
                        <div>
                          <span className="text-muted-foreground">Despesa: </span>
                          <span className="text-destructive font-medium">
                            R$ {item.expense.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                          </span>
                        </div>
                        <div>
                          <span className="text-muted-foreground">Saldo: </span>
                          <span className={cn(
                            "font-medium",
                            item.balance >= 0 ? "text-success" : "text-destructive"
                          )}>
                            R$ {item.balance.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                          </span>
                        </div>
                      </div>
                      {item.insights && (
                        <p className="text-sm text-muted-foreground pt-2 border-t border-border">
                          {item.insights}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Transaction Details Dialog */}
        <Dialog open={transactionDialog.open} onOpenChange={(open) => {
          setTransactionDialog({ ...transactionDialog, open });
          if (!open) setExpandedCategory(null);
        }}>
          <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="capitalize">
                {transactionDialog.type === "income" ? "Receitas" : "Despesas"} - {transactionDialog.month}
              </DialogTitle>
              <DialogDescription>
                {transactionDialog.transactions.length} transação(ões) • Total: R${" "}
                {transactionDialog.transactions
                  .reduce((sum, t) => sum + Number(t.amount), 0)
                  .toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-2">
              {groupedByCategory.map((group) => (
                <Collapsible
                  key={group.category}
                  open={expandedCategory === group.category}
                  onOpenChange={(open) => setExpandedCategory(open ? group.category : null)}
                >
                  <CollapsibleTrigger asChild>
                    <div className="flex items-center justify-between p-4 rounded-lg border border-border hover:bg-secondary/50 cursor-pointer transition-colors">
                      <div className="flex items-center gap-3">
                        {expandedCategory === group.category ? (
                          <ChevronUp className="h-4 w-4 text-muted-foreground" />
                        ) : (
                          <ChevronDown className="h-4 w-4 text-muted-foreground" />
                        )}
                        <div>
                          <p className="font-medium">{group.category}</p>
                          <p className="text-sm text-muted-foreground">{group.count} transação(ões)</p>
                        </div>
                      </div>
                      <span
                        className={cn(
                          "font-semibold text-lg",
                          transactionDialog.type === "income" ? "text-success" : "text-destructive"
                        )}
                      >
                        R$ {group.total.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                      </span>
                    </div>
                  </CollapsibleTrigger>
                  <CollapsibleContent className="pt-2 pl-8 space-y-2">
                    {group.transactions.map((transaction) => (
                      <div
                        key={transaction.id}
                        className="flex items-center justify-between p-3 rounded border border-border bg-secondary/20"
                      >
                        <div>
                          <p className="font-medium text-sm">{transaction.description}</p>
                          <p className="text-xs text-muted-foreground">
                            {format(new Date(transaction.date), "dd/MM/yyyy")}
                          </p>
                        </div>
                        <span
                          className={cn(
                            "font-semibold",
                            transactionDialog.type === "income" ? "text-success" : "text-destructive"
                          )}
                        >
                          R$ {Number(transaction.amount).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                        </span>
                      </div>
                    ))}
                  </CollapsibleContent>
                </Collapsible>
              ))}
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
};

export default Summary;
