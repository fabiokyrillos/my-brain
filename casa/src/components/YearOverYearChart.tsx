import { useMemo } from "react";
import { Card } from "@/components/ui/card";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import { format, subYears, startOfMonth, endOfMonth } from "date-fns";
import { ptBR } from "date-fns/locale";
import { useIncomes } from "@/hooks/useIncomes";
import { useExpenses } from "@/hooks/useExpenses";

interface YearOverYearChartProps {
  currentDate: Date;
}

export const YearOverYearChart = ({ currentDate }: YearOverYearChartProps) => {
  const currentMonthStart = format(startOfMonth(currentDate), "yyyy-MM-dd");
  const currentMonthEnd = format(endOfMonth(currentDate), "yyyy-MM-dd");

  const lastYearDate = subYears(currentDate, 1);
  const lastYearStart = format(startOfMonth(lastYearDate), "yyyy-MM-dd");
  const lastYearEnd = format(endOfMonth(lastYearDate), "yyyy-MM-dd");

  const { data: curIncData } = useIncomes(currentMonthStart, currentMonthEnd);
  const { data: curExpData } = useExpenses(currentMonthStart, currentMonthEnd);
  const { data: prevIncData } = useIncomes(lastYearStart, lastYearEnd);
  const { data: prevExpData } = useExpenses(lastYearStart, lastYearEnd);

  const chartData = useMemo(() => {
    const curInc = (curIncData?.data ?? []).reduce((s, i) => s + Number(i.amount), 0);
    const curExp = (curExpData?.data ?? []).reduce((s, e) => s + Number(e.amount), 0);
    const prevInc = (prevIncData?.data ?? []).reduce((s, i) => s + Number(i.amount), 0);
    const prevExp = (prevExpData?.data ?? []).reduce((s, e) => s + Number(e.amount), 0);

    const curLabel = format(currentDate, "MMM/yyyy", { locale: ptBR });
    const prevLabel = format(lastYearDate, "MMM/yyyy", { locale: ptBR });

    return [
      { name: "Receita", [prevLabel]: prevInc, [curLabel]: curInc },
      { name: "Despesa", [prevLabel]: prevExp, [curLabel]: curExp },
      { name: "Saldo", [prevLabel]: prevInc - prevExp, [curLabel]: curInc - curExp },
    ];
  }, [curIncData, curExpData, prevIncData, prevExpData, currentDate, lastYearDate]);

  const curLabel = format(currentDate, "MMM/yyyy", { locale: ptBR });
  const prevLabel = format(lastYearDate, "MMM/yyyy", { locale: ptBR });

  const hasLastYearData = (prevIncData?.data?.length ?? 0) + (prevExpData?.data?.length ?? 0) > 0;

  if (!hasLastYearData) return null;

  const formatValue = (value: number) =>
    `R$ ${Math.abs(value).toLocaleString("pt-BR", { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;

  return (
    <Card className="p-6 border-border">
      <h2 className="text-xl font-semibold mb-4">Comparativo Ano a Ano</h2>
      <p className="text-sm text-muted-foreground mb-4">
        {curLabel} vs {prevLabel}
      </p>
      <div className="h-[280px]">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartData} barGap={8}>
            <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
            <XAxis
              dataKey="name"
              tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }}
            />
            <YAxis
              tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`}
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
            <Bar dataKey={prevLabel} fill="hsl(var(--muted-foreground))" radius={[4, 4, 0, 0]} />
            <Bar dataKey={curLabel} fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
};
