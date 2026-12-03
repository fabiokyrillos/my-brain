import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Check, ChevronsUpDown, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useTransactionOptions } from "@/hooks/useTransactionOptions";

interface BulkEditCategoryDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  selectedIds: Set<string>;
  transactionType: "income" | "expense";
  availableCategories: string[];
  onSuccess: () => void;
}

export const BulkEditCategoryDialog = ({
  open,
  onOpenChange,
  selectedIds,
  transactionType,
  availableCategories,
  onSuccess,
}: BulkEditCategoryDialogProps) => {
  const [categoryOpen, setCategoryOpen] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [newDate, setNewDate] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const queryClient = useQueryClient();
  const { categories: allDbCategories } = useTransactionOptions(transactionType);
  const mergedCategories = Array.from(
    new Set([...(availableCategories || []), ...(allDbCategories || [])])
  )
    .filter(Boolean)
    .sort((a, b) => a.localeCompare(b, "pt-BR"));

  const handleApply = async () => {
    if ((!selectedCategory && !newDescription && !newDate) || selectedIds.size === 0) return;

    setIsLoading(true);
    try {
      const table = transactionType === "income" ? "incomes" : "expenses";
      const ids = Array.from(selectedIds);

      // Prepare update object
      const updateData: { category?: string; description?: string; date?: string } = {};
      if (selectedCategory) updateData.category = selectedCategory;
      if (newDescription.trim()) updateData.description = newDescription.trim();
      if (newDate) updateData.date = newDate;

      // Update in batches of 50 for better performance
      const batchSize = 50;
      for (let i = 0; i < ids.length; i += batchSize) {
        const batch = ids.slice(i, i + batchSize);
        const updates = batch.map((id) =>
          supabase.from(table).update(updateData).eq("id", id)
        );
        await Promise.all(updates);
      }

      queryClient.invalidateQueries({ queryKey: [transactionType === "income" ? "incomes" : "expenses"] });
      toast.success(`${selectedIds.size} transações atualizadas com sucesso`);
      onSuccess();
      onOpenChange(false);
      setSelectedCategory("");
      setNewDescription("");
      setNewDate("");
    } catch (error) {
      console.error("Error updating transactions:", error);
      toast.error("Erro ao atualizar transações");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Editar Transações em Massa</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <p className="text-sm text-muted-foreground">
            {selectedIds.size} {selectedIds.size === 1 ? "transação selecionada" : "transações selecionadas"}
          </p>
          <div className="space-y-2">
            <Label htmlFor="category">Nova Categoria (opcional)</Label>
            <Popover open={categoryOpen} onOpenChange={setCategoryOpen}>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  role="combobox"
                  aria-expanded={categoryOpen}
                  className="w-full justify-between"
                >
                  {selectedCategory || "Selecione uma categoria..."}
                  <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-full p-0" align="start">
                <Command>
                  <CommandInput placeholder="Buscar categoria..." />
                  <CommandList>
                    <CommandEmpty>Nenhuma categoria encontrada.</CommandEmpty>
                    <CommandGroup>
                      {mergedCategories.map((category) => (
                        <CommandItem
                          key={category}
                          value={category}
                          onSelect={(value) => {
                            setSelectedCategory(value);
                            setCategoryOpen(false);
                          }}
                        >
                          <Check
                            className={cn(
                              "mr-2 h-4 w-4",
                              selectedCategory === category ? "opacity-100" : "opacity-0"
                            )}
                          />
                          {category}
                        </CommandItem>
                      ))}
                    </CommandGroup>
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>
          </div>
          <div className="space-y-2">
            <Label htmlFor="description">Nova Descrição (opcional)</Label>
            <Input
              id="description"
              placeholder="Digite a nova descrição..."
              value={newDescription}
              onChange={(e) => setNewDescription(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="date">Nova Data (opcional)</Label>
            <Input
              id="date"
              type="date"
              value={newDate}
              onChange={(e) => setNewDate(e.target.value)}
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isLoading}>
            Cancelar
          </Button>
          <Button onClick={handleApply} disabled={(!selectedCategory && !newDescription.trim() && !newDate) || isLoading}>
            {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Aplicar a {selectedIds.size} {selectedIds.size === 1 ? "transação" : "transações"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
