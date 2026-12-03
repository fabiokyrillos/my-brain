import { useMemo } from "react";
import { Link } from "react-router-dom";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  ShoppingCart,
  Calendar,
  Sparkles,
  ChevronRight,
  Home as HomeIcon,
  RefreshCw,
  CalendarHeart,
  UtensilsCrossed,
  StickyNote,
  DollarSign,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import { useOrganization } from "@/hooks/useOrganization";
import { useOrganizationRecords } from "@/hooks/useOrganizationRecords";
import { useShoppingLists } from "@/hooks/useShoppingLists";
import { useRetrospectiveEvents } from "@/hooks/useRetrospectiveEvents";
import { useExpenses } from "@/hooks/useExpenses";
import { differenceInDays, parseISO, format, addDays, isBefore, isAfter, startOfMonth, endOfMonth, subMonths } from "date-fns";
import { ptBR } from "date-fns/locale";
import { cn } from "@/lib/utils";
import NotificationSettings from "@/components/NotificationSettings";
import HomeCalendar from "@/components/HomeCalendar";
import TaskLeaderboard from "@/components/TaskLeaderboard";
import WeeklySummaryWidget from "@/components/WeeklySummaryWidget";

const HomeDashboard = () => {
  const { data: tasks = [] } = useOrganization();
  const { data: allRecords = [] } = useOrganizationRecords();
  const { activeList, items, suggestions } = useShoppingLists();
  const currentYear = new Date().getFullYear();
  const { events } = useRetrospectiveEvents(currentYear);

  // Fetch expenses for financial widget
  const today = new Date();
  const monthStartStr = format(startOfMonth(today), "yyyy-MM-dd");
  const monthEndStr = format(endOfMonth(today), "yyyy-MM-dd");
  const lastMonthStartStr = format(startOfMonth(subMonths(today, 1)), "yyyy-MM-dd");
  const lastMonthEndStr = format(endOfMonth(subMonths(today, 1)), "yyyy-MM-dd");

  const { data: currentExpensesRaw = [] } = useExpenses(monthStartStr, monthEndStr);
  const { data: lastMonthExpensesRaw = [] } = useExpenses(lastMonthStartStr, lastMonthEndStr);

  const currentExpenses = Array.isArray(currentExpensesRaw) ? currentExpensesRaw : [];
  const lastMonthExpenses = Array.isArray(lastMonthExpensesRaw) ? lastMonthExpensesRaw : [];

  // Financial stats for "Supermercado" and general
  const financeStats = useMemo(() => {
    const superCategories = ["Supermercado", "Mercado", "Alimentação"];

    const currentSuperTotal = currentExpenses
      .filter(e => superCategories.some(c => e.category?.toLowerCase().includes(c.toLowerCase())))
      .reduce((s, e) => s + Number(e.amount), 0);

    const lastSuperTotal = lastMonthExpenses
      .filter(e => superCategories.some(c => e.category?.toLowerCase().includes(c.toLowerCase())))
      .reduce((s, e) => s + Number(e.amount), 0);

    const currentTotal = currentExpenses.reduce((s, e) => s + Number(e.amount), 0);
    const lastTotal = lastMonthExpenses.reduce((s, e) => s + Number(e.amount), 0);

    const superDiff = lastSuperTotal > 0 ? ((currentSuperTotal - lastSuperTotal) / lastSuperTotal) * 100 : 0;
    const totalDiff = lastTotal > 0 ? ((currentTotal - lastTotal) / lastTotal) * 100 : 0;

    return { currentSuperTotal, lastSuperTotal, superDiff, currentTotal, lastTotal, totalDiff };
  }, [currentExpenses, lastMonthExpenses]);

  // Organization KPIs
  const taskStats = useMemo(() => {
    const overdue = tasks.filter(t => isBefore(parseISO(t.next_due_date), today));
    const upcoming = tasks.filter(t => {
      const due = parseISO(t.next_due_date);
      return isAfter(due, today) && isBefore(due, addDays(today, 7));
    });
    const onTrack = tasks.filter(t => isAfter(parseISO(t.next_due_date), addDays(today, 7)));
    return { overdue, upcoming, onTrack, total: tasks.length };
  }, [tasks]);

  // Shopping KPIs
  const shoppingStats = useMemo(() => {
    const checkedCount = items.filter(i => i.is_checked).length;
    const totalEstimated = items.reduce((s, i) => s + (i.estimated_price || 0), 0);
    const progress = items.length > 0 ? (checkedCount / items.length) * 100 : 0;
    return { checkedCount, total: items.length, totalEstimated, progress };
  }, [items]);

  // Retrospective KPIs
  const retroStats = useMemo(() => ({
    total: events.length,
    inPot: events.filter(e => e.is_in_pot).length,
    pending: events.filter(e => !e.is_in_pot).length,
  }), [events]);


  return (
    <div className="flex-1 p-4 md:p-6 pb-24 md:pb-6 overflow-x-hidden overflow-y-auto">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Header */}
        <div>
          <div className="flex items-center gap-2 mb-1">
            <HomeIcon className="h-6 w-6 text-primary" />
            <h1 className="text-2xl font-bold">Dashboard da Casa</h1>
          </div>
          <p className="text-sm text-muted-foreground">
            {format(today, "EEEE, d 'de' MMMM", { locale: ptBR })}
          </p>
        </div>

        {/* Alert: Overdue Tasks */}
        {taskStats.overdue.length > 0 && (
          <Card className="border-destructive/40 bg-destructive/5">
            <CardContent className="p-4">
              <div className="flex items-center gap-3 mb-3">
                <AlertTriangle className="h-5 w-5 text-destructive" />
                <h3 className="font-semibold text-destructive">
                  {taskStats.overdue.length} tarefa{taskStats.overdue.length > 1 ? "s" : ""} atrasada{taskStats.overdue.length > 1 ? "s" : ""}
                </h3>
              </div>
              <div className="space-y-2">
                {taskStats.overdue.map(task => {
                  const days = Math.abs(differenceInDays(parseISO(task.next_due_date), today));
                  return (
                    <Link
                      key={task.id}
                      to="/casa/organizacao"
                      className="flex items-center justify-between p-2.5 rounded-lg bg-background/60 hover:bg-background transition-colors group"
                    >
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium">{task.title}</span>
                        <Badge variant="destructive" className="text-xs px-1.5 py-0">
                          {days}d atrasada
                        </Badge>
                      </div>
                      <ChevronRight className="h-4 w-4 text-muted-foreground group-hover:text-foreground" />
                    </Link>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Alert: Restock Suggestions */}
        {suggestions.length > 0 && (
          <Link to="/casa/lista-compras">
            <Card className="border-amber-500/40 bg-amber-500/5 hover:bg-amber-500/10 transition-colors cursor-pointer group">
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <RefreshCw className="h-5 w-5 text-amber-500" />
                    <div>
                      <h3 className="font-semibold text-amber-500 text-sm">
                        {suggestions.length} item{suggestions.length > 1 ? "ns" : ""} precisa{suggestions.length > 1 ? "m" : ""} de reposição
                      </h3>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {suggestions.slice(0, 3).map(s => s.name).join(", ")}
                        {suggestions.length > 3 && ` +${suggestions.length - 3}`}
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="h-4 w-4 text-muted-foreground group-hover:text-foreground" />
                </div>
              </CardContent>
            </Card>
          </Link>
        )}

        {/* KPIs Grid */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">
          <Card className="border-border">
            <CardContent className="p-4 space-y-1">
              <div className="flex items-center gap-1.5 text-muted-foreground">
                <Calendar className="h-3.5 w-3.5" />
                <p className="text-xs">Tarefas</p>
              </div>
              <p className="text-xl md:text-2xl font-bold">{taskStats.total}</p>
              <div className="flex gap-2 text-xs">
                {taskStats.overdue.length > 0 && (
                  <span className="text-destructive font-medium">{taskStats.overdue.length} atrasada{taskStats.overdue.length > 1 ? "s" : ""}</span>
                )}
                {taskStats.upcoming.length > 0 && (
                  <span className="text-primary font-medium">{taskStats.upcoming.length} esta semana</span>
                )}
              </div>
            </CardContent>
          </Card>

          <Card className="border-border">
            <CardContent className="p-4 space-y-1">
              <div className="flex items-center gap-1.5 text-muted-foreground">
                <ShoppingCart className="h-3.5 w-3.5" />
                <p className="text-xs">Lista Ativa</p>
              </div>
              <p className="text-xl md:text-2xl font-bold">
                {activeList ? `${shoppingStats.checkedCount}/${shoppingStats.total}` : "—"}
              </p>
              {activeList && (
                <p className="text-xs text-muted-foreground truncate">{activeList.name}</p>
              )}
            </CardContent>
          </Card>

          <Card className="border-border">
            <CardContent className="p-4 space-y-1">
              <div className="flex items-center gap-1.5 text-muted-foreground">
                <Sparkles className="h-3.5 w-3.5" />
                <p className="text-xs">Retrospectiva {currentYear}</p>
              </div>
              <p className="text-xl md:text-2xl font-bold">{retroStats.total}</p>
              <p className="text-xs text-muted-foreground">{retroStats.inPot} no potinho</p>
            </CardContent>
          </Card>

          <Card className="border-border">
            <CardContent className="p-4 space-y-1">
              <div className="flex items-center gap-1.5 text-muted-foreground">
                <CheckCircle2 className="h-3.5 w-3.5" />
                <p className="text-xs">Em dia</p>
              </div>
              <p className="text-xl md:text-2xl font-bold text-income">{taskStats.onTrack.length}</p>
              <p className="text-xs text-muted-foreground">tarefas no prazo</p>
            </CardContent>
          </Card>
        </div>

        {/* Financial Widget */}
        <Card className="border-border">
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <DollarSign className="h-4 w-4 text-primary" />
                <h3 className="font-medium text-sm">Gastos do Mês</h3>
              </div>
              <Link to="/financeiro" className="text-xs text-primary hover:underline">
                Ver detalhes
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-xs text-muted-foreground mb-1">Alimentação / Mercado</p>
                <p className="text-lg font-bold">
                  R$ {financeStats.currentSuperTotal.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                </p>
                {financeStats.lastSuperTotal > 0 && (
                  <div className="flex items-center gap-1 mt-0.5">
                    {financeStats.superDiff > 0 ? (
                      <TrendingUp className="h-3 w-3 text-destructive" />
                    ) : (
                      <TrendingDown className="h-3 w-3 text-income" />
                    )}
                    <span className={cn("text-xs font-medium", financeStats.superDiff > 0 ? "text-destructive" : "text-income")}>
                      {Math.abs(financeStats.superDiff).toFixed(0)}% vs mês anterior
                    </span>
                  </div>
                )}
              </div>
              <div>
                <p className="text-xs text-muted-foreground mb-1">Total Despesas</p>
                <p className="text-lg font-bold">
                  R$ {financeStats.currentTotal.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                </p>
                {financeStats.lastTotal > 0 && (
                  <div className="flex items-center gap-1 mt-0.5">
                    {financeStats.totalDiff > 0 ? (
                      <TrendingUp className="h-3 w-3 text-destructive" />
                    ) : (
                      <TrendingDown className="h-3 w-3 text-income" />
                    )}
                    <span className={cn("text-xs font-medium", financeStats.totalDiff > 0 ? "text-destructive" : "text-income")}>
                      {Math.abs(financeStats.totalDiff).toFixed(0)}% vs mês anterior
                    </span>
                  </div>
                )}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Weekly Summary */}
        <WeeklySummaryWidget />

        {/* Calendar */}
        <HomeCalendar />

        {/* Shopping list progress */}
        {activeList && (
          <Link to="/casa/lista-compras">
            <Card className="border-border hover:border-primary/40 transition-colors group cursor-pointer">
              <CardContent className="p-4">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <ShoppingCart className="h-4 w-4 text-primary" />
                    <h3 className="font-medium text-sm">{activeList.name}</h3>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground">
                      R$ {shoppingStats.totalEstimated.toFixed(2)}
                    </span>
                    <ChevronRight className="h-4 w-4 text-muted-foreground group-hover:text-primary" />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Progress value={shoppingStats.progress} className="h-2" />
                  <div className="flex justify-between text-xs text-muted-foreground">
                    <span>{shoppingStats.checkedCount} de {shoppingStats.total} itens</span>
                    <span>{Math.round(shoppingStats.progress)}%</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </Link>
        )}

        {/* Gamified Leaderboard + Monthly Evolution + Alerts */}
        <TaskLeaderboard records={allRecords} tasks={tasks} />

        {/* Upcoming tasks */}
        <Card className="border-border">
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-primary" />
                <h3 className="font-medium text-sm">Próximas Tarefas</h3>
              </div>
              <Link to="/casa/organizacao" className="text-xs text-primary hover:underline">
                Ver todas
              </Link>
            </div>
            <div className="space-y-2">
              {taskStats.upcoming.length === 0 && taskStats.overdue.length === 0 ? (
                <p className="text-sm text-muted-foreground py-4 text-center">Tudo em dia! 🎉</p>
              ) : (
                [...taskStats.overdue, ...taskStats.upcoming].slice(0, 5).map(task => {
                  const days = differenceInDays(parseISO(task.next_due_date), today);
                  const isOverdue = days < 0;
                  return (
                    <div key={task.id} className="flex items-center justify-between py-1.5">
                      <span className="text-sm truncate flex-1">{task.title}</span>
                      <Badge
                        variant="outline"
                        className={cn(
                          "text-xs ml-2 flex-shrink-0",
                          isOverdue
                            ? "border-destructive/40 text-destructive bg-destructive/10"
                            : "border-primary/40 text-primary bg-primary/10"
                        )}
                      >
                        {isOverdue ? `${Math.abs(days)}d atrasada` : days === 0 ? "Hoje" : `Em ${days}d`}
                      </Badge>
                    </div>
                  );
                })
              )}
            </div>
          </CardContent>
        </Card>

        {/* Notification Settings */}
        <NotificationSettings />

        {/* Quick Access */}
        <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-3">
          <Link to="/casa/lista-compras">
            <Card className="border-border hover:border-primary/40 transition-colors cursor-pointer h-full">
              <CardContent className="p-4 flex flex-col items-center gap-2 text-center">
                <ShoppingCart className="h-6 w-6 text-primary" />
                <span className="text-xs font-medium">Compras</span>
              </CardContent>
            </Card>
          </Link>
          <Link to="/casa/organizacao">
            <Card className="border-border hover:border-primary/40 transition-colors cursor-pointer h-full">
              <CardContent className="p-4 flex flex-col items-center gap-2 text-center">
                <Calendar className="h-6 w-6 text-primary" />
                <span className="text-xs font-medium">Organização</span>
              </CardContent>
            </Card>
          </Link>
          <Link to="/casa/retrospectiva">
            <Card className="border-border hover:border-primary/40 transition-colors cursor-pointer h-full">
              <CardContent className="p-4 flex flex-col items-center gap-2 text-center">
                <Sparkles className="h-6 w-6 text-primary" />
                <span className="text-xs font-medium">Retrospectiva</span>
              </CardContent>
            </Card>
          </Link>
          <Link to="/casa/datas-importantes">
            <Card className="border-border hover:border-primary/40 transition-colors cursor-pointer h-full">
              <CardContent className="p-4 flex flex-col items-center gap-2 text-center">
                <CalendarHeart className="h-6 w-6 text-primary" />
                <span className="text-xs font-medium">Datas</span>
              </CardContent>
            </Card>
          </Link>
          <Link to="/casa/cardapio">
            <Card className="border-border hover:border-primary/40 transition-colors cursor-pointer h-full">
              <CardContent className="p-4 flex flex-col items-center gap-2 text-center">
                <UtensilsCrossed className="h-6 w-6 text-primary" />
                <span className="text-xs font-medium">Cardápio</span>
              </CardContent>
            </Card>
          </Link>
          <Link to="/casa/mural">
            <Card className="border-border hover:border-primary/40 transition-colors cursor-pointer h-full">
              <CardContent className="p-4 flex flex-col items-center gap-2 text-center">
                <StickyNote className="h-6 w-6 text-primary" />
                <span className="text-xs font-medium">Mural</span>
              </CardContent>
            </Card>
          </Link>
        </div>
      </div>
    </div>
  );
};

export default HomeDashboard;
