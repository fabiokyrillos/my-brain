import { useState, useMemo, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { Search, TrendingUp, TrendingDown, ShoppingCart, Calendar, Sparkles } from "lucide-react";
import {
  CommandDialog,
  CommandInput,
  CommandList,
  CommandEmpty,
  CommandGroup,
  CommandItem,
} from "@/components/ui/command";
import { Button } from "@/components/ui/button";
import { useIncomes } from "@/hooks/useIncomes";
import { useExpenses } from "@/hooks/useExpenses";
import { useOrganization } from "@/hooks/useOrganization";
import { useShoppingLists } from "@/hooks/useShoppingLists";
import { useRetrospectiveEvents } from "@/hooks/useRetrospectiveEvents";
import { format, startOfYear, endOfYear } from "date-fns";

export const GlobalSearch = () => {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();

  const now = new Date();
  const yearStart = format(startOfYear(now), "yyyy-MM-dd");
  const yearEnd = format(endOfYear(now), "yyyy-MM-dd");

  const { data: incomesData } = useIncomes(yearStart, yearEnd);
  const { data: expensesData } = useExpenses(yearStart, yearEnd);
  const { data: tasks } = useOrganization();
  const { items: shoppingItems } = useShoppingLists();
  const { events } = useRetrospectiveEvents();

  const incomes = incomesData?.data ?? [];
  const expenses = expensesData?.data ?? [];

  const handleSelect = useCallback(
    (route: string) => {
      setOpen(false);
      navigate(route);
    },
    [navigate]
  );

  return (
    <>
      <Button
        variant="outline"
        className="w-full justify-start gap-2 text-muted-foreground h-10"
        onClick={() => setOpen(true)}
      >
        <Search className="h-4 w-4" />
        <span className="text-sm">Buscar transações, tarefas, compras...</span>
      </Button>

      <CommandDialog open={open} onOpenChange={setOpen}>
        <CommandInput placeholder="Buscar em tudo..." />
        <CommandList>
          <CommandEmpty>Nenhum resultado encontrado.</CommandEmpty>

          {incomes.length > 0 && (
            <CommandGroup heading="Receitas">
              {incomes.slice(0, 5).map((inc) => (
                <CommandItem
                  key={`inc-${inc.id}`}
                  value={`receita ${inc.description} ${inc.category}`}
                  onSelect={() => handleSelect("/financeiro/recebimentos")}
                >
                  <TrendingUp className="mr-2 h-4 w-4 text-success" />
                  <div className="flex-1 flex items-center justify-between">
                    <span className="truncate">{inc.description}</span>
                    <span className="text-xs text-muted-foreground ml-2 flex-shrink-0">
                      R$ {Number(inc.amount).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                    </span>
                  </div>
                </CommandItem>
              ))}
            </CommandGroup>
          )}

          {expenses.length > 0 && (
            <CommandGroup heading="Despesas">
              {expenses.slice(0, 5).map((exp) => (
                <CommandItem
                  key={`exp-${exp.id}`}
                  value={`despesa ${exp.description} ${exp.category}`}
                  onSelect={() => handleSelect("/financeiro/despesas")}
                >
                  <TrendingDown className="mr-2 h-4 w-4 text-destructive" />
                  <div className="flex-1 flex items-center justify-between">
                    <span className="truncate">{exp.description}</span>
                    <span className="text-xs text-muted-foreground ml-2 flex-shrink-0">
                      R$ {Number(exp.amount).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                    </span>
                  </div>
                </CommandItem>
              ))}
            </CommandGroup>
          )}

          {(tasks ?? []).length > 0 && (
            <CommandGroup heading="Tarefas">
              {(tasks ?? []).slice(0, 5).map((task) => (
                <CommandItem
                  key={`task-${task.id}`}
                  value={`tarefa ${task.title}`}
                  onSelect={() => handleSelect("/casa/organizacao")}
                >
                  <Calendar className="mr-2 h-4 w-4 text-primary" />
                  <div className="flex-1 flex items-center justify-between">
                    <span className="truncate">{task.title}</span>
                    <span className="text-xs text-muted-foreground ml-2 flex-shrink-0">
                      {task.status === "done" ? "✓" : format(new Date(task.next_due_date), "dd/MM")}
                    </span>
                  </div>
                </CommandItem>
              ))}
            </CommandGroup>
          )}

          {shoppingItems.length > 0 && (
            <CommandGroup heading="Lista de Compras">
              {shoppingItems.slice(0, 5).map((item) => (
                <CommandItem
                  key={`shop-${item.id}`}
                  value={`compra ${item.name} ${item.category}`}
                  onSelect={() => handleSelect("/casa/lista-compras")}
                >
                  <ShoppingCart className="mr-2 h-4 w-4 text-accent" />
                  <div className="flex-1 flex items-center justify-between">
                    <span className={`truncate ${item.is_checked ? "line-through text-muted-foreground" : ""}`}>
                      {item.name}
                    </span>
                    {item.quantity && (
                      <span className="text-xs text-muted-foreground ml-2 flex-shrink-0">{item.quantity}</span>
                    )}
                  </div>
                </CommandItem>
              ))}
            </CommandGroup>
          )}

          {events.length > 0 && (
            <CommandGroup heading="Retrospectiva">
              {events.slice(0, 5).map((event) => (
                <CommandItem
                  key={`retro-${event.id}`}
                  value={`retrospectiva ${event.title} ${event.marker}`}
                  onSelect={() => handleSelect("/casa/retrospectiva")}
                >
                  <Sparkles className="mr-2 h-4 w-4 text-chart-5" />
                  <div className="flex-1 flex items-center justify-between">
                    <span className="truncate">{event.title}</span>
                    <span className="text-xs text-muted-foreground ml-2 flex-shrink-0">{event.marker}</span>
                  </div>
                </CommandItem>
              ))}
            </CommandGroup>
          )}
        </CommandList>
      </CommandDialog>
    </>
  );
};
