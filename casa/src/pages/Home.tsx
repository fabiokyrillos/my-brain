import { useState, useMemo } from "react";
import { Link } from "react-router-dom";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Home as HomeIcon,
  Wallet,
  Settings,
  ChevronRight,
  ShoppingCart,
  Calendar,
  TrendingUp,
  TrendingDown,
  Sparkles,
  Receipt,
  Repeat,
  BarChart3,
  Upload,
  Plus,
  X,
  ChevronLeft,
  Globe,
  Plane,
  User,
  UtensilsCrossed,
} from "lucide-react";
import { useIncomes } from "@/hooks/useIncomes";
import { useExpenses } from "@/hooks/useExpenses";
import { useShortcuts, type Shortcut } from "@/hooks/useShortcuts";
import { useShoppingLists } from "@/hooks/useShoppingLists";
import { useOrganization } from "@/hooks/useOrganization";
import { useVisitedCountries, useVisitedStates } from "@/hooks/useVisitedPlaces";
import { useProfile } from "@/hooks/useProfile";
import { startOfMonth, format, isAfter, isBefore, addDays } from "date-fns";
import { GlobalSearch } from "@/components/GlobalSearch";
import UserMenu from "@/components/UserMenu";
import BrainLink from "@/components/BrainLink";
import { NotificationBell } from "@/components/NotificationBell";
import NextTripWidget from "@/components/NextTripWidget";
import ExperienceWidget from "@/components/ExperienceWidget";
import SharedNotesWidget from "@/components/SharedNotesWidget";
import ImportantDatesWidget from "@/components/ImportantDatesWidget";
import { ptBR } from "date-fns/locale";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

const iconMap: Record<string, React.ElementType> = {
  ShoppingCart,
  Calendar,
  TrendingUp,
  TrendingDown,
  Sparkles,
  Receipt,
  Repeat,
  BarChart3,
  Upload,
  HomeIcon,
  Wallet,
};

const availableShortcuts = [
  { shortcut_key: "new-expense", label: "Despesas", icon: "TrendingDown", route: "/financeiro/despesas", section: "financeiro" },
  { shortcut_key: "new-income", label: "Recebimentos", icon: "TrendingUp", route: "/financeiro/recebimentos", section: "financeiro" },
  { shortcut_key: "transactions", label: "Transações", icon: "Receipt", route: "/financeiro/transacoes", section: "financeiro" },
  { shortcut_key: "recurring", label: "Recorrentes", icon: "Repeat", route: "/financeiro/custos-recorrentes", section: "financeiro" },
  { shortcut_key: "summary", label: "Resumo", icon: "BarChart3", route: "/financeiro/resumo", section: "financeiro" },
  { shortcut_key: "import", label: "Importar", icon: "Upload", route: "/financeiro/importar", section: "financeiro" },
  { shortcut_key: "shopping-list", label: "Compras", icon: "ShoppingCart", route: "/casa/lista-compras", section: "casa" },
  { shortcut_key: "organization", label: "Organização", icon: "Calendar", route: "/casa/organizacao", section: "casa" },
  { shortcut_key: "retrospective", label: "Retrospectiva", icon: "Sparkles", route: "/casa/retrospectiva", section: "casa" },
];

