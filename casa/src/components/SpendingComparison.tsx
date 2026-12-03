import { useMemo } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { TrendingUp, TrendingDown, Minus, ArrowUpRight, ArrowDownRight } from "lucide-react";
import { cn } from "@/lib/utils";

interface Expense {
  amount: number;
  category: string;
}

interface Props {
  currentExpenses: Expense[];
  lastMonthExpenses: Expense[];
  currentIncome: number;
  lastMonthIncome: number;
  currentLabel: string;
  lastMonthLabel: string;
}

const pctChange = (current: number, previous: number) => {
  if (previous === 0) return current > 0 ? 100 : 0;
  return ((current - previous) / previous) * 100;
};

const fmt = (v: number) =>
  `R$ ${v.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`;

const PctBadge = ({ value }: { value: number }) => {
  const isUp = value > 0;
  const isZero = Math.abs(value) < 0.5;
  return (
    <Badge
      variant="outline"
      className={cn(
        "text-xs gap-0.5 font-semibold",
        isZero
          ? "border-muted-foreground/40 text-muted-foreground"
          : isUp
          ? "border-destructive/40 text-destructive bg-destructive/10"
          : "border-income/40 text-income bg-income/10"
      )}
    >
      {isZero ? (
        <Minus className="h-3 w-3" />
      ) : isUp ? (
        <ArrowUpRight className="h-3 w-3" />
      ) : (
        <ArrowDownRight className="h-3 w-3" />
      )}
      {Math.abs(value).toFixed(1)}%
    </Badge>
  );
};

const SpendingComparison = ({
  currentExpenses,
  lastMonthExpenses,
  currentIncome,
  lastMonthIncome,
  currentLabel,
  lastMonthLabel,
}: Props) => {
  const currentTotal = currentExpenses.reduce((s, e) => s + Number(e.amount), 0);
  const lastTotal = lastMonthExpenses.reduce((s, e) => s + Number(e.amount), 0);

  const categoryComparison = useMemo(() => {
    const categories = new Set<string>();
    const currentMap = new Map<string, number>();
    const lastMap = new Map<string, number>();

    currentExpenses.forEach((e) => {
      categories.add(e.category);
      currentMap.set(e.category, (currentMap.get(e.category) || 0) + Number(e.amount));
    });
    lastMonthExpenses.forEach((e) => {
      categories.add(e.category);
      lastMap.set(e.category, (lastMap.get(e.category) || 0) + Number(e.amount));
    });

    return Array.from(categories)
      .map((cat) => {
        const curr = currentMap.get(cat) || 0;
        const prev = lastMap.get(cat) || 0;
        return { category: cat, current: curr, previous: prev, pct: pctChange(curr, prev) };
      })
      .sort((a, b) => b.current - a.current);
  }, [currentExpenses, lastMonthExpenses]);

  const expensePct = pctChange(currentTotal, lastTotal);
  const incomePct = pctChange(currentIncome, lastMonthIncome);
  const currentBalance = currentIncome - currentTotal;
  const lastBalance = lastMonthIncome - lastTotal;
  const balancePct = pctChange(currentBalance, lastBalance);

  return (
    <Card className="border-border">
      <CardContent className="p-6">
        <div className="flex items-center gap-2 mb-5">
          {expensePct > 0 ? (
            <TrendingUp className="h-4 w-4 text-destructive" />
          ) : (
            <TrendingDown className="h-4 w-4 text-income" />
          )}
          <h2 className="text-lg font-semibold">Comparativo Mensal</h2>
        </div>

        {/* Summary row */}
        <div className="grid grid-cols-3 gap-3 mb-5">
          {/* Income */}
          <div className="space-y-1 p-3 rounded-lg bg-muted/30">
            <p className="text-xs text-muted-foreground uppercase tracking-wide">Receitas</p>
            <div className="flex items-baseline gap-2">
              <span className="text-sm font-bold text-income">{fmt(currentIncome)}</span>
              <PctBadge value={incomePct} />
            </div>
            <p className="text-xs text-muted-foreground">
              {lastMonthLabel}: {fmt(lastMonthIncome)}
            </p>
          </div>

          {/* Expenses */}
          <div className="space-y-1 p-3 rounded-lg bg-muted/30">
            <p className="text-xs text-muted-foreground uppercase tracking-wide">Despesas</p>
            <div className="flex items-baseline gap-2">
              <span className="text-sm font-bold text-expense">{fmt(currentTotal)}</span>
              <PctBadge value={expensePct} />
            </div>
            <p className="text-xs text-muted-foreground">
              {lastMonthLabel}: {fmt(lastTotal)}
            </p>
          </div>

          {/* Balance */}
          <div className="space-y-1 p-3 rounded-lg bg-muted/30">
            <p className="text-xs text-muted-foreground uppercase tracking-wide">Saldo</p>
            <div className="flex items-baseline gap-2">
              <span className={cn("text-sm font-bold", currentBalance >= 0 ? "text-income" : "text-expense")}>
                {fmt(Math.abs(currentBalance))}
              </span>
              <PctBadge value={-balancePct} />
            </div>
            <p className="text-xs text-muted-foreground">
              {lastMonthLabel}: {fmt(Math.abs(lastBalance))}
            </p>
          </div>
        </div>

        {/* Category breakdown */}
        <div>
          <p className="text-xs font-medium text-muted-foreground mb-3 uppercase tracking-wide">
            Por Categoria
          </p>
          <div className="space-y-2">
            {categoryComparison.slice(0, 8).map((cat) => (
              <div key={cat.category} className="flex items-center justify-between py-1.5">
                <span className="text-sm truncate flex-1">{cat.category}</span>
                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <span className="text-sm font-medium">{fmt(cat.current)}</span>
                    <span className="text-xs text-muted-foreground ml-1.5">
                      ({fmt(cat.previous)})
                    </span>
                  </div>
                  <PctBadge value={cat.pct} />
                </div>
              </div>
            ))}
            {categoryComparison.length === 0 && (
              <p className="text-sm text-muted-foreground text-center py-4">
                Sem dados para comparação
              </p>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

export default SpendingComparison;
