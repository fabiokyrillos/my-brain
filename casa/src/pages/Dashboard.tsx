import { useState, useMemo } from "react";
import { ChevronLeft, ChevronRight, ExternalLink, ArrowRightLeft, AlertTriangle } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Cell, Pie, PieChart, ResponsiveContainer } from "recharts";
import { useIncomes } from "@/hooks/useIncomes";
import { useExpenses } from "@/hooks/useExpenses";
import { useBudgets } from "@/hooks/useBudgets";
import { startOfMonth, endOfMonth, addMonths, format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { BudgetManager } from "@/components/BudgetManager";
import { DashboardInsights } from "@/components/DashboardInsights";
import { ForecastSummary } from "@/components/ForecastSummary";
import SpendingComparison from "@/components/SpendingComparison";
import { SavingsGoals } from "@/components/SavingsGoals";
import { MonthlyEvolutionChart } from "@/components/MonthlyEvolutionChart";
import { ExportPDFButton } from "@/components/ExportPDFButton";
import { format as fmtDate } from "date-fns";
import { MonthYearPicker } from "@/components/MonthYearPicker";
import { Badge } from "@/components/ui/badge";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

const Dashboard = () => {
  const [currentDate, setCurrentDate] = useState(addMonths(new Date(), -1));

  const startDate = format(startOfMonth(currentDate), "yyyy-MM-dd");
  const endDate = format(endOfMonth(currentDate), "yyyy-MM-dd");

  // Last month for comparisons
  const lastMonth = addMonths(currentDate, -1);
  const lastMonthStart = format(startOfMonth(lastMonth), "yyyy-MM-dd");
  const lastMonthEnd = format(endOfMonth(lastMonth), "yyyy-MM-dd");

  // Historical data for forecast (last 12 months)
  const historicalStart = format(startOfMonth(addMonths(currentDate, -12)), "yyyy-MM-dd");

  const { data: incomesData } = useIncomes(startDate, endDate);
  const { data: expensesData } = useExpenses(startDate, endDate);
  const { data: lastMonthIncomesData } = useIncomes(lastMonthStart, lastMonthEnd);
  const { data: lastMonthExpensesData } = useExpenses(lastMonthStart, lastMonthEnd);
  const { data: historicalIncomesData } = useIncomes(historicalStart, endDate);
  const { data: historicalExpensesData } = useExpenses(historicalStart, endDate);
  
  const incomes = incomesData?.data ?? [];
  const expenses = expensesData?.data ?? [];
  const lastMonthIncomes = lastMonthIncomesData?.data ?? [];
  const lastMonthExpenses = lastMonthExpensesData?.data ?? [];
  const historicalIncomes = historicalIncomesData?.data ?? [];
  const historicalExpenses = historicalExpensesData?.data ?? [];
  const { budgets } = useBudgets(currentDate);

  // Count potential duplicates (expenses with same description+amount+date)
  const { data: duplicateCount = 0 } = useQuery({
    queryKey: ["duplicate_count", startDate, endDate],
    queryFn: async () => {
      const allExpenses = expensesData?.data ?? [];
      const seen = new Map<string, number>();
      allExpenses.forEach((e) => {
        const key = `${e.description}|${e.amount}|${e.date}`;
        seen.set(key, (seen.get(key) || 0) + 1);
      });
      return Array.from(seen.values()).filter(c => c > 1).reduce((s, c) => s + c, 0);
    },
    enabled: !!(expensesData?.data),
  });

  const handlePrevMonth = () => setCurrentDate(addMonths(currentDate, -1));
  const handleNextMonth = () => setCurrentDate(addMonths(currentDate, 1));

  const { totalIncome, totalExpense, balance, categoryData } = useMemo(() => {
    const totalIncome = incomes.reduce((sum, inc) => sum + Number(inc.amount), 0);
    const totalExpense = expenses.reduce((sum, exp) => sum + Number(exp.amount), 0);
    const balance = totalIncome - totalExpense;

    const categoryMap = new Map<string, number>();
    expenses.forEach((exp) => {
      const current = categoryMap.get(exp.category) || 0;
      categoryMap.set(exp.category, current + Number(exp.amount));
    });

    const colors = [
      "hsl(var(--primary))",
      "hsl(142 76% 36%)",
      "hsl(0 72% 51%)",
      "hsl(43 96% 56%)",
      "hsl(280 65% 60%)",
      "hsl(24 96% 56%)",
      "hsl(180 65% 60%)",
    ];

    const sorted = Array.from(categoryMap.entries())
      .map(([name, value], idx) => ({ name, value, color: colors[idx % colors.length] }))
      .sort((a, b) => b.value - a.value);

    const top7 = sorted.slice(0, 7);
    const restValue = sorted.slice(7).reduce((s, d) => s + d.value, 0);
    const categoryData = restValue > 0
      ? [...top7, { name: "Outros", value: restValue, color: "hsl(0 0% 55%)" }]
      : top7;

    return { totalIncome, totalExpense, balance, categoryData };
  }, [incomes, expenses]);

  const lastMonthTotals = useMemo(() => ({
    income: lastMonthIncomes.reduce((sum, inc) => sum + Number(inc.amount), 0),
    expense: lastMonthExpenses.reduce((sum, exp) => sum + Number(exp.amount), 0),
  }), [lastMonthIncomes, lastMonthExpenses]);

  // Prepare historical data for forecast
  const historicalData = useMemo(() => {
    const monthMap = new Map<string, { income: number; expense: number }>();

    historicalIncomes.forEach((inc) => {
      const month = format(new Date(inc.date), "yyyy-MM");
      const current = monthMap.get(month) || { income: 0, expense: 0 };
      current.income += Number(inc.amount);
      monthMap.set(month, current);
    });

    historicalExpenses.forEach((exp) => {
      const month = format(new Date(exp.date), "yyyy-MM");
      const current = monthMap.get(month) || { income: 0, expense: 0 };
      current.expense += Number(exp.amount);
      monthMap.set(month, current);
    });

    return Array.from(monthMap.entries())
      .map(([month, data]) => ({
        month,
        income: data.income,
        expense: data.expense,
        balance: data.income - data.expense,
      }))
      .sort((a, b) => b.month.localeCompare(a.month))
      .slice(0, 12);
  }, [historicalIncomes, historicalExpenses, currentDate]);

  return (
    <div className="flex-1 p-4 md:p-6 pb-24 md:pb-6 overflow-x-hidden overflow-y-auto">
      <div className="max-w-7xl mx-auto space-y-4 md:space-y-6">
        {/* Header */}
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2 min-w-0">
            <h1 className="text-2xl md:text-3xl font-bold truncate">Dashboard</h1>
            <ExportPDFButton currentDate={currentDate} />
          </div>
          <div className="flex items-center gap-1 shrink-0">
            {duplicateCount > 0 && (
              <Link to="/financeiro/duplicatas">
                <Badge variant="destructive" className="gap-1 cursor-pointer hover:bg-destructive/80">
                  <AlertTriangle className="h-3 w-3" />
                  {duplicateCount} duplicata{duplicateCount > 1 ? "s" : ""}
                </Badge>
              </Link>
            )}
            <Button variant="ghost" size="icon" onClick={handlePrevMonth}>
              <ChevronLeft className="h-5 w-5" />
            </Button>
            <MonthYearPicker currentDate={currentDate} onDateChange={setCurrentDate} />
            <Button variant="ghost" size="icon" onClick={handleNextMonth}>
              <ChevronRight className="h-5 w-5" />
            </Button>
          </div>
        </div>

        {/* Compact Summary Bar */}
        <Card className="p-4 border-border">
          <div className="grid grid-cols-3 gap-4">
            <div className="space-y-1">
              <p className="text-xs text-muted-foreground">Saldo Atual</p>
              <p className={`text-xl font-bold ${balance < 0 ? "text-expense" : "text-income"}`}>
                R$ {Math.abs(balance).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
              </p>
            </div>
            <div className="space-y-1">
              <p className="text-xs text-muted-foreground">Receitas</p>
              <p className="text-xl font-bold text-income">
                R$ {totalIncome.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
              </p>
            </div>
            <div className="space-y-1">
              <p className="text-xs text-muted-foreground">Despesas</p>
              <p className="text-xl font-bold text-expense">
                R$ {totalExpense.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
              </p>
            </div>
          </div>
        </Card>

        {/* Insights */}
        <DashboardInsights
          currentMonthExpenses={expenses}
          lastMonthExpenses={lastMonthExpenses}
          currentMonthIncome={totalIncome}
          lastMonthIncome={lastMonthTotals.income}
          budgets={budgets}
        />

        {/* Main Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Category Distribution */}
          <Card className="p-6 border-border lg:col-span-2">
            <h2 className="text-xl font-semibold mb-6">Despesas por Categoria</h2>
            <div className="flex flex-col lg:flex-row items-center gap-8">
              <div className="w-full lg:w-1/2 h-[250px]">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={categoryData}
                      cx="50%"
                      cy="50%"
                      innerRadius={50}
                      outerRadius={90}
                      paddingAngle={2}
                      dataKey="value"
                    >
                      {categoryData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="flex-1 space-y-2 w-full">
                {categoryData.map((category, index) => (
                  <div key={index} className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div
                        className="w-3 h-3 rounded-full"
                        style={{ backgroundColor: category.color }}
                      />
                      <span className="text-sm">{category.name}</span>
                    </div>
                    <span className="text-sm font-semibold">
                      R$ {category.value.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                    </span>
                  </div>
                ))}
                {categoryData.length === 0 && (
                  <p className="text-sm text-muted-foreground text-center py-4">
                    Nenhuma despesa registrada este mês
                  </p>
                )}
              </div>
            </div>
          </Card>

          {/* Budget Manager & Goals */}
          <div className="space-y-6">
            <div>
              <BudgetManager startDate={startDate} endDate={endDate} />
              <div className="mt-2 text-center">
                <Link to="/financeiro/despesas" className="text-xs text-muted-foreground hover:text-primary inline-flex items-center gap-1">
                  <ExternalLink className="h-3 w-3" />
                  Gerenciar orçamentos completo
                </Link>
              </div>
            </div>
            <SavingsGoals currentDate={currentDate} balance={balance} />
            <ForecastSummary historicalData={historicalData} />
          </div>
        </div>

        {/* Monthly Evolution Chart */}
        <MonthlyEvolutionChart currentDate={currentDate} />

        {/* Link to Comparativo */}
        <div className="flex justify-center">
          <Link to="/comparativo">
            <Button variant="outline" className="gap-2">
              <ArrowRightLeft className="h-4 w-4" />
              Ver Comparativo Completo
            </Button>
          </Link>
        </div>

        {/* Spending Comparison */}
        <SpendingComparison
          currentExpenses={expenses}
          lastMonthExpenses={lastMonthExpenses}
          currentIncome={totalIncome}
          lastMonthIncome={lastMonthTotals.income}
          currentLabel={fmtDate(currentDate, "MMM", { locale: ptBR })}
          lastMonthLabel={fmtDate(lastMonth, "MMM", { locale: ptBR })}
        />
      </div>
    </div>
  );
};

export default Dashboard;