const Home = () => {
  const [dialogOpen, setDialogOpen] = useState(false);
  const now = new Date();
  const startDate = format(startOfMonth(now), "yyyy-MM-dd");
  // The month so far: an instalment or an income dated later this month has
  // not happened yet, so it is not in "Saldo do mês" or "Despesas do mês".
  // My Brain's household panel reads the same window.
  const endDate = format(now, "yyyy-MM-dd");

  const { data: incomesData } = useIncomes(startDate, endDate);
  const { data: expensesData } = useExpenses(startDate, endDate);
  const { shortcuts, addShortcut, removeShortcut } = useShortcuts();
  const { lists } = useShoppingLists();
  const { data: tasks } = useOrganization();
  const { data: visitedCountries = [] } = useVisitedCountries();
  const { data: visitedStates = [] } = useVisitedStates();
  const { data: profile } = useProfile();

  const greeting = useMemo(() => {
    const hour = now.getHours();
    if (hour < 12) return "Bom dia";
    if (hour < 18) return "Boa tarde";
    return "Boa noite";
  }, [now]);

  const firstName = profile?.display_name?.split(" ")[0];

  const incomes = incomesData?.data ?? [];
  const expenses = expensesData?.data ?? [];

  const totalIncome = useMemo(() => incomes.reduce((s, i) => s + Number(i.amount), 0), [incomes]);
  const totalExpense = useMemo(() => expenses.reduce((s, e) => s + Number(e.amount), 0), [expenses]);
  const balance = totalIncome - totalExpense;

  // Casa KPIs
  const activeList = lists?.find((l) => l.status === "active");
  const pendingItems = activeList ? 0 : 0; // Will be computed from items
  const overdueTasks = useMemo(() => {
    if (!tasks) return 0;
    const today = new Date();
    return tasks.filter((t) => {
      const due = new Date(t.next_due_date);
      return isBefore(due, today) && t.status !== "done";
    }).length;
  }, [tasks]);

  const upcomingTasks = useMemo(() => {
    if (!tasks) return 0;
    const today = new Date();
    const nextWeek = addDays(today, 7);
    return tasks.filter((t) => {
      const due = new Date(t.next_due_date);
      return isAfter(due, today) && isBefore(due, nextWeek);
    }).length;
  }, [tasks]);

  const existingKeys = new Set(shortcuts.map((s) => s.shortcut_key));
  const addableShortcuts = availableShortcuts.filter((s) => !existingKeys.has(s.shortcut_key));

  const handleAddShortcut = (s: (typeof availableShortcuts)[0]) => {
    addShortcut.mutate({
      shortcut_key: s.shortcut_key,
      label: s.label,
      icon: s.icon,
      route: s.route,
      section: s.section,
      sort_order: shortcuts.length + 1,
    });
  };

  const mainSections = [
    {
      title: "Casa",
      description: "Compras, organização e retrospectiva",
      route: "/casa/dashboard",
      icon: HomeIcon,
    },
    {
      title: "Financeiro",
      description: "Receitas, despesas e relatórios",
      route: "/financeiro/dashboard",
      icon: Wallet,
    },
    {
      title: "Viagens",
      description: `${visitedCountries.length} países • ${visitedStates.length} estados visitados`,
      route: "/viagens/dashboard",
      icon: Plane,
    },
    {
      title: "Experiências",
      description: "Restaurantes, cafés e passeios",
      route: "/experiencias/dashboard",
      icon: UtensilsCrossed,
    },
  ];

  return (
    <div className="flex-1 p-4 md:p-6 pb-28 md:pb-6 overflow-x-hidden overflow-y-auto">
      <div className="max-w-3xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">
              {greeting}{firstName ? `, ${firstName}` : ""}! 👋
            </h1>
            <p className="text-muted-foreground text-sm mt-1">
              {format(now, "EEEE, d 'de' MMMM", { locale: ptBR })}
            </p>
            {overdueTasks > 0 && (
              <p className="text-xs text-destructive mt-1">
                ⚠️ {overdueTasks} tarefa{overdueTasks > 1 ? "s" : ""} atrasada{overdueTasks > 1 ? "s" : ""}
              </p>
            )}
          </div>
          <div className="flex items-center gap-2">
            {/* Desktop section shortcuts */}
            <div className="hidden md:flex items-center gap-1">
              {mainSections.map((section) => {
                const Icon = section.icon;
                return (
                  <Link
                    key={section.title}
                    to={section.route}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium text-muted-foreground hover:text-primary hover:bg-accent/50 transition-colors"
                  >
                    <Icon className="h-4 w-4" />
                    <span>{section.title}</span>
                  </Link>
                );
              })}
            </div>
            <BrainLink />
            <NotificationBell />
            <UserMenu />
          </div>
        </div>

        {/* Global Search */}
        <GlobalSearch />

        {/* KPIs */}
        <div className="grid grid-cols-2 gap-3">
          <Card className="p-4 border-border space-y-1">
            <p className="text-xs text-muted-foreground">Saldo do mês</p>
            <p className={`text-lg font-bold ${balance < 0 ? "text-expense" : "text-income"}`}>
              R$ {Math.abs(balance).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
            </p>
          </Card>
          <Card className="p-4 border-border space-y-1">
            <p className="text-xs text-muted-foreground">Despesas do mês</p>
            <p className="text-lg font-bold text-expense">
              R$ {totalExpense.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
            </p>
          </Card>
          <Card className="p-4 border-border space-y-1">
            <p className="text-xs text-muted-foreground">Lista ativa</p>
            <p className="text-lg font-bold">
              {activeList ? activeList.name : "Nenhuma"}
            </p>
          </Card>
          <Card className="p-4 border-border space-y-1">
            <p className="text-xs text-muted-foreground">Tarefas da semana</p>
            <p className="text-lg font-bold">
              {upcomingTasks}
              {overdueTasks > 0 && (
                <span className="text-sm text-expense ml-1">({overdueTasks} atrasada{overdueTasks > 1 ? "s" : ""})</span>
              )}
            </p>
          </Card>
        </div>

        {/* Mural do Casal */}
        <SharedNotesWidget />

        {/* Datas Importantes */}
        <ImportantDatesWidget />

        {/* Next Trip */}
        <NextTripWidget />

        {/* Experiências Widget */}
        <ExperienceWidget />

        {/* Shortcuts */}
        {shortcuts.length > 0 && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">Atalhos</h2>
              <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
                <DialogTrigger asChild>
                  <Button variant="ghost" size="sm" className="h-7 px-2">
                    <Plus className="h-4 w-4" />
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Gerenciar Atalhos</DialogTitle>
                  </DialogHeader>
                  <div className="space-y-4">
                    {shortcuts.length > 0 && (
                      <div>
                        <p className="text-sm text-muted-foreground mb-2">Seus atalhos:</p>
                        <div className="space-y-2">
                          {shortcuts.map((s) => {
                            const Icon = iconMap[s.icon] || HomeIcon;
                            return (
                              <div key={s.id} className="flex items-center justify-between p-2 rounded-lg bg-secondary/50">
                                <div className="flex items-center gap-2">
                                  <Icon className="h-4 w-4" />
                                  <span className="text-sm">{s.label}</span>
                                </div>
                                <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => removeShortcut.mutate(s.id)}>
                                  <X className="h-3 w-3" />
                                </Button>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                    {addableShortcuts.length > 0 && (
                      <div>
                        <p className="text-sm text-muted-foreground mb-2">Adicionar:</p>
                        <div className="grid grid-cols-2 gap-2">
                          {addableShortcuts.map((s) => {
                            const Icon = iconMap[s.icon] || HomeIcon;
                            return (
                              <Button
                                key={s.shortcut_key}
                                variant="outline"
                                className="justify-start gap-2 h-auto py-2"
                                onClick={() => handleAddShortcut(s)}
                              >
                                <Icon className="h-4 w-4" />
                                <span className="text-sm">{s.label}</span>
                              </Button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                </DialogContent>
              </Dialog>
            </div>
            <div className="flex gap-2 overflow-x-auto scrollbar-hide pb-1">
              {shortcuts.map((s) => {
                const Icon = iconMap[s.icon] || HomeIcon;
                return (
                  <Link
                    key={s.id}
                    to={s.route}
                    className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-secondary/60 hover:bg-secondary transition-colors flex-shrink-0"
                  >
                    <Icon className="h-4 w-4 text-primary" />
                    <span className="text-sm font-medium whitespace-nowrap">{s.label}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        )}

        {/* No shortcuts state */}
        {shortcuts.length === 0 && (
          <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
            <DialogTrigger asChild>
              <Button variant="outline" className="w-full gap-2">
                <Plus className="h-4 w-4" />
                Adicionar atalhos favoritos
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Escolha seus atalhos</DialogTitle>
              </DialogHeader>
              <div className="grid grid-cols-2 gap-2">
                {availableShortcuts.map((s) => {
                  const Icon = iconMap[s.icon] || HomeIcon;
                  return (
                    <Button
                      key={s.shortcut_key}
                      variant="outline"
                      className="justify-start gap-2 h-auto py-3"
                      onClick={() => handleAddShortcut(s)}
                    >
                      <Icon className="h-4 w-4" />
                      <span className="text-sm">{s.label}</span>
                    </Button>
                  );
                })}
              </div>
            </DialogContent>
          </Dialog>
        )}


      </div>

      <footer className="fixed bottom-0 inset-x-0 z-30 border-t border-border/70 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/85 md:hidden">
        <nav className="mx-auto flex max-w-3xl items-center justify-around px-4 py-2 pb-[calc(env(safe-area-inset-bottom)+0.5rem)]">
          {mainSections.map((section) => {
            const Icon = section.icon;

            return (
              <Link
                key={section.title}
                to={section.route}
                className="flex min-w-[72px] flex-col items-center gap-1 rounded-lg px-3 py-2 text-xs font-medium text-muted-foreground transition-colors hover:text-primary"
              >
                <Icon className="h-5 w-5" />
                <span>{section.title}</span>
              </Link>
            );
          })}
        </nav>
      </footer>
    </div>
  );
};

export default Home;
