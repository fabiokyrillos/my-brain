import { useState, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useIncomes } from "@/hooks/useIncomes";
import { useExpenses } from "@/hooks/useExpenses";
import { startOfMonth, endOfMonth, addMonths, format, subYears } from "date-fns";
import { ptBR } from "date-fns/locale";
import { MonthYearPicker } from "@/components/MonthYearPicker";
import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight, Minus, ArrowUpRight, ArrowDownRight, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { Bar, BarChart, ResponsiveContainer, XAxis, YAxis, Tooltip, Legend, CartesianGrid } from "recharts";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { parseDateToLocal } from "@/lib/utils";

const pctChange = (current: number, previous: number) => {
  if (previous === 0) return current > 0 ? 100 : 0;
  return ((current - previous) / previous) * 100;
};

const fmt = (v: number) => `R$ ${v.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`;

const PctBadge = ({ value, goodWhenUp = true }: { value: number; goodWhenUp?: boolean }) => {
  const isUp = value > 0;
  const isZero = Math.abs(value) < 0.5;
  const isGood = goodWhenUp ? isUp : !isUp;
  return (
    <Badge
      variant="outline"
      className={cn(
        "text-xs gap-0.5 font-semibold",
        isZero
          ? "border-muted-foreground/40 text-muted-foreground"
          : isGood
          ? "border-income/40 text-income bg-income/10"
          : "border-destructive/40 text-destructive bg-destructive/10"
      )}
    >
      {isZero ? <Minus className="h-3 w-3" /> : isUp ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
      {Math.abs(value).toFixed(1)}%
    </Badge>
  );
};

const Comparativo = () => {
  const [currentDate, setCurrentDate] = useState(addMonths(new Date(), -1));
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);

  const current = {
    start: format(startOfMonth(currentDate), "yyyy-MM-dd"),
    end: format(endOfMonth(currentDate), "yyyy-MM-dd"),
  };
  const prev = {
    start: format(startOfMonth(addMonths(currentDate, -1)), "yyyy-MM-dd"),
    end: format(endOfMonth(addMonths(currentDate, -1)), "yyyy-MM-dd"),
  };
  const yoy = {
    start: format(startOfMonth(subYears(currentDate, 1)), "yyyy-MM-dd"),
    end: format(endOfMonth(subYears(currentDate, 1)), "yyyy-MM-dd"),
  };

  const { data: curIncData } = useIncomes(current.start, current.end);
  const { data: curExpData } = useExpenses(current.start, current.end);
  const { data: prevIncData } = useIncomes(prev.start, prev.end);
  const { data: prevExpData } = useExpenses(prev.start, prev.end);
  const { data: yoyIncData } = useIncomes(yoy.start, yoy.end);
  const { data: yoyExpData } = useExpenses(yoy.start, yoy.end);

  const curInc = curIncData?.data ?? [];
  const curExp = curExpData?.data ?? [];
  const prevInc = prevIncData?.data ?? [];
  const prevExp = prevExpData?.data ?? [];
  const yoyInc = yoyIncData?.data ?? [];
  const yoyExp = yoyExpData?.data ?? [];

  const totals = useMemo(() => {
    const curIncome = curInc.reduce((s, i) => s + Number(i.amount), 0);
    const curExpense = curExp.reduce((s, e) => s + Number(e.amount), 0);
    const prevIncome = prevInc.reduce((s, i) => s + Number(i.amount), 0);
    const prevExpense = prevExp.reduce((s, e) => s + Number(e.amount), 0);
    const yoyIncome = yoyInc.reduce((s, i) => s + Number(i.amount), 0);
    const yoyExpense = yoyExp.reduce((s, e) => s + Number(e.amount), 0);
    return { curIncome, curExpense, prevIncome, prevExpense, yoyIncome, yoyExpense };
  }, [curInc, curExp, prevInc, prevExp, yoyInc, yoyExp]);

  const categoryComparison = useMemo(() => {
    const cats = new Set<string>();
    const curMap = new Map<string, number>();
    const prevMap = new Map<string, number>();
    const yoyMap = new Map<string, number>();

    curExp.forEach(e => { cats.add(e.category); curMap.set(e.category, (curMap.get(e.category) || 0) + Number(e.amount)); });
    prevExp.forEach(e => { cats.add(e.category); prevMap.set(e.category, (prevMap.get(e.category) || 0) + Number(e.amount)); });
    yoyExp.forEach(e => { cats.add(e.category); yoyMap.set(e.category, (yoyMap.get(e.category) || 0) + Number(e.amount)); });

    return Array.from(cats).map(cat => ({
      category: cat,
      current: curMap.get(cat) || 0,
      previous: prevMap.get(cat) || 0,
      yoy: yoyMap.get(cat) || 0,
      pctPrev: pctChange(curMap.get(cat) || 0, prevMap.get(cat) || 0),
      pctYoy: pctChange(curMap.get(cat) || 0, yoyMap.get(cat) || 0),
    })).sort((a, b) => b.current - a.current);
  }, [curExp, prevExp, yoyExp]);

  const chartData = useMemo(() => {
    const currentLabel = format(currentDate, "MMM/yy", { locale: ptBR });
    const prevLabel = format(addMonths(currentDate, -1), "MMM/yy", { locale: ptBR });
    const yoyLabel = format(subYears(currentDate, 1), "MMM/yy", { locale: ptBR });
    return [
      { name: yoyLabel, receita: totals.yoyIncome, despesa: totals.yoyExpense },
      { name: prevLabel, receita: totals.prevIncome, despesa: totals.prevExpense },
      { name: currentLabel, receita: totals.curIncome, despesa: totals.curExpense },
    ];
  }, [totals, currentDate]);

  const curBalance = totals.curIncome - totals.curExpense;

  // Category drill-down data
  const categoryDrilldown = useMemo(() => {
    if (!selectedCategory) return { current: [], previous: [], yoy: [] };

    const getCatExpenses = (exps: any[]) =>
      exps
        .filter(e => e.category === selectedCategory)
        .sort((a, b) => Number(b.amount) - Number(a.amount));

    return {
      current: getCatExpenses(curExp),
      previous: getCatExpenses(prevExp),
      yoy: getCatExpenses(yoyExp),
    };
  }, [selectedCategory, curExp, prevExp, yoyExp]);

  // Find recurring descriptions (appear in current AND at least one other period)
  const recurringDescriptions = useMemo(() => {
    if (!selectedCategory) return new Set<string>();
    const curDescs = new Set(categoryDrilldown.current.map(e => e.description));
    const prevDescs = new Set(categoryDrilldown.previous.map(e => e.description));
    const yoyDescs = new Set(categoryDrilldown.yoy.map(e => e.description));
    const recurring = new Set<string>();
    curDescs.forEach(d => {
      if (prevDescs.has(d) || yoyDescs.has(d)) recurring.add(d);
    });
    return recurring;
  }, [categoryDrilldown, selectedCategory]);

  const currentLabel = format(currentDate, "MMMM yyyy", { locale: ptBR });
  const prevLabel = format(addMonths(currentDate, -1), "MMMM yyyy", { locale: ptBR });
  const yoyLabel = format(subYears(currentDate, 1), "MMMM yyyy", { locale: ptBR });

  return (
    <div className="flex-1 p-4 md:p-6 pb-24 md:pb-6 overflow-x-hidden overflow-y-auto">
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-xl md:text-3xl font-bold">Comparativo</h1>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="icon" onClick={() => setCurrentDate(addMonths(currentDate, -1))}>
              <ChevronLeft className="h-5 w-5" />
            </Button>
            <MonthYearPicker currentDate={currentDate} onDateChange={setCurrentDate} />
            <Button variant="ghost" size="icon" onClick={() => setCurrentDate(addMonths(currentDate, 1))}>
              <ChevronRight className="h-5 w-5" />
            </Button>
          </div>
        </div>

        {/* Redesigned Summary - Single card with table layout */}
        <Card className="border-border">
          <CardContent className="p-4 md:p-6">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border">
                    <th className="text-left py-2 text-xs text-muted-foreground font-medium" />
                    <th className="text-right py-2 text-xs text-muted-foreground font-medium capitalize">{format(currentDate, "MMM/yy", { locale: ptBR })}</th>
                    <th className="text-right py-2 text-xs text-muted-foreground font-medium capitalize">{format(addMonths(currentDate, -1), "MMM/yy", { locale: ptBR })}</th>
                    <th className="text-right py-2 text-xs text-muted-foreground font-medium">vs Mês Ant.</th>
                    <th className="text-right py-2 text-xs text-muted-foreground font-medium capitalize">{format(subYears(currentDate, 1), "MMM/yy", { locale: ptBR })}</th>
                    <th className="text-right py-2 text-xs text-muted-foreground font-medium">vs Ano Ant.</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="border-b border-border/50">
                    <td className="py-3 font-medium">Receita</td>
                    <td className="py-3 text-right font-semibold text-income">{fmt(totals.curIncome)}</td>
                    <td className="py-3 text-right text-muted-foreground">{fmt(totals.prevIncome)}</td>
                    <td className="py-3 text-right"><PctBadge value={pctChange(totals.curIncome, totals.prevIncome)} goodWhenUp /></td>
                    <td className="py-3 text-right text-muted-foreground">{fmt(totals.yoyIncome)}</td>
                    <td className="py-3 text-right"><PctBadge value={pctChange(totals.curIncome, totals.yoyIncome)} goodWhenUp /></td>
                  </tr>
                  <tr className="border-b border-border/50">
                    <td className="py-3 font-medium">Despesa</td>
                    <td className="py-3 text-right font-semibold text-expense">{fmt(totals.curExpense)}</td>
                    <td className="py-3 text-right text-muted-foreground">{fmt(totals.prevExpense)}</td>
                    <td className="py-3 text-right"><PctBadge value={pctChange(totals.curExpense, totals.prevExpense)} goodWhenUp={false} /></td>
                    <td className="py-3 text-right text-muted-foreground">{fmt(totals.yoyExpense)}</td>
                    <td className="py-3 text-right"><PctBadge value={pctChange(totals.curExpense, totals.yoyExpense)} goodWhenUp={false} /></td>
                  </tr>
                  <tr>
                    <td className="py-3 font-bold">Saldo</td>
                    <td className={cn("py-3 text-right font-bold", curBalance >= 0 ? "text-income" : "text-expense")}>{fmt(curBalance)}</td>
                    <td className={cn("py-3 text-right text-muted-foreground")}>{fmt(totals.prevIncome - totals.prevExpense)}</td>
                    <td className="py-3 text-right"><PctBadge value={pctChange(curBalance, totals.prevIncome - totals.prevExpense)} goodWhenUp /></td>
                    <td className={cn("py-3 text-right text-muted-foreground")}>{fmt(totals.yoyIncome - totals.yoyExpense)}</td>
                    <td className="py-3 text-right"><PctBadge value={pctChange(curBalance, totals.yoyIncome - totals.yoyExpense)} goodWhenUp /></td>
                  </tr>
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>

        {/* Chart */}
        <Card className="border-border">
          <CardHeader>
            <CardTitle className="text-base">Comparativo Visual</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="name" stroke="hsl(var(--muted-foreground))" fontSize={12} />
                <YAxis stroke="hsl(var(--muted-foreground))" fontSize={12} tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`} />
                <Tooltip
                  contentStyle={{ backgroundColor: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: "8px" }}
                  formatter={(value: number) => fmt(value)}
                />
                <Legend />
                <Bar dataKey="receita" fill="hsl(var(--success))" name="Receita" radius={[8, 8, 0, 0]} />
                <Bar dataKey="despesa" fill="hsl(var(--destructive))" name="Despesa" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Category Breakdown - Clickable */}
        <Card className="border-border">
          <CardHeader>
            <CardTitle className="text-base">Despesas por Categoria</CardTitle>
            <p className="text-xs text-muted-foreground">Clique em uma categoria para ver as transações</p>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              <div className="grid grid-cols-6 gap-2 text-xs font-medium text-muted-foreground pb-2 border-b border-border">
                <span className="col-span-2">Categoria</span>
                <span className="text-right">Atual</span>
                <span className="text-right">Mês Ant.</span>
                <span className="text-right">vs Mês Ant.</span>
                <span className="text-right">vs Ano Ant.</span>
              </div>
              {categoryComparison.map((cat) => (
                <div
                  key={cat.category}
                  className="grid grid-cols-6 gap-2 items-center py-2 text-sm cursor-pointer rounded-md px-1 hover:bg-muted/50 transition-colors"
                  onClick={() => setSelectedCategory(cat.category)}
                >
                  <span className="col-span-2 truncate font-medium">{cat.category}</span>
                  <span className="text-right font-semibold">{fmt(cat.current)}</span>
                  <span className="text-right text-muted-foreground">{fmt(cat.previous)}</span>
                  <div className="flex justify-end"><PctBadge value={cat.pctPrev} /></div>
                  <div className="flex justify-end"><PctBadge value={cat.pctYoy} /></div>
                </div>
              ))}
              {categoryComparison.length === 0 && (
                <p className="text-sm text-muted-foreground text-center py-8">Sem dados para comparação</p>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Category Drill-down Dialog */}
        <Dialog open={!!selectedCategory} onOpenChange={(open) => !open && setSelectedCategory(null)}>
          <DialogContent className="max-w-2xl max-h-[85vh] flex flex-col">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                {selectedCategory}
                <Button variant="ghost" size="icon" className="h-6 w-6 ml-auto" onClick={() => setSelectedCategory(null)}>
                  <X className="h-4 w-4" />
                </Button>
              </DialogTitle>
            </DialogHeader>
            <ScrollArea className="flex-1 -mx-6 px-6">
              <div className="space-y-6 pb-4">
                {/* Recurring items at the top */}
                {recurringDescriptions.size > 0 && (
                  <div>
                    <h3 className="text-sm font-semibold mb-2 text-muted-foreground">🔁 Itens recorrentes</h3>
                    <div className="space-y-1 border border-border rounded-md p-3 bg-muted/20">
                      {Array.from(recurringDescriptions).map(desc => {
                        const curItem = categoryDrilldown.current.find(e => e.description === desc);
                        const prevItem = categoryDrilldown.previous.find(e => e.description === desc);
                        return (
                          <div key={desc} className="flex items-center justify-between text-sm py-1.5">
                            <span className="truncate flex-1 mr-4">{desc}</span>
                            <div className="flex items-center gap-4 shrink-0 text-xs">
                              <span className="font-semibold">{curItem ? fmt(Number(curItem.amount)) : "—"}</span>
                              <span className="text-muted-foreground">{prevItem ? fmt(Number(prevItem.amount)) : "—"}</span>
                              {curItem && prevItem && (
                                <PctBadge value={pctChange(Number(curItem.amount), Number(prevItem.amount))} />
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Current month */}
                <div>
                  <h3 className="text-sm font-semibold mb-2 capitalize">{currentLabel}</h3>
                  <div className="space-y-1">
                    {categoryDrilldown.current.length === 0 ? (
                      <p className="text-sm text-muted-foreground py-2">Sem transações</p>
                    ) : (
                      categoryDrilldown.current.map(exp => (
                        <div key={exp.id} className="flex items-center justify-between text-sm py-1.5 px-2 rounded hover:bg-muted/50">
                          <div className="flex items-center gap-2 min-w-0 flex-1">
                            <span className="text-xs text-muted-foreground shrink-0">{format(parseDateToLocal(exp.date), "dd/MM")}</span>
                            <span className="truncate">{exp.description}</span>
                          </div>
                          <span className="font-semibold text-expense shrink-0 ml-2">{fmt(Number(exp.amount))}</span>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {/* Previous month */}
                <div>
                  <h3 className="text-sm font-semibold mb-2 capitalize">{prevLabel}</h3>
                  <div className="space-y-1">
                    {categoryDrilldown.previous.length === 0 ? (
                      <p className="text-sm text-muted-foreground py-2">Sem transações</p>
                    ) : (
                      categoryDrilldown.previous.map(exp => (
                        <div key={exp.id} className="flex items-center justify-between text-sm py-1.5 px-2 rounded hover:bg-muted/50">
                          <div className="flex items-center gap-2 min-w-0 flex-1">
                            <span className="text-xs text-muted-foreground shrink-0">{format(parseDateToLocal(exp.date), "dd/MM")}</span>
                            <span className="truncate">{exp.description}</span>
                          </div>
                          <span className="font-semibold text-muted-foreground shrink-0 ml-2">{fmt(Number(exp.amount))}</span>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {/* YoY */}
                <div>
                  <h3 className="text-sm font-semibold mb-2 capitalize">{yoyLabel}</h3>
                  <div className="space-y-1">
                    {categoryDrilldown.yoy.length === 0 ? (
                      <p className="text-sm text-muted-foreground py-2">Sem transações</p>
                    ) : (
                      categoryDrilldown.yoy.map(exp => (
                        <div key={exp.id} className="flex items-center justify-between text-sm py-1.5 px-2 rounded hover:bg-muted/50">
                          <div className="flex items-center gap-2 min-w-0 flex-1">
                            <span className="text-xs text-muted-foreground shrink-0">{format(parseDateToLocal(exp.date), "dd/MM")}</span>
                            <span className="truncate">{exp.description}</span>
                          </div>
                          <span className="font-semibold text-muted-foreground shrink-0 ml-2">{fmt(Number(exp.amount))}</span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </ScrollArea>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
};

export default Comparativo;
