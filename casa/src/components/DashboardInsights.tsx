import { useMemo } from "react";
import { TrendingUp, TrendingDown, AlertTriangle, Lightbulb, Target } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface InsightProps {
  currentMonthExpenses: Array<{ category: string; amount: number; description: string }>;
  lastMonthExpenses: Array<{ category: string; amount: number }>;
  currentMonthIncome: number;
  lastMonthIncome: number;
  budgets: Array<{ category: string; amount: number }>;
}

interface Insight {
  type: "warning" | "success" | "info" | "alert";
  icon: React.ReactNode;
  title: string;
  description: string;
}

export function DashboardInsights({
  currentMonthExpenses,
  lastMonthExpenses,
  currentMonthIncome,
  lastMonthIncome,
  budgets,
}: InsightProps) {
  const insights = useMemo(() => {
    const result: Insight[] = [];

    // Calculate totals
    const currentTotal = currentMonthExpenses.reduce((sum, e) => sum + Number(e.amount), 0);
    const lastTotal = lastMonthExpenses.reduce((sum, e) => sum + Number(e.amount), 0);

    // 1. Compare to last month spending
    if (lastTotal > 0) {
      const diff = currentTotal - lastTotal;
      const percentChange = ((diff / lastTotal) * 100).toFixed(0);

      if (diff > 0) {
        result.push({
          type: "warning",
          icon: <TrendingUp className="h-4 w-4" />,
          title: `Gastos ${percentChange}% maiores`,
          description: `Você gastou R$ ${Math.abs(diff).toLocaleString("pt-BR", { minimumFractionDigits: 2 })} a mais que o mês passado`,
        });
      } else if (diff < 0) {
        result.push({
          type: "success",
          icon: <TrendingDown className="h-4 w-4" />,
          title: `Economia de ${Math.abs(Number(percentChange))}%`,
          description: `Você economizou R$ ${Math.abs(diff).toLocaleString("pt-BR", { minimumFractionDigits: 2 })} comparado ao mês passado`,
        });
      }
    }

    // 2. Check budget alerts
    const spendingByCategory = currentMonthExpenses.reduce((acc, exp) => {
      acc[exp.category] = (acc[exp.category] || 0) + Number(exp.amount);
      return acc;
    }, {} as Record<string, number>);

    budgets.forEach((budget) => {
      const spent = spendingByCategory[budget.category] || 0;
      const percentage = (spent / budget.amount) * 100;

      if (percentage >= 100) {
        result.push({
          type: "alert",
          icon: <AlertTriangle className="h-4 w-4" />,
          title: `${budget.category} excedido`,
          description: `Orçamento ultrapassado em R$ ${(spent - budget.amount).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`,
        });
      } else if (percentage >= 80) {
        result.push({
          type: "warning",
          icon: <Target className="h-4 w-4" />,
          title: `${budget.category} próximo do limite`,
          description: `${percentage.toFixed(0)}% do orçamento usado (resta R$ ${(budget.amount - spent).toLocaleString("pt-BR", { minimumFractionDigits: 2 })})`,
        });
      }
    });

    // 3. Top expense category
    const categoryTotals = Object.entries(spendingByCategory).sort((a, b) => b[1] - a[1]);
    if (categoryTotals.length > 0) {
      const [topCategory, topAmount] = categoryTotals[0];
      const percentage = currentTotal > 0 ? ((topAmount / currentTotal) * 100).toFixed(0) : 0;
      result.push({
        type: "info",
        icon: <Lightbulb className="h-4 w-4" />,
        title: `Maior gasto: ${topCategory}`,
        description: `R$ ${topAmount.toLocaleString("pt-BR", { minimumFractionDigits: 2 })} (${percentage}% do total)`,
      });
    }

    // 4. Income comparison
    if (lastMonthIncome > 0 && currentMonthIncome > 0) {
      const incomeDiff = currentMonthIncome - lastMonthIncome;
      if (Math.abs(incomeDiff) > lastMonthIncome * 0.1) {
        result.push({
          type: incomeDiff > 0 ? "success" : "warning",
          icon: incomeDiff > 0 ? <TrendingUp className="h-4 w-4" /> : <TrendingDown className="h-4 w-4" />,
          title: incomeDiff > 0 ? "Receita aumentou" : "Receita diminuiu",
          description: `${Math.abs(((incomeDiff / lastMonthIncome) * 100)).toFixed(0)}% comparado ao mês passado`,
        });
      }
    }

    return result.slice(0, 4); // Max 4 insights
  }, [currentMonthExpenses, lastMonthExpenses, currentMonthIncome, lastMonthIncome, budgets]);

  if (insights.length === 0) return null;

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
      {insights.map((insight, idx) => (
        <Card
          key={idx}
          className={cn(
            "border-l-4",
            insight.type === "success" && "border-l-success",
            insight.type === "warning" && "border-l-yellow-500",
            insight.type === "alert" && "border-l-destructive",
            insight.type === "info" && "border-l-primary"
          )}
        >
          <CardContent className="p-3 flex items-start gap-3">
            <div
              className={cn(
                "p-2 rounded-full",
                insight.type === "success" && "bg-success/10 text-success",
                insight.type === "warning" && "bg-yellow-500/10 text-yellow-500",
                insight.type === "alert" && "bg-destructive/10 text-destructive",
                insight.type === "info" && "bg-primary/10 text-primary"
              )}
            >
              {insight.icon}
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-medium text-sm">{insight.title}</p>
              <p className="text-xs text-muted-foreground truncate">{insight.description}</p>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
