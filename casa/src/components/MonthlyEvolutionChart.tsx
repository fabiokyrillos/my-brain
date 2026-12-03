import { useMemo } from "react";
import { Card } from "@/components/ui/card";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import { format, subMonths, startOfMonth, endOfMonth } from "date-fns";
import { ptBR } from "date-fns/locale";
import { useIncomes } from "@/hooks/useIncomes";
import { useExpenses } from "@/hooks/useExpenses";

interface MonthlyEvolutionChartProps {
  currentDate: Date;
}

export const MonthlyEvolutionChart = ({ currentDate }: MonthlyEvolutionChartProps) => {
  const startDate = format(startOfMonth(subMonths(currentDate, 11)), "yyyy-MM-dd");
  const endDate = format(endOfMonth(currentDate), "yyyy-MM-dd");

  const { data: incomesData } = useIncomes(startDate, endDate);
  const { data: expensesData } = useExpenses(startDate, endDate);

  const chartData = useMemo(() => {
    const incomes = incomesData?.data ?? [];
    const expenses = expensesData?.data ?? [];
    const monthMap = new Map<string, { income: number; expense: number }>();

    // Initialize all 12 months
    for (let i = 11; i >= 0; i--) {
      const m = format(subMonths(currentDate, i), "yyyy-MM");
      monthMap.set(m, { income: 0, expense: 0 });
    }

    incomes.forEach((inc) => {
      const m = format(new Date(inc.date), "yyyy-MM");
      const cur = monthMap.get(m);
      if (cur) cur.income += Number(inc.amount);
    });

    expenses.forEach((exp) => {
      const m = format(new Date(exp.date), "yyyy-MM");
      const cur = monthMap.get(m);
      if (cur) cur.expense += Number(exp.amount);
    });

    return Array.from(monthMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([month, data]) => ({
        month: format(new Date(month + "-01"), "MMM yy", { locale: ptBR }),
        Receitas: data.income,
        Despesas: data.expense,
        Saldo: data.income - data.expense,
      }));
  }, [incomesData, expensesData, currentDate]);

  const formatValue = (value: number) =>
    `R$ ${Math.abs(value).toLocaleString("pt-BR", { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;

  return (
    <Card className="p-6 border-border">
      <h2 className="text-xl font-semibold mb-4">Evolução Mensal (12 meses)</h2>
      <div className="h-[300px]">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={chartData}>
            <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
            <XAxis
              dataKey="month"
              className="text-xs"
              tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }}
            />
            <YAxis
              tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`}
              className="text-xs"
              tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }}
              width={45}
            />
            <Tooltip
              formatter={(value: number) => formatValue(value)}
              contentStyle={{
                backgroundColor: "hsl(var(--card))",
                border: "1px solid hsl(var(--border))",
                borderRadius: "8px",
                color: "hsl(var(--foreground))",
              }}
            />
            <Legend />
            <Line
              type="monotone"
              dataKey="Receitas"
              stroke="hsl(var(--success))"
              strokeWidth={2}
              dot={{ r: 3 }}
              activeDot={{ r: 5 }}
            />
            <Line
              type="monotone"
              dataKey="Despesas"
              stroke="hsl(var(--destructive))"
              strokeWidth={2}
              dot={{ r: 3 }}
              activeDot={{ r: 5 }}
            />
            <Line
              type="monotone"
              dataKey="Saldo"
              stroke="hsl(var(--primary))"
              strokeWidth={2}
              strokeDasharray="5 5"
              dot={{ r: 3 }}
              activeDot={{ r: 5 }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
};
