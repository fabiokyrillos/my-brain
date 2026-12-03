import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useExpenses } from "@/hooks/useExpenses";
import { format, startOfYear, endOfYear } from "date-fns";
import { ptBR } from "date-fns/locale";
import { parseDateToLocal } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { Calendar, DollarSign } from "lucide-react";

interface RecurringCostTransactionsProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  expenseName: string;
  expenseCategory: string;
}

export const RecurringCostTransactions = ({
  open,
  onOpenChange,
  expenseName,
  expenseCategory,
}: RecurringCostTransactionsProps) => {
  const currentYear = new Date();
  const { data: expensesData } = useExpenses(
    format(startOfYear(currentYear), "yyyy-MM-dd"),
    format(endOfYear(currentYear), "yyyy-MM-dd")
  );
  const expenses = expensesData?.data ?? [];

  const relatedExpenses = expenses
    .filter((exp) => exp.description === expenseName && exp.category === expenseCategory)
    .sort((a, b) => parseDateToLocal(b.date).getTime() - parseDateToLocal(a.date).getTime());

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[95vw] max-w-2xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            Transações de {expenseName}
            <span className="text-sm text-muted-foreground ml-2">({expenseCategory})</span>
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-3 pt-4">
          {relatedExpenses.length === 0 ? (
            <p className="text-center text-muted-foreground py-8">Nenhuma transação encontrada</p>
          ) : (
            relatedExpenses.map((expense) => {
              const date = parseDateToLocal(expense.date);
              return (
                <Card key={expense.id} className="p-4 border-border hover:border-primary/50 transition-colors">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <Calendar className="h-4 w-4 text-muted-foreground" />
                        <span className="font-medium">
                          {format(date, "dd 'de' MMMM 'de' yyyy", { locale: ptBR })}
                        </span>
                      </div>
                      <div className="text-sm text-muted-foreground">
                        <p>Tipo: {expense.type}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <DollarSign className="h-4 w-4 text-expense" />
                      <span className="text-lg font-bold text-expense">
                        R$ {Number(expense.amount).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                      </span>
                    </div>
                  </div>
                </Card>
              );
            })
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};
