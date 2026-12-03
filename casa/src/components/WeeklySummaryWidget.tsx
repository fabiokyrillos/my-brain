import { useMemo } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { CheckCircle2, ShoppingCart, MessageSquare, TrendingUp } from "lucide-react";
import { useOrganizationRecords } from "@/hooks/useOrganizationRecords";
import { useShoppingLists } from "@/hooks/useShoppingLists";
import { useSharedNotes } from "@/hooks/useSharedNotes";
import { startOfWeek, isAfter } from "date-fns";

const WeeklySummaryWidget = () => {
  const { data: allRecords = [] } = useOrganizationRecords();
  const { items } = useShoppingLists();
  const { data: notes = [] } = useSharedNotes();

  const weekStart = useMemo(() => startOfWeek(new Date(), { weekStartsOn: 1 }), []);

  const stats = useMemo(() => {
    const tasksCompleted = allRecords.filter(
      (r) => isAfter(new Date(r.completed_date), weekStart)
    ).length;

    const itemsBought = items.filter(
      (i) => i.is_checked && i.purchased_at && isAfter(new Date(i.purchased_at), weekStart)
    ).length;

    const notesThisWeek = (notes || []).filter(
      (n) => isAfter(new Date(n.created_at), weekStart)
    ).length;

    return { tasksCompleted, itemsBought, notesThisWeek };
  }, [allRecords, items, notes, weekStart]);

  const hasActivity = stats.tasksCompleted + stats.itemsBought + stats.notesThisWeek > 0;

  if (!hasActivity) return null;

  return (
    <Card className="border-border">
      <CardContent className="p-4">
        <div className="flex items-center gap-2 mb-3">
          <TrendingUp className="h-4 w-4 text-primary" />
          <h3 className="font-medium text-sm">Resumo da Semana</h3>
        </div>
        <div className="grid grid-cols-3 gap-3">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-income" />
            <div>
              <p className="text-lg font-bold">{stats.tasksCompleted}</p>
              <p className="text-xs text-muted-foreground">tarefas feitas</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <ShoppingCart className="h-4 w-4 text-primary" />
            <div>
              <p className="text-lg font-bold">{stats.itemsBought}</p>
              <p className="text-xs text-muted-foreground">itens comprados</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <MessageSquare className="h-4 w-4 text-accent-foreground" />
            <div>
              <p className="text-lg font-bold">{stats.notesThisWeek}</p>
              <p className="text-xs text-muted-foreground">notas no mural</p>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

export default WeeklySummaryWidget;
