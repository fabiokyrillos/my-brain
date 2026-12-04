import { useState, useMemo } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { ChevronLeft, ChevronRight, UtensilsCrossed, ShoppingCart, Loader2, Sparkles, CalendarDays } from "lucide-react";
import { useMealPlans, useUpsertMealPlan, useDeleteMealPlan, type MealPlan } from "@/hooks/useMealPlans";
import { useShoppingLists } from "@/hooks/useShoppingLists";
import { supabase } from "@/integrations/supabase/client";
import { format, addDays, startOfWeek, endOfWeek, startOfMonth, endOfMonth, eachDayOfInterval, getDay, isSameMonth, isToday as isDateToday } from "date-fns";
import { ptBR } from "date-fns/locale";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

interface SuggestedIngredient {
  name: string;
  category: string;
  quantity: string;
  selected: boolean;
}

const dayLabels = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];
const mealTypes = ["almoco", "jantar"] as const;
const mealLabels: Record<string, string> = { almoco: "Almoço", jantar: "Jantar" };

const MealPlanner = () => {
  const [weekOffset, setWeekOffset] = useState(0);
  const [monthOffset, setMonthOffset] = useState(0);
  const [editing, setEditing] = useState<{ date: string; meal_type: string } | null>(null);
  const [editValue, setEditValue] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [suggestions, setSuggestions] = useState<SuggestedIngredient[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [view, setView] = useState<"semanal" | "mensal">("semanal");

  const baseDate = useMemo(() => addDays(new Date(), weekOffset * 7), [weekOffset]);
  const weekStart = startOfWeek(baseDate, { weekStartsOn: 1 });
  const weekEnd = endOfWeek(baseDate, { weekStartsOn: 1 });

  // Monthly view
  const monthBase = useMemo(() => {
    const d = new Date();
    d.setMonth(d.getMonth() + monthOffset);
    return d;
  }, [monthOffset]);
  const monthStart = startOfMonth(monthBase);
  const monthEnd = endOfMonth(monthBase);

  // For monthly view, fetch full month
  const fetchStart = view === "mensal" ? monthStart : weekStart;
  const fetchEnd = view === "mensal" ? monthEnd : weekEnd;

  const { data: meals = [] } = useMealPlans(fetchStart, fetchEnd);
  const upsertMeal = useUpsertMealPlan();
  const deleteMeal = useDeleteMealPlan();
  const { activeList, items, addItem, createList, suggestions: shoppingSuggestions } = useShoppingLists();

  const weekDays = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => {
      const date = addDays(weekStart, i);
      return { date, dateStr: format(date, "yyyy-MM-dd"), dayLabel: dayLabels[i], dayNum: format(date, "d") };
    });
  }, [weekStart]);

  // Monthly calendar days
  const calendarDays = useMemo(() => {
    const days = eachDayOfInterval({ start: monthStart, end: monthEnd });
    // Pad start to Monday
    const firstDayOfWeek = getDay(monthStart); // 0=Sun
    const padStart = firstDayOfWeek === 0 ? 6 : firstDayOfWeek - 1;
    const paddedDays: (Date | null)[] = Array(padStart).fill(null);
    days.forEach(d => paddedDays.push(d));
    // Pad end to fill grid
    while (paddedDays.length % 7 !== 0) paddedDays.push(null);
    return paddedDays;
  }, [monthStart, monthEnd]);

  const getMeal = (dateStr: string, mealType: string): MealPlan | undefined => {
    return meals.find((m) => m.date === dateStr && m.meal_type === mealType);
  };

  const getMealsForDate = (dateStr: string) => {
    return meals.filter((m) => m.date === dateStr);
  };

  const handleCellClick = (dateStr: string, mealType: string) => {
    const existing = getMeal(dateStr, mealType);
    setEditing({ date: dateStr, meal_type: mealType });
    setEditValue(existing?.description || "");
  };

  const handleSave = async () => {
    if (!editing) return;
    const trimmed = editValue.trim();
    const existing = getMeal(editing.date, editing.meal_type);

    if (!trimmed && existing) {
      await deleteMeal.mutateAsync(existing.id);
    } else if (trimmed) {
      await upsertMeal.mutateAsync({
        date: editing.date,
        meal_type: editing.meal_type,
        description: trimmed,
        existingId: existing?.id,
      });
    }
    setEditing(null);
  };

  const handleGenerateIngredients = async () => {
    const mealDescriptions = meals.map((m) => m.description).filter(Boolean);
    if (mealDescriptions.length === 0) {
      toast.error("Adicione refeições ao cardápio primeiro");
      return;
    }

    setIsGenerating(true);
    try {
      const { data, error } = await supabase.functions.invoke("meal-ingredients", {
        body: { meals: mealDescriptions },
      });

      if (error) throw error;

      const ingredients = (data?.ingredients || []).map((i: any) => ({
        ...i,
        selected: true,
      }));

      if (ingredients.length === 0) {
        toast.info("Não foi possível extrair ingredientes das refeições");
        return;
      }

      setSuggestions(ingredients);
      setShowSuggestions(true);
    } catch (err) {
      console.error(err);
      toast.error("Erro ao gerar ingredientes");
    } finally {
      setIsGenerating(false);
    }
  };

  const toggleSuggestion = (index: number) => {
    setSuggestions((prev) =>
      prev.map((s, i) => (i === index ? { ...s, selected: !s.selected } : s))
    );
  };

  const handleAddToShoppingList = async () => {
    const selected = suggestions.filter((s) => s.selected);
    if (selected.length === 0) {
      toast.error("Selecione ao menos um ingrediente");
      return;
    }

    const listId = activeList?.id;
    if (!listId) {
      const weekLabel = format(weekStart, "dd/MM", { locale: ptBR });
      await createList.mutateAsync(`Compras cardápio ${weekLabel}`);
      toast.info("Lista criada! Adicione os itens manualmente ou tente novamente.");
      setShowSuggestions(false);
      return;
    }

    for (const item of selected) {
      addItem.mutate({
        list_id: listId,
        name: item.name,
        category: item.category || "Outros",
        quantity: item.quantity || undefined,
      });
    }

    toast.success(`${selected.length} ingrediente(s) adicionados à lista!`);
    setShowSuggestions(false);
    setSuggestions([]);
  };

  const isToday = (dateStr: string) => dateStr === format(new Date(), "yyyy-MM-dd");

  return (
    <div className="flex-1 p-4 md:p-6 pb-24 md:pb-6 overflow-x-hidden overflow-y-auto">
      <div className="max-w-4xl mx-auto space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <UtensilsCrossed className="h-6 w-6 text-primary" />
            <h1 className="text-2xl font-bold">Cardápio</h1>
          </div>
          <Button
            variant="outline"
            size="sm"
            className="gap-1.5"
            onClick={handleGenerateIngredients}
            disabled={isGenerating || meals.length === 0}
          >
            {isGenerating ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4" />
            )}
            Lista de compras
          </Button>
        </div>

        {/* View Toggle */}
        <Tabs value={view} onValueChange={(v) => setView(v as any)}>
          <TabsList className="grid w-full grid-cols-2 max-w-[240px]">
            <TabsTrigger value="semanal">Semanal</TabsTrigger>
            <TabsTrigger value="mensal">Mensal</TabsTrigger>
          </TabsList>

          {/* WEEKLY VIEW */}
          <TabsContent value="semanal" className="mt-4 space-y-4">
            <div className="flex items-center justify-between">
              <Button variant="ghost" size="icon" onClick={() => setWeekOffset((w) => w - 1)}>
                <ChevronLeft className="h-5 w-5" />
              </Button>
              <div className="text-center">
                <p className="text-sm font-medium">
                  {format(weekStart, "d MMM", { locale: ptBR })} — {format(weekEnd, "d MMM yyyy", { locale: ptBR })}
                </p>
                {weekOffset !== 0 && (
                  <button onClick={() => setWeekOffset(0)} className="text-xs text-primary hover:underline">
                    Voltar para esta semana
                  </button>
                )}
              </div>
              <Button variant="ghost" size="icon" onClick={() => setWeekOffset((w) => w + 1)}>
                <ChevronRight className="h-5 w-5" />
              </Button>
            </div>

            <div className="overflow-x-auto">
              <div className="min-w-[600px]">
                <div className="grid grid-cols-[80px_repeat(7,1fr)] gap-1 mb-1">
                  <div />
                  {weekDays.map((d) => (
                    <div
                      key={d.dateStr}
                      className={`text-center py-1.5 rounded-lg text-xs font-medium ${isToday(d.dateStr) ? "bg-primary/10 text-primary" : "text-muted-foreground"}`}
                    >
                      <div>{d.dayLabel}</div>
                      <div className="text-lg font-bold">{d.dayNum}</div>
                    </div>
                  ))}
                </div>

                {mealTypes.map((mealType) => (
                  <div key={mealType} className="grid grid-cols-[80px_repeat(7,1fr)] gap-1 mb-1">
                    <div className="flex items-center justify-end pr-2">
                      <span className="text-xs font-medium text-muted-foreground">{mealLabels[mealType]}</span>
                    </div>
                    {weekDays.map((d) => {
                      const meal = getMeal(d.dateStr, mealType);
                      const isEditing = editing?.date === d.dateStr && editing?.meal_type === mealType;

                      return (
                        <div key={`${d.dateStr}-${mealType}`}>
                          {isEditing ? (
                            <div className="relative">
                              <Input
                                autoFocus
                                value={editValue}
                                onChange={(e) => setEditValue(e.target.value)}
                                onBlur={handleSave}
                                onKeyDown={(e) => {
                                  if (e.key === "Enter") handleSave();
                                  if (e.key === "Escape") setEditing(null);
                                }}
                                className="h-14 text-xs bg-background border-primary"
                              />
                            </div>
                          ) : (
                            <button
                              onClick={() => handleCellClick(d.dateStr, mealType)}
                              className={`w-full h-14 rounded-lg border text-xs p-1.5 text-left transition-colors ${
                                meal
                                  ? "bg-secondary/80 border-border hover:border-primary/30"
                                  : "bg-secondary/30 border-dashed border-border/50 hover:bg-secondary/50"
                              } ${isToday(d.dateStr) ? "ring-1 ring-primary/20" : ""}`}
                            >
                              {meal ? (
                                <span className="line-clamp-2">{meal.description}</span>
                              ) : (
                                <span className="text-muted-foreground/40">+</span>
                              )}
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          </TabsContent>

          {/* MONTHLY VIEW */}
          <TabsContent value="mensal" className="mt-4 space-y-4">
            <div className="flex items-center justify-between">
              <Button variant="ghost" size="icon" onClick={() => setMonthOffset((m) => m - 1)}>
                <ChevronLeft className="h-5 w-5" />
              </Button>
              <div className="text-center">
                <p className="text-sm font-medium capitalize">
                  {format(monthBase, "MMMM yyyy", { locale: ptBR })}
                </p>
                {monthOffset !== 0 && (
                  <button onClick={() => setMonthOffset(0)} className="text-xs text-primary hover:underline">
                    Voltar para este mês
                  </button>
                )}
              </div>
              <Button variant="ghost" size="icon" onClick={() => setMonthOffset((m) => m + 1)}>
                <ChevronRight className="h-5 w-5" />
              </Button>
            </div>

            <div className="overflow-x-auto">
              <div className="min-w-[600px]">
                {/* Day headers */}
                <div className="grid grid-cols-7 gap-1 mb-1">
                  {dayLabels.map((label) => (
                    <div key={label} className="text-center text-xs font-medium text-muted-foreground py-1">
                      {label}
                    </div>
                  ))}
                </div>

                {/* Calendar grid */}
                <div className="grid grid-cols-7 gap-1">
                  {calendarDays.map((day, idx) => {
                    if (!day) {
                      return <div key={`empty-${idx}`} className="min-h-[80px]" />;
                    }

                    const dateStr = format(day, "yyyy-MM-dd");
                    const dayMeals = getMealsForDate(dateStr);
                    const today = isDateToday(day);

                    return (
                      <div
                        key={dateStr}
                        className={cn(
                          "min-h-[80px] rounded-lg border p-1.5 text-xs transition-colors",
                          today ? "ring-1 ring-primary/30 bg-primary/5 border-primary/20" : "border-border/50 bg-secondary/20",
                          !isSameMonth(day, monthBase) && "opacity-40"
                        )}
                      >
                        <div className={cn("text-xs font-medium mb-0.5", today ? "text-primary" : "text-muted-foreground")}>
                          {format(day, "d")}
                        </div>
                        {dayMeals.length > 0 ? (
                          <div className="space-y-0.5">
                            {dayMeals.map((meal) => (
                              <button
                                key={meal.id}
                                onClick={() => handleCellClick(dateStr, meal.meal_type)}
                                className="w-full text-left"
                              >
                                <div className={cn(
                                  "text-xs px-1 py-0.5 rounded truncate",
                                  meal.meal_type === "almoco" ? "bg-primary/10 text-primary" : "bg-accent/60 text-accent-foreground"
                                )}>
                                  {meal.description}
                                </div>
                              </button>
                            ))}
                          </div>
                        ) : (
                          <button
                            onClick={() => handleCellClick(dateStr, "almoco")}
                            className="w-full h-6 flex items-center justify-center text-muted-foreground/30 hover:text-muted-foreground/60 transition-colors"
                          >
                            +
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Legend */}
            <div className="flex items-center gap-4 text-xs text-muted-foreground">
              <div className="flex items-center gap-1">
                <div className="w-2.5 h-2.5 rounded bg-primary/10 border border-primary/20" />
                <span>Almoço</span>
              </div>
              <div className="flex items-center gap-1">
                <div className="w-2.5 h-2.5 rounded bg-accent/60 border border-accent/20" />
                <span>Jantar</span>
              </div>
            </div>
          </TabsContent>
        </Tabs>

        {/* Suggestions Dialog */}
        <Dialog open={showSuggestions} onOpenChange={setShowSuggestions}>
          <DialogContent className="max-h-[80vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <ShoppingCart className="h-5 w-5" />
                Ingredientes sugeridos
              </DialogTitle>
            </DialogHeader>
            <p className="text-sm text-muted-foreground">
              Baseado nas {meals.length} refeições do cardápio. Desmarque os itens que já tem em casa:
            </p>
            <div className="space-y-1.5 max-h-[50vh] overflow-y-auto">
              {suggestions.map((s, i) => (
                <div key={i} className="flex items-center gap-2.5 py-1.5 px-2 rounded-md hover:bg-secondary/50">
                  <Checkbox
                    checked={s.selected}
                    onCheckedChange={() => toggleSuggestion(i)}
                    className="h-4 w-4"
                  />
                  <div className="flex-1 min-w-0">
                    <span className="text-sm">{s.name}</span>
                    {s.quantity && (
                      <span className="text-xs text-muted-foreground ml-1.5">({s.quantity})</span>
                    )}
                  </div>
                  <span className="text-xs text-muted-foreground bg-secondary px-1.5 py-0.5 rounded">
                    {s.category}
                  </span>
                </div>
              ))}
            </div>
            <div className="flex items-center justify-between text-sm text-muted-foreground">
              <span>{suggestions.filter((s) => s.selected).length} de {suggestions.length} selecionados</span>
              <div className="flex gap-1.5">
                <button className="text-xs hover:text-foreground" onClick={() => setSuggestions((p) => p.map((s) => ({ ...s, selected: true })))}>
                  Todos
                </button>
                <span>·</span>
                <button className="text-xs hover:text-foreground" onClick={() => setSuggestions((p) => p.map((s) => ({ ...s, selected: false })))}>
                  Nenhum
                </button>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setShowSuggestions(false)}>Cancelar</Button>
              <Button onClick={handleAddToShoppingList} className="gap-1.5">
                <ShoppingCart className="h-4 w-4" />
                {activeList ? "Adicionar à lista" : "Criar lista"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
};

export default MealPlanner;
