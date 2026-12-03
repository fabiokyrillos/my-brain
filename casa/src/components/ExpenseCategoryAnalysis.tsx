import { useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip, Treemap, BarChart, Bar, XAxis, YAxis, CartesianGrid } from "recharts";

interface Expense {
  amount: number;
  category: string;
  description: string;
  date: string;
}

interface Props {
  expenses: Expense[];
}

const COLORS = [
  "hsl(217, 91%, 60%)",
  "hsl(142, 76%, 36%)",
  "hsl(0, 72%, 51%)",
  "hsl(43, 96%, 56%)",
  "hsl(280, 65%, 60%)",
  "hsl(24, 96%, 56%)",
  "hsl(180, 65%, 60%)",
  "hsl(330, 65%, 55%)",
  "hsl(60, 70%, 45%)",
  "hsl(200, 80%, 50%)",
];

const fmt = (v: number) => `R$ ${v.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`;

const CustomTreemapContent = (props: any) => {
  const { x, y, width, height, name, value, color } = props;
  if (width < 40 || height < 30) return null;
  return (
    <g>
      <rect x={x} y={y} width={width} height={height} fill={color} rx={4} stroke="hsl(var(--background))" strokeWidth={2} />
      {width > 60 && height > 40 && (
        <>
          <text x={x + 8} y={y + 18} fill="#fff" fontSize={12} fontWeight="bold">{name}</text>
          <text x={x + 8} y={y + 34} fill="rgba(255,255,255,0.8)" fontSize={10}>{fmt(value)}</text>
        </>
      )}
    </g>
  );
};

export function ExpenseCategoryAnalysis({ expenses }: Props) {
  const { pieData, treemapData, barData, total } = useMemo(() => {
    const catMap = new Map<string, number>();
    expenses.forEach(exp => {
      catMap.set(exp.category, (catMap.get(exp.category) || 0) + Number(exp.amount));
    });

    const total = expenses.reduce((s, e) => s + Number(e.amount), 0);

    const sorted = Array.from(catMap.entries())
      .map(([name, value], idx) => ({ name, value, color: COLORS[idx % COLORS.length] }))
      .sort((a, b) => b.value - a.value);

    // Pie: top 7 + "Outros"
    const top7 = sorted.slice(0, 7);
    const restValue = sorted.slice(7).reduce((s, d) => s + d.value, 0);
    const pieData = restValue > 0
      ? [...top7, { name: "Outros", value: restValue, color: "hsl(0, 0%, 55%)" }]
      : top7;

    const treemapData = sorted.map(d => ({ name: d.name, size: d.value, color: d.color }));
    const barData = sorted;

    return { pieData, treemapData, barData, total };
  }, [expenses]);

  if (expenses.length === 0) {
    return (
      <Card className="border-border">
        <CardContent className="p-8 text-center">
          <p className="text-muted-foreground">Nenhuma despesa encontrada no período selecionado</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Treemap */}
      <Card className="border-border">
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Mapa de Gastos por Categoria</CardTitle>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={350}>
            <Treemap
              data={treemapData}
              dataKey="size"
              aspectRatio={4 / 3}
              content={<CustomTreemapContent />}
            />
          </ResponsiveContainer>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Pie Chart - Top 7 + Others */}
        <Card className="border-border">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Distribuição Percentual</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-col lg:flex-row items-center gap-6">
              <div className="w-full lg:w-1/2 h-[250px]">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={pieData} cx="50%" cy="50%" innerRadius={50} outerRadius={90} paddingAngle={2} dataKey="value">
                      {pieData.map((entry, idx) => (
                        <Cell key={idx} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(value: number) => fmt(value)} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="flex-1 space-y-2 w-full">
                {pieData.map((cat) => (
                  <div key={cat.name} className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-3 h-3 rounded-full flex-shrink-0" style={{ backgroundColor: cat.color }} />
                      <span className="text-sm truncate">{cat.name}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold">{fmt(cat.value)}</span>
                      <span className="text-xs text-muted-foreground">({((cat.value / total) * 100).toFixed(1)}%)</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Bar Chart - ALL categories */}
        <Card className="border-border">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Todas as Categorias</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={Math.max(250, barData.length * 36)}>
              <BarChart data={barData} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis type="number" fontSize={11} tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`} stroke="hsl(var(--muted-foreground))" />
                <YAxis type="category" dataKey="name" fontSize={11} width={120} stroke="hsl(var(--muted-foreground))" />
                <Tooltip
                  contentStyle={{ backgroundColor: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: "8px" }}
                  formatter={(value: number) => fmt(value)}
                />
                <Bar dataKey="value" radius={[0, 8, 8, 0]}>
                  {barData.map((entry, idx) => (
                    <Cell key={idx} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
