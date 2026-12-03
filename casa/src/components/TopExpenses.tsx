import { useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { format } from "date-fns";
import { TrendingDown } from "lucide-react";
import { cn } from "@/lib/utils";

interface TopExpensesProps {
  expenses: Array<{ id: string; date: string; amount: number; description: string; category: string }>;
}

const TopExpenses = ({ expenses }: TopExpensesProps) => {
  const top5 = useMemo(() => {
    return [...expenses]
      .sort((a, b) => Number(b.amount) - Number(a.amount))
      .slice(0, 5);
  }, [expenses]);

  const maxAmount = top5.length > 0 ? Number(top5[0].amount) : 1;

  if (top5.length === 0) return null;

  return (
    <Card>
      <CardHeader className="p-4 md:p-6">
        <CardTitle className="text-base md:text-xl flex items-center gap-2">
          <TrendingDown className="h-5 w-5 text-destructive" />
          Top 5 Maiores Gastos
        </CardTitle>
        <CardDescription className="text-xs md:text-sm">
          As despesas mais significativas do período selecionado
        </CardDescription>
      </CardHeader>
      <CardContent className="p-4 md:p-6 pt-0 space-y-4">
        {top5.map((expense, index) => {
          const amount = Number(expense.amount);
          const barWidth = (amount / maxAmount) * 100;
          return (
            <div key={expense.id} className="space-y-2">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <span className={cn(
                    "flex items-center justify-center w-7 h-7 rounded-full text-xs font-bold flex-shrink-0",
                    index === 0 ? "bg-destructive text-destructive-foreground" :
                    index === 1 ? "bg-orange-500 text-white" :
                    "bg-muted text-muted-foreground"
                  )}>
                    {index + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium truncate">{expense.description}</p>
                    <p className="text-xs text-muted-foreground">
                      {expense.category} • {format(new Date(expense.date), "dd/MM/yyyy")}
                    </p>
                  </div>
                </div>
                <span className="text-sm font-bold text-destructive flex-shrink-0">
                  R$ {amount.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                </span>
              </div>
              <div className="w-full">
                <div className="h-2 w-full bg-secondary rounded-full overflow-hidden">
                  <div
                    className={cn(
                      "h-full rounded-full transition-all duration-500",
                      index === 0 ? "bg-destructive" :
                      index === 1 ? "bg-orange-500" :
                      "bg-muted-foreground/40"
                    )}
                    style={{ width: `${barWidth}%` }}
                  />
                </div>
              </div>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
};

export default TopExpenses;