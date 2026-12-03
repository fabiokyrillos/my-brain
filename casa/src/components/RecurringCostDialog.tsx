import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { useExpenses } from "@/hooks/useExpenses";
import { useRecurringCosts } from "@/hooks/useRecurringCosts";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Check, ChevronsUpDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { Checkbox } from "@/components/ui/checkbox";

interface RecurringCostDialogProps {
  trigger: React.ReactNode;
  editingCost?: {
    id: string;
    expense_name: string;
    expense_category: string;
    due_day: number;
    cost_type: "fixed" | "variable";
    is_credit_card: boolean;
  };
}

export const RecurringCostDialog = ({ trigger, editingCost }: RecurringCostDialogProps) => {
  const [open, setOpen] = useState(false);
  const [comboboxOpen, setComboboxOpen] = useState(false);
  const [selectedExpense, setSelectedExpense] = useState(
    editingCost ? `${editingCost.expense_name}|${editingCost.expense_category}` : ""
  );
  const [search, setSearch] = useState("");
  const [dueDay, setDueDay] = useState(editingCost ? editingCost.due_day.toString() : "");
  const [costType, setCostType] = useState<"fixed" | "variable">(editingCost?.cost_type || "fixed");
  const [isCreditCard, setIsCreditCard] = useState(editingCost?.is_credit_card || false);

  const { data: expensesData } = useExpenses();
  const expenses = expensesData?.data ?? [];

  const { addRecurringCost, updateRecurringCost } = useRecurringCosts();

  // Get unique expense descriptions with their categories
  const uniqueExpenses = Array.from(
    new Map(expenses.map((exp) => [`${exp.description}|${exp.category}`, exp])).values()
  );

  const filteredExpenses = uniqueExpenses.filter((exp) => {
    const searchLower = search.toLowerCase();
    return (
      exp.description.toLowerCase().includes(searchLower) ||
      exp.category.toLowerCase().includes(searchLower)
    );
  });

  const handleSubmit = () => {
    if (!selectedExpense || (!isCreditCard && !dueDay)) return;

    const [description, category] = selectedExpense.split("|");
    
    if (editingCost) {
      updateRecurringCost.mutate(
        {
          id: editingCost.id,
          expense_name: description,
          expense_category: category,
          due_day: isCreditCard ? 0 : parseInt(dueDay),
          cost_type: costType,
          is_credit_card: isCreditCard,
        },
        {
          onSuccess: () => {
            setOpen(false);
          },
        }
      );
    } else {
      addRecurringCost.mutate(
        {
          expense_name: description,
          expense_category: category,
          due_day: isCreditCard ? 0 : parseInt(dueDay),
          cost_type: costType,
          is_credit_card: isCreditCard,
        },
        {
          onSuccess: () => {
            setOpen(false);
            setSelectedExpense("");
            setSearch("");
            setDueDay("");
            setCostType("fixed");
            setIsCreditCard(false);
          },
        }
      );
    }
  };

  const selectedExpenseData = uniqueExpenses.find(
    (exp) => `${exp.description}|${exp.category}` === selectedExpense
  );

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{editingCost ? "Editar" : "Adicionar"} Custo Recorrente</DialogTitle>
        </DialogHeader>

        <div className="space-y-4 pt-4">
          <div className="space-y-2">
            <Label>Despesa</Label>
            <Popover open={comboboxOpen} onOpenChange={setComboboxOpen}>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  role="combobox"
                  aria-expanded={comboboxOpen}
                  className="w-full justify-between"
                >
                  <span className={cn(!selectedExpense && "text-muted-foreground")}>
                    {selectedExpenseData
                      ? `${selectedExpenseData.description} - ${selectedExpenseData.category}`
                      : "Buscar despesa..."}
                  </span>
                  <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-[--radix-popover-trigger-width] p-0 z-50" align="start">
                <Command shouldFilter={false}>
                  <CommandInput
                    placeholder="Buscar por nome ou categoria..."
                    value={search}
                    onValueChange={setSearch}
                  />
                  <CommandList>
                    <CommandEmpty>
                      <p className="text-sm text-muted-foreground p-2">
                        Nenhuma despesa encontrada
                      </p>
                    </CommandEmpty>
                    <CommandGroup>
                      {filteredExpenses.map((exp) => {
                        const expValue = `${exp.description}|${exp.category}`;
                        return (
                          <CommandItem
                            key={exp.id}
                            value={expValue}
                            onSelect={() => {
                              setSelectedExpense(expValue);
                              setComboboxOpen(false);
                              setSearch("");
                            }}
                          >
                            <Check
                              className={cn(
                                "mr-2 h-4 w-4",
                                selectedExpense === expValue ? "opacity-100" : "opacity-0"
                              )}
                            />
                            <div className="flex flex-col">
                              <span className="font-medium">{exp.description}</span>
                              <span className="text-xs text-muted-foreground">{exp.category}</span>
                            </div>
                          </CommandItem>
                        );
                      })}
                    </CommandGroup>
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>
          </div>

          <div className="flex items-center space-x-2">
            <Checkbox
              id="is_credit_card"
              checked={isCreditCard}
              onCheckedChange={(checked) => setIsCreditCard(checked === true)}
            />
            <Label htmlFor="is_credit_card" className="font-normal cursor-pointer">
              Cartão de crédito (débito automático, sem vencimento)
            </Label>
          </div>

          {!isCreditCard && (
            <div className="space-y-2">
              <Label>Dia do vencimento (1-31)</Label>
              <Input
                type="number"
                min="1"
                max="31"
                value={dueDay}
                onChange={(e) => setDueDay(e.target.value)}
                placeholder="Ex: 10"
              />
            </div>
          )}

          <div className="space-y-2">
            <Label>Tipo de custo</Label>
            <RadioGroup value={costType} onValueChange={(v) => setCostType(v as "fixed" | "variable")}>
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="fixed" id="fixed" />
                <Label htmlFor="fixed" className="font-normal cursor-pointer">
                  Fixo (valor constante)
                </Label>
              </div>
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="variable" id="variable" />
                <Label htmlFor="variable" className="font-normal cursor-pointer">
                  Variável (valor oscila)
                </Label>
              </div>
            </RadioGroup>
          </div>

          <div className="flex gap-2 pt-4">
            <Button variant="outline" onClick={() => setOpen(false)} className="flex-1">
              Cancelar
            </Button>
            <Button
              onClick={handleSubmit}
              disabled={!selectedExpense || (!isCreditCard && !dueDay) || addRecurringCost.isPending || updateRecurringCost.isPending}
              className="flex-1"
            >
              {addRecurringCost.isPending || updateRecurringCost.isPending
                ? "Salvando..."
                : editingCost
                ? "Atualizar"
                : "Adicionar"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};
