import { useState } from "react";
import { Plus, Trash2, Tag } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { getHouseholdContext } from "@/hooks/useHouseholdContext";

export function CategoryManager() {
  const [newName, setNewName] = useState("");
  const [newType, setNewType] = useState<"expense" | "income">("expense");
  const queryClient = useQueryClient();

  const { data: categories = [], isLoading } = useQuery({
    queryKey: ["categories_management"],
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("categories")
        .select("*")
        .order("type")
        .order("name");
      if (error) throw error;
      return data || [];
    },
  });

  const addCategory = useMutation({
    mutationFn: async () => {
      if (!newName.trim()) throw new Error("Nome obrigatório");
      const ctx = await getHouseholdContext();
      const { error } = await (supabase as any)
        .from("categories")
        .insert({
          name: newName.trim(),
          type: newType,
          user_id: ctx.userId,
          household_id: ctx.householdId,
        });
      if (error) throw error;
    },
    onSuccess: () => {
      setNewName("");
      queryClient.invalidateQueries({ queryKey: ["categories_management"] });
      queryClient.invalidateQueries({ queryKey: ["transaction_options"] });
      toast.success("Categoria adicionada!");
    },
    onError: (e: any) => toast.error(e.message),
  });

  const deleteCategory = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await (supabase as any)
        .from("categories")
        .delete()
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["categories_management"] });
      queryClient.invalidateQueries({ queryKey: ["transaction_options"] });
      toast.success("Categoria removida");
    },
    onError: (e: any) => toast.error(e.message),
  });

  const expenseCategories = categories.filter((c: any) => c.type === "expense");
  const incomeCategories = categories.filter((c: any) => c.type === "income");

  return (
    <Card className="border-border">
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <Tag className="h-4 w-4 text-primary" />
          Categorias Personalizadas
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Add new */}
        <div className="flex gap-2">
          <Input
            placeholder="Nova categoria..."
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            className="flex-1 h-9 text-sm"
            onKeyDown={(e) => e.key === "Enter" && addCategory.mutate()}
          />
          <Select value={newType} onValueChange={(v: "expense" | "income") => setNewType(v)}>
            <SelectTrigger className="w-[120px] h-9 text-sm">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="expense">Despesa</SelectItem>
              <SelectItem value="income">Receita</SelectItem>
            </SelectContent>
          </Select>
          <Button size="sm" className="h-9" onClick={() => addCategory.mutate()} disabled={addCategory.isPending}>
            <Plus className="h-4 w-4" />
          </Button>
        </div>

        {/* Expense categories */}
        {expenseCategories.length > 0 && (
          <div>
            <p className="text-xs font-medium text-muted-foreground mb-2">Despesas</p>
            <div className="flex flex-wrap gap-1.5">
              {expenseCategories.map((cat: any) => (
                <Badge key={cat.id} variant="secondary" className="gap-1 pr-1">
                  {cat.name}
                  <button
                    onClick={() => deleteCategory.mutate(cat.id)}
                    className="ml-1 hover:text-destructive transition-colors"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </Badge>
              ))}
            </div>
          </div>
        )}

        {/* Income categories */}
        {incomeCategories.length > 0 && (
          <div>
            <p className="text-xs font-medium text-muted-foreground mb-2">Receitas</p>
            <div className="flex flex-wrap gap-1.5">
              {incomeCategories.map((cat: any) => (
                <Badge key={cat.id} variant="outline" className="gap-1 pr-1">
                  {cat.name}
                  <button
                    onClick={() => deleteCategory.mutate(cat.id)}
                    className="ml-1 hover:text-destructive transition-colors"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </Badge>
              ))}
            </div>
          </div>
        )}

        {categories.length === 0 && !isLoading && (
          <p className="text-sm text-muted-foreground text-center py-2">
            Nenhuma categoria personalizada. Adicione acima!
          </p>
        )}
      </CardContent>
    </Card>
  );
}
