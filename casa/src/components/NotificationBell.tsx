import { useState, useMemo } from "react";
import { Bell } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { useExpenses } from "@/hooks/useExpenses";
import { useBudgets } from "@/hooks/useBudgets";
import { useRecurringCosts } from "@/hooks/useRecurringCosts";
import { startOfMonth, endOfMonth, format, addDays, isAfter, isBefore } from "date-fns";
import { ptBR } from "date-fns/locale";
import { cn } from "@/lib/utils";

interface Notification {
  id: string;
  type: "warning" | "info" | "danger";
  title: string;
  message: string;
}

export function NotificationBell() {
  const [open, setOpen] = useState(false);
  const now = new Date();
  const startDate = format(startOfMonth(now), "yyyy-MM-dd");
  const endDate = format(endOfMonth(now), "yyyy-MM-dd");

  const { data: expensesData } = useExpenses(startDate, endDate);
  const { budgets } = useBudgets(now);
  const { recurringCosts } = useRecurringCosts();

  const expenses = expensesData?.data ?? [];

  const notifications = useMemo(() => {
    const notifs: Notification[] = [];

    // Budget alerts
    if (budgets && budgets.length > 0) {
      const categoryTotals = new Map<string, number>();
      expenses.forEach((e) => {
        categoryTotals.set(e.category, (categoryTotals.get(e.category) || 0) + Number(e.amount));
      });

      budgets.forEach((b: any) => {
        const spent = categoryTotals.get(b.category) || 0;
        const pct = (spent / b.amount) * 100;
        if (pct >= 100) {
          notifs.push({
            id: `budget-over-${b.category}`,
            type: "danger",
            title: `Orçamento estourado`,
            message: `${b.category}: R$ ${spent.toFixed(0)} de R$ ${b.amount.toFixed(0)} (${pct.toFixed(0)}%)`,
          });
        } else if (pct >= 80) {
          notifs.push({
            id: `budget-warn-${b.category}`,
            type: "warning",
            title: `Orçamento quase no limite`,
            message: `${b.category}: ${pct.toFixed(0)}% utilizado`,
          });
        }
      });
    }

    // Recurring costs due soon (non-credit-card)
    if (recurringCosts) {
      const today = now.getDate();
      const soon = addDays(now, 5).getDate();
      recurringCosts
        .filter((rc: any) => rc.is_active && !rc.is_credit_card)
        .forEach((rc: any) => {
          if (rc.due_day >= today && rc.due_day <= soon) {
            notifs.push({
              id: `recurring-${rc.id}`,
              type: "info",
              title: `Vencimento próximo`,
              message: `${rc.expense_name} vence dia ${rc.due_day}`,
            });
          }
        });
    }

    return notifs;
  }, [expenses, budgets, recurringCosts]);

  const count = notifications.length;

  const typeStyles = {
    danger: "bg-destructive/10 border-destructive/30 text-destructive",
    warning: "bg-yellow-500/10 border-yellow-500/30 text-yellow-600 dark:text-yellow-400",
    info: "bg-primary/10 border-primary/30 text-primary",
  };

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon" className="relative">
          <Bell className="h-5 w-5" />
          {count > 0 && (
            <Badge
              variant="destructive"
              className="absolute -top-1 -right-1 h-5 w-5 flex items-center justify-center p-0 text-xs"
            >
              {count}
            </Badge>
          )}
        </Button>
      </SheetTrigger>
      <SheetContent side="right" className="w-80">
        <SheetHeader>
          <SheetTitle className="flex items-center gap-2">
            <Bell className="h-4 w-4" />
            Notificações
          </SheetTitle>
        </SheetHeader>
        <div className="mt-4 space-y-3">
          {notifications.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-8">
              Nenhuma notificação no momento 🎉
            </p>
          ) : (
            notifications.map((n) => (
              <div
                key={n.id}
                className={cn(
                  "p-3 rounded-lg border text-sm space-y-1",
                  typeStyles[n.type]
                )}
              >
                <p className="font-medium text-xs">{n.title}</p>
                <p className="text-xs opacity-80">{n.message}</p>
              </div>
            ))
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
