import { useMemo, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ChevronLeft, ChevronRight, CalendarDays } from "lucide-react";
import { useOrganization } from "@/hooks/useOrganization";
import { useRecurringCosts } from "@/hooks/useRecurringCosts";
import {
  format,
  startOfMonth,
  endOfMonth,
  eachDayOfInterval,
  isSameMonth,
  isSameDay,
  addMonths,
  getDay,
  parseISO,
  isBefore,
  differenceInDays,
} from "date-fns";
import { ptBR } from "date-fns/locale";
import { cn } from "@/lib/utils";

interface CalendarEvent {
  id: string;
  title: string;
  date: Date;
  type: "task" | "payment";
  status: "overdue" | "today" | "upcoming" | "normal";
}

const HomeCalendar = () => {
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [selectedDay, setSelectedDay] = useState<Date | null>(null);

  const { data: tasks = [] } = useOrganization();
  const { recurringCosts } = useRecurringCosts();

  const today = new Date();
  const monthStart = startOfMonth(currentMonth);
  const monthEnd = endOfMonth(currentMonth);
  const days = eachDayOfInterval({ start: monthStart, end: monthEnd });

  // Pad start with empty cells for alignment
  const startDayOfWeek = getDay(monthStart); // 0=Sun
  const paddingDays = startDayOfWeek;

  const events = useMemo(() => {
    const result: CalendarEvent[] = [];

    // Tasks from organization
    tasks.forEach((task) => {
      const dueDate = parseISO(task.next_due_date);
      if (!isSameMonth(dueDate, currentMonth)) return;

      const diff = differenceInDays(dueDate, today);
      let status: CalendarEvent["status"] = "normal";
      if (isBefore(dueDate, today) && !isSameDay(dueDate, today)) status = "overdue";
      else if (isSameDay(dueDate, today)) status = "today";
      else if (diff <= 7) status = "upcoming";

      result.push({
        id: task.id,
        title: task.title,
        date: dueDate,
        type: "task",
        status,
      });
    });

    // Recurring costs mapped to due_day in current month
    recurringCosts.forEach((cost) => {
      const year = currentMonth.getFullYear();
      const month = currentMonth.getMonth();
      const lastDay = endOfMonth(currentMonth).getDate();
      const dueDay = Math.min(cost.due_day, lastDay);
      const dueDate = new Date(year, month, dueDay);

      const diff = differenceInDays(dueDate, today);
      let status: CalendarEvent["status"] = "normal";
      if (isBefore(dueDate, today) && !isSameDay(dueDate, today)) status = "overdue";
      else if (isSameDay(dueDate, today)) status = "today";
      else if (diff <= 3) status = "upcoming";

      result.push({
        id: cost.id,
        title: cost.expense_name,
        date: dueDate,
        type: "payment",
        status,
      });
    });

    return result;
  }, [tasks, recurringCosts, currentMonth]);

  const getEventsForDay = (day: Date) => events.filter((e) => isSameDay(e.date, day));

  const selectedEvents = selectedDay ? getEventsForDay(selectedDay) : [];

  const weekDays = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

  return (
    <Card className="border-border">
      <CardContent className="p-4">
        {/* Header */}
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <CalendarDays className="h-4 w-4 text-primary" />
            <h3 className="font-medium text-sm">Calendário</h3>
          </div>
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7"
              onClick={() => setCurrentMonth(addMonths(currentMonth, -1))}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span className="text-sm font-medium min-w-[120px] text-center capitalize">
              {format(currentMonth, "MMMM yyyy", { locale: ptBR })}
            </span>
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7"
              onClick={() => setCurrentMonth(addMonths(currentMonth, 1))}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* Legend */}
        <div className="flex gap-3 mb-3 text-xs">
          <div className="flex items-center gap-1">
            <div className="w-2 h-2 rounded-full bg-primary" />
            <span className="text-muted-foreground">Tarefa</span>
          </div>
          <div className="flex items-center gap-1">
            <div className="w-2 h-2 rounded-full bg-amber-500" />
            <span className="text-muted-foreground">Pagamento</span>
          </div>
          <div className="flex items-center gap-1">
            <div className="w-2 h-2 rounded-full bg-destructive" />
            <span className="text-muted-foreground">Atrasado</span>
          </div>
        </div>

        {/* Weekday headers */}
        <div className="grid grid-cols-7 gap-0.5 mb-1">
          {weekDays.map((d) => (
            <div key={d} className="text-center text-xs text-muted-foreground font-medium py-1">
              {d}
            </div>
          ))}
        </div>

        {/* Calendar grid */}
        <div className="grid grid-cols-7 gap-0.5">
          {/* Padding */}
          {Array.from({ length: paddingDays }).map((_, i) => (
            <div key={`pad-${i}`} className="h-10" />
          ))}

          {days.map((day) => {
            const dayEvents = getEventsForDay(day);
            const isToday = isSameDay(day, today);
            const isSelected = selectedDay && isSameDay(day, selectedDay);
            const hasOverdue = dayEvents.some((e) => e.status === "overdue");
            const hasTask = dayEvents.some((e) => e.type === "task");
            const hasPayment = dayEvents.some((e) => e.type === "payment");

            return (
              <button
                key={day.toISOString()}
                onClick={() => setSelectedDay(isSelected ? null : day)}
                className={cn(
                  "h-10 rounded-md flex flex-col items-center justify-center gap-0.5 transition-colors relative",
                  isToday && "bg-accent font-bold",
                  isSelected && "ring-2 ring-primary bg-primary/10",
                  !isToday && !isSelected && "hover:bg-muted/50"
                )}
              >
                <span className={cn("text-xs", !isSameMonth(day, currentMonth) && "text-muted-foreground/50")}>
                  {format(day, "d")}
                </span>
                {dayEvents.length > 0 && (
                  <div className="flex gap-0.5">
                    {hasOverdue && <div className="w-1.5 h-1.5 rounded-full bg-destructive" />}
                    {hasTask && !hasOverdue && <div className="w-1.5 h-1.5 rounded-full bg-primary" />}
                    {hasPayment && <div className="w-1.5 h-1.5 rounded-full bg-amber-500" />}
                  </div>
                )}
              </button>
            );
          })}
        </div>

        {/* Selected day details */}
        {selectedDay && (
          <div className="mt-4 pt-3 border-t border-border space-y-2">
            <p className="text-xs font-medium text-muted-foreground">
              {format(selectedDay, "d 'de' MMMM", { locale: ptBR })}
            </p>
            {selectedEvents.length === 0 ? (
              <p className="text-xs text-muted-foreground">Nenhum evento neste dia</p>
            ) : (
              selectedEvents.map((event) => (
                <div
                  key={event.id}
                  className="flex items-center justify-between py-1.5"
                >
                  <div className="flex items-center gap-2">
                    <div
                      className={cn(
                        "w-2 h-2 rounded-full",
                        event.status === "overdue"
                          ? "bg-destructive"
                          : event.type === "task"
                          ? "bg-primary"
                          : "bg-amber-500"
                      )}
                    />
                    <span className="text-sm">{event.title}</span>
                  </div>
                  <Badge
                    variant="outline"
                    className={cn(
                      "text-xs",
                      event.type === "task"
                        ? "border-primary/40 text-primary"
                        : "border-amber-500/40 text-amber-500",
                      event.status === "overdue" && "border-destructive/40 text-destructive"
                    )}
                  >
                    {event.type === "task" ? "Tarefa" : "Pagamento"}
                  </Badge>
                </div>
              ))
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default HomeCalendar;
