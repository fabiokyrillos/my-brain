import { useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { eachDayOfInterval, format, getDay } from "date-fns";
import { ptBR } from "date-fns/locale";
import { cn } from "@/lib/utils";

interface SpendingHeatmapProps {
  expenses: Array<{ date: string; amount: number }>;
  startDate: string;
  endDate: string;
}

const CELL_SIZE = 14;
const GAP = 3;

const SpendingHeatmap = ({ expenses, startDate, endDate }: SpendingHeatmapProps) => {
  const { dailySpending, maxSpending, days } = useMemo(() => {
    const map = new Map<string, number>();
    expenses.forEach((e) => {
      const key = e.date;
      map.set(key, (map.get(key) || 0) + Number(e.amount));
    });

    const start = new Date(startDate);
    const end = new Date(endDate);
    const allDays = eachDayOfInterval({ start, end });
    const max = Math.max(...Array.from(map.values()), 1);

    return { dailySpending: map, maxSpending: max, days: allDays };
  }, [expenses, startDate, endDate]);

  const weeks = useMemo(() => {
    const result: (Date | null)[][] = [];
    let currentWeek: (Date | null)[] = [];

    const firstDayOfWeek = getDay(days[0]);
    for (let i = 0; i < firstDayOfWeek; i++) {
      currentWeek.push(null);
    }

    days.forEach((day) => {
      if (currentWeek.length === 7) {
        result.push(currentWeek);
        currentWeek = [];
      }
      currentWeek.push(day);
    });

    while (currentWeek.length < 7) {
      currentWeek.push(null);
    }
    result.push(currentWeek);

    return result;
  }, [days]);

  const getIntensityClass = (amount: number): string => {
    if (amount === 0) return "bg-muted/50";
    const ratio = amount / maxSpending;
    if (ratio <= 0.2) return "bg-emerald-300/60 dark:bg-emerald-800/60";
    if (ratio <= 0.4) return "bg-yellow-300/70 dark:bg-yellow-700/60";
    if (ratio <= 0.6) return "bg-orange-400/70 dark:bg-orange-600/60";
    if (ratio <= 0.8) return "bg-red-400/80 dark:bg-red-500/70";
    return "bg-red-600 dark:bg-red-400";
  };

  const monthLabels = useMemo(() => {
    const labels: { label: string; colStart: number }[] = [];
    let lastMonth = "";
    weeks.forEach((week, idx) => {
      const validDay = week.find((d) => d !== null);
      if (validDay) {
        const monthKey = format(validDay, "MMM", { locale: ptBR });
        if (monthKey !== lastMonth) {
          labels.push({ label: monthKey, colStart: idx });
          lastMonth = monthKey;
        }
      }
    });
    return labels;
  }, [weeks]);

  const weekDayLabels = ["", "Seg", "", "Qua", "", "Sex", ""];

  return (
    <Card>
      <CardHeader className="p-4 md:p-6">
        <CardTitle className="text-base md:text-xl">Mapa de Gastos</CardTitle>
        <CardDescription className="text-xs md:text-sm">
          Intensidade de gastos diários — quanto mais forte, maior o gasto
        </CardDescription>
      </CardHeader>
      <CardContent className="p-4 md:p-6 pt-0">
        <div className="overflow-x-auto">
          {/* Month labels */}
          <div className="flex mb-2 ml-[32px]" style={{ gap: `${GAP}px` }}>
            {monthLabels.map((ml, i) => {
              const nextStart = monthLabels[i + 1]?.colStart ?? weeks.length;
              const span = nextStart - ml.colStart;
              const width = span * CELL_SIZE + (span - 1) * GAP;
              return (
                <div
                  key={ml.label + ml.colStart}
                  className="text-xs font-medium text-muted-foreground capitalize"
                  style={{ width: `${width}px`, minWidth: `${width}px` }}
                >
                  {ml.label}
                </div>
              );
            })}
          </div>

          <div className="flex" style={{ gap: `${GAP}px` }}>
            {/* Day labels */}
            <div className="flex flex-col mr-1" style={{ gap: `${GAP}px` }}>
              {weekDayLabels.map((label, i) => (
                <div
                  key={i}
                  className="text-xs text-muted-foreground flex items-center justify-end pr-1"
                  style={{ height: `${CELL_SIZE}px`, width: "28px" }}
                >
                  {label}
                </div>
              ))}
            </div>

            {/* Grid */}
            <TooltipProvider delayDuration={100}>
              <div className="flex" style={{ gap: `${GAP}px` }}>
                {weeks.map((week, wi) => (
                  <div key={wi} className="flex flex-col" style={{ gap: `${GAP}px` }}>
                    {week.map((day, di) => {
                      if (!day) {
                        return (
                          <div
                            key={`empty-${di}`}
                            style={{ width: `${CELL_SIZE}px`, height: `${CELL_SIZE}px` }}
                          />
                        );
                      }
                      const dateStr = format(day, "yyyy-MM-dd");
                      const amount = dailySpending.get(dateStr) || 0;
                      return (
                        <Tooltip key={dateStr}>
                          <TooltipTrigger asChild>
                            <div
                              className={cn(
                                "rounded-sm transition-colors cursor-pointer hover:ring-2 hover:ring-primary/40",
                                getIntensityClass(amount)
                              )}
                              style={{ width: `${CELL_SIZE}px`, height: `${CELL_SIZE}px` }}
                            />
                          </TooltipTrigger>
                          <TooltipContent side="top" className="text-xs">
                            <p className="font-medium">
                              {format(day, "dd/MM/yyyy (EEEE)", { locale: ptBR })}
                            </p>
                            {amount > 0 ? (
                              <p className="text-destructive font-semibold">
                                R$ {amount.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                              </p>
                            ) : (
                              <p className="text-muted-foreground">Sem gastos</p>
                            )}
                          </TooltipContent>
                        </Tooltip>
                      );
                    })}
                  </div>
                ))}
              </div>
            </TooltipProvider>
          </div>

          {/* Legend */}
          <div className="flex items-center gap-2 mt-4 text-xs text-muted-foreground">
            <span>Menos</span>
            <div className="flex gap-1">
              {["bg-muted/50", "bg-emerald-300/60 dark:bg-emerald-800/60", "bg-yellow-300/70 dark:bg-yellow-700/60", "bg-orange-400/70 dark:bg-orange-600/60", "bg-red-400/80 dark:bg-red-500/70", "bg-red-600 dark:bg-red-400"].map((cls, i) => (
                <div
                  key={i}
                  className={cn("rounded-sm", cls)}
                  style={{ width: `${CELL_SIZE}px`, height: `${CELL_SIZE}px` }}
                />
              ))}
            </div>
            <span>Mais</span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

export default SpendingHeatmap;