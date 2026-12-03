import { useState } from "react";
import { ChevronDown, ChevronRight, Pencil, Copy, Trash2, Loader2 } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { TransactionDialog } from "@/components/TransactionDialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { supabase } from "@/integrations/supabase/client";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { parseDateToLocal } from "@/lib/utils";
import { AttachmentList } from "@/components/AttachmentList";
import { useAttachments } from "@/hooks/useAttachments";

interface Transaction {
  id: string;
  date: string;
  description: string;
  amount: number;
  category?: string;
  provider?: string;
  account?: string;
  
  type?: string;
}

interface CategorySectionProps {
  category: string;
  total: number;
  count: number;
  monthMap: Map<string, Transaction[]>;
  isExpense?: boolean;
  selectionMode?: boolean;
  selectedIds?: Set<string>;
  onSelectionChange?: (id: string, checked: boolean) => void;
}


export const CategorySection = ({ 
  category, 
  total, 
  count, 
  monthMap, 
  isExpense = false,
  selectionMode = false,
  selectedIds = new Set(),
  onSelectionChange,
}: CategorySectionProps) => {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <Collapsible open={isOpen} onOpenChange={setIsOpen} className="border rounded-lg">
      <CollapsibleTrigger className="w-full p-4 flex items-center justify-between hover:bg-secondary/50 transition-colors">
        <div className="flex items-center gap-3">
          {isOpen ? <ChevronDown className="h-5 w-5" /> : <ChevronRight className="h-5 w-5" />}
          <div className="text-left">
            <p className="font-semibold text-lg">{category}</p>
            <p className="text-sm text-muted-foreground">{count} transações</p>
          </div>
        </div>
        <span className={`text-xl font-bold ${isExpense ? "text-expense" : "text-income"}`}>
          R$ {total.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
        </span>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div className="px-4 pb-4 space-y-3">
          {Array.from(monthMap.entries())
            .sort(([yearMonthA], [yearMonthB]) => {
              // Ordem cronológica (mais antigo primeiro)
              return yearMonthA.localeCompare(yearMonthB);
            })
            .map(([yearMonth, transactions]) => {
              const monthTotal = transactions.reduce((s, t) => s + Number(t.amount), 0);
              const [year, month] = yearMonth.split("-").map(Number);
              const monthLabel = format(new Date(year, (month || 1) - 1, 1), "MMMM yyyy", { locale: ptBR });

              return (
                <MonthSection
                  key={yearMonth}
                  monthLabel={monthLabel}
                  total={monthTotal}
                  transactions={transactions}
                  category={category}
                  isExpense={isExpense}
                  selectionMode={selectionMode}
                  selectedIds={selectedIds}
                  onSelectionChange={onSelectionChange}
                />
              );
            })}
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
};

interface MonthSectionProps {
  monthLabel: string;
  total: number;
  transactions: Transaction[];
  category: string;
  isExpense: boolean;
  selectionMode?: boolean;
  selectedIds?: Set<string>;
  onSelectionChange?: (id: string, checked: boolean) => void;
}

const MonthSection = ({
  monthLabel,
  total,
  transactions,
  category, 
  isExpense,
  selectionMode = false,
  selectedIds = new Set(),
  onSelectionChange,
}: MonthSectionProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const queryClient = useQueryClient();
  const transactionLabel = transactions.length === 1 ? "transação" : "transações";
  const averageValue = transactions.length > 0 ? total / transactions.length : 0;

  const handleDelete = async (id: string, type: "income" | "expense") => {
    setDeletingId(id);
    try {
      const table = type === "income" ? "incomes" : "expenses";
      const { error } = await supabase.from(table).delete().eq("id", id);
      
      if (error) throw error;

      queryClient.invalidateQueries({ queryKey: [type === "income" ? "incomes" : "expenses"] });
      toast.success(`${type === "income" ? "Receita" : "Despesa"} excluída com sucesso`);
    } catch (error) {
      console.error("Error deleting transaction:", error);
      toast.error("Erro ao excluir transação");
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <Collapsible open={isOpen} onOpenChange={setIsOpen} className="border rounded-md bg-card">
      <CollapsibleTrigger className="w-full p-3 flex items-center justify-between hover:bg-secondary/30 transition-colors">
        <div className="flex items-center gap-2">
          {isOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
          <span className="font-medium capitalize">{monthLabel}</span>
          <span className="text-sm text-muted-foreground">
            ({transactions.length} {transactionLabel} • média R$ {averageValue.toLocaleString("pt-BR", {
              minimumFractionDigits: 2,
            })})
          </span>
        </div>
        <span className={`font-semibold ${isExpense ? "text-expense" : "text-income"}`}>
          R$ {total.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
        </span>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div className="px-3 pb-3 space-y-2">
          {transactions
            .sort((a, b) => Number(b.amount) - Number(a.amount))
            .map((t) => {
              const transactionType = t.provider !== undefined ? "income" : "expense";
              return (
                <TransactionItem
                  key={t.id}
                  transaction={t}
                  category={category}
                  isExpense={isExpense}
                  transactionType={transactionType}
                  onDelete={handleDelete}
                  deletingId={deletingId}
                  selectionMode={selectionMode}
                  isSelected={selectedIds.has(t.id)}
                  onSelectionChange={onSelectionChange}
                />
              );
            })}
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
};

interface TransactionItemProps {
  transaction: Transaction;
  category: string;
  isExpense: boolean;
  transactionType: "income" | "expense";
  onDelete: (id: string, type: "income" | "expense") => void;
  deletingId: string | null;
  selectionMode?: boolean;
  isSelected?: boolean;
  onSelectionChange?: (id: string, checked: boolean) => void;
}

const TransactionItem = ({
  transaction: t,
  category,
  isExpense,
  transactionType,
  onDelete,
  deletingId,
  selectionMode = false,
  isSelected = false,
  onSelectionChange,
}: TransactionItemProps) => {
  const [showAttachments, setShowAttachments] = useState(false);
  const { attachments, getFileUrl, deleteAttachment, isDeleting } = useAttachments(t.id, transactionType);

  return (
    <div className="space-y-2">
      <div className={cn(
        "flex items-center justify-between p-2 rounded border bg-background hover:bg-secondary/20 transition-colors group",
        isSelected && "bg-primary/10 border-primary"
      )}>
        {selectionMode && (
          <div className="flex-shrink-0 mr-2">
            <Checkbox
              checked={isSelected}
              onCheckedChange={(checked) => onSelectionChange?.(t.id, checked === true)}
            />
          </div>
        )}
        <div className="flex-1 min-w-0">
          <p className="font-medium text-sm">{t.description}</p>
          <div className="flex gap-3 text-xs text-muted-foreground mt-1 flex-wrap">
            <span>{format(parseDateToLocal(t.date), "dd/MM/yyyy")}</span>
            {t.provider && <span>• {t.provider}</span>}
            {t.account && <span>• {t.account}</span>}
            
            {t.type && <span>• {t.type}</span>}
            {attachments.length > 0 && (
              <button
                onClick={() => setShowAttachments(!showAttachments)}
                className="text-primary hover:underline"
              >
                • {attachments.length} anexo{attachments.length > 1 ? "s" : ""}
              </button>
            )}
          </div>
        </div>
        <div className="flex items-center gap-1 flex-shrink-0">
          <span className={`font-semibold ${isExpense ? "text-expense" : "text-income"}`}>
            R$ {Number(t.amount).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
          </span>
          <TransactionDialog
            trigger={
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7 opacity-0 group-hover:opacity-100 transition-opacity"
              >
                <Copy className="h-3 w-3" />
              </Button>
            }
            type={transactionType}
            transaction={{
              type: transactionType,
              description: t.description,
              category: category,
              amount: Number(t.amount),
              date: t.date,
              provider: t.provider,
              account: t.account,
            }}
          />
          <TransactionDialog
            trigger={
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7 opacity-0 group-hover:opacity-100 transition-opacity"
              >
                <Pencil className="h-3 w-3" />
              </Button>
            }
            type={transactionType}
            transaction={{
              id: t.id,
              type: transactionType,
              description: t.description,
              category: category,
              amount: Number(t.amount),
              date: t.date,
              provider: t.provider,
              account: t.account,
              
            }}
          />
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7 opacity-0 group-hover:opacity-100 transition-opacity text-destructive hover:text-destructive"
                disabled={deletingId === t.id}
              >
                {deletingId === t.id ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <Trash2 className="h-3 w-3" />
                )}
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Confirmar exclusão</AlertDialogTitle>
                <AlertDialogDescription>
                  Tem certeza que deseja excluir esta transação? Esta ação não pode ser desfeita.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancelar</AlertDialogCancel>
                <AlertDialogAction
                  onClick={() => onDelete(t.id, transactionType)}
                  className="bg-destructive hover:bg-destructive/90"
                >
                  Excluir
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </div>
      {showAttachments && attachments.length > 0 && (
        <div className="pl-4">
          <AttachmentList
            attachments={attachments}
            getFileUrl={getFileUrl}
            onDelete={deleteAttachment}
            isDeleting={isDeleting}
          />
        </div>
      )}
    </div>
  );
};
