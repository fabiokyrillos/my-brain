import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { TransactionCombobox } from "./TransactionCombobox";
import { useTransactionOptions } from "@/hooks/useTransactionOptions";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { AttachmentUpload } from "./AttachmentUpload";
import { AttachmentList } from "./AttachmentList";
import { useAttachments } from "@/hooks/useAttachments";
import { getHouseholdContext } from "@/hooks/useHouseholdContext";

type TransactionType = "income" | "expense";

interface TransactionData {
  id?: string;
  type: TransactionType;
  description: string;
  category: string;
  amount: number;
  date: string;
  provider?: string;
  account?: string;
}

const createTransactionSchema = (type: TransactionType) => {
  return z.object({
    description: z.string().min(1, "Descrição é obrigatória").max(200, "Descrição deve ter no máximo 200 caracteres"),
    category: z.string().min(1, "Categoria é obrigatória").max(100, "Categoria deve ter no máximo 100 caracteres"),
    amount: z.number({ invalid_type_error: "Valor inválido" }).positive("Valor deve ser maior que zero").max(999999999, "Valor muito grande"),
    date: z.string().min(1, "Data é obrigatória").refine((date) => new Date(date) <= new Date(), { message: "Data não pode ser futura" }),
    provider: type === "income" ? z.string().max(100).optional() : z.string().optional(),
    account: type === "income" ? z.string().min(1, "Conta é obrigatória").max(100) : z.string().optional(),
    
  });
};

interface TransactionDialogProps {
  trigger: React.ReactNode;
  transaction?: TransactionData;
  type: TransactionType;
  onClose?: () => void;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

export const TransactionDialog = ({ trigger, transaction, type, onClose, open: controlledOpen, onOpenChange: controlledOnOpenChange }: TransactionDialogProps) => {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [internalOpen, setInternalOpen] = useState(false);
  const [savedTransactionId, setSavedTransactionId] = useState<string | null>(transaction?.id || null);
  const options = useTransactionOptions(type);

  const open = controlledOpen !== undefined ? controlledOpen : internalOpen;
  const setOpen = (value: boolean) => {
    if (controlledOnOpenChange) controlledOnOpenChange(value);
    else setInternalOpen(value);
  };

  const form = useForm<z.infer<ReturnType<typeof createTransactionSchema>>>({
    resolver: zodResolver(createTransactionSchema(type)),
    defaultValues: {
      description: transaction?.description || "",
      category: transaction?.category || "",
      amount: transaction?.amount || 0,
      date: transaction?.date || new Date().toISOString().split("T")[0],
      provider: transaction?.provider || "",
      account: transaction?.account || "",
      
    },
  });

  const isEditing = Boolean(transaction?.id);
  const { attachments, upload, isUploading, deleteAttachment, isDeleting, getFileUrl } = useAttachments(savedTransactionId || undefined, type);

  useEffect(() => {
    if (transaction) {
      form.reset({
        description: transaction.description,
        category: transaction.category,
        amount: transaction.amount,
        date: transaction.date,
        provider: transaction.provider || "",
        account: transaction.account || "",
        
      });
      setSavedTransactionId(transaction.id || null);
    } else {
      form.reset({ description: "", category: "", amount: 0, date: new Date().toISOString().split("T")[0], provider: "", account: "" });
      setSavedTransactionId(null);
    }
  }, [transaction, type, form]);

  const handleSubmit = async (values: z.infer<ReturnType<typeof createTransactionSchema>>) => {
    try {
      const ctx = await getHouseholdContext();

      if (type === "income") {
        const data = {
          description: values.description,
          category: values.category,
          amount: values.amount,
          date: values.date,
          provider: values.provider || "",
          account: values.account || "",
        };

        if (transaction?.id) {
          const { error } = await supabase.from("incomes").update(data).eq("id", transaction.id);
          if (error) throw error;
          toast({ title: "Receita atualizada com sucesso" });
        } else {
          const { data: newIncome, error } = await supabase.from("incomes").insert([{ ...data, user_id: ctx.userId, household_id: ctx.householdId, created_by_name: ctx.displayName } as any]).select().single();
          if (error) throw error;
          setSavedTransactionId(newIncome.id);
          toast({ title: "Receita criada com sucesso" });
        }
        queryClient.invalidateQueries({ queryKey: ["incomes"] });
      } else {
        const data = {
          description: values.description,
          category: values.category,
          amount: values.amount,
          date: values.date,
          origin: "",
          type: "Despesa",
        };

        if (transaction?.id) {
          const { error } = await supabase.from("expenses").update(data).eq("id", transaction.id);
          if (error) throw error;
          toast({ title: "Despesa atualizada com sucesso" });
        } else {
          const { data: newExpense, error } = await supabase.from("expenses").insert([{ ...data, user_id: ctx.userId, household_id: ctx.householdId, created_by_name: ctx.displayName } as any]).select().single();
          if (error) throw error;
          setSavedTransactionId(newExpense.id);
          toast({ title: "Despesa criada com sucesso" });
        }
        queryClient.invalidateQueries({ queryKey: ["expenses"] });
      }

      if (!isEditing) return;
      setOpen(false);
      onClose?.();
    } catch (error) {
      console.error("Error saving transaction:", error);
      toast({ title: "Erro ao salvar", description: error instanceof Error ? error.message : "Erro desconhecido", variant: "destructive" });
    }
  };

  const handleFileUpload = (file: File) => {
    if (savedTransactionId) {
      upload({ file, transactionId: savedTransactionId, transactionType: type });
    } else {
      toast({ title: "Salve a transação primeiro", description: "Você precisa salvar a transação antes de adicionar comprovantes", variant: "destructive" });
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto" aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>{isEditing ? "Editar" : "Adicionar"} {type === "income" ? "Receita" : "Despesa"}</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
            <FormField control={form.control} name="description" render={({ field }) => (
              <FormItem><FormLabel>Descrição *</FormLabel><FormControl><TransactionCombobox value={field.value} onValueChange={field.onChange} options={options.descriptions} placeholder="Selecione ou crie uma descrição" label="descrição" /></FormControl><FormMessage /></FormItem>
            )} />
            <FormField control={form.control} name="category" render={({ field }) => (
              <FormItem><FormLabel>Categoria *</FormLabel><FormControl><TransactionCombobox value={field.value} onValueChange={field.onChange} options={options.categories} placeholder="Selecione ou crie uma categoria" label="categoria" /></FormControl><FormMessage /></FormItem>
            )} />
            <FormField control={form.control} name="amount" render={({ field }) => (
              <FormItem><FormLabel>Valor *</FormLabel><FormControl><Input type="number" step="0.01" {...field} onChange={(e) => field.onChange(parseFloat(e.target.value))} /></FormControl><FormMessage /></FormItem>
            )} />
            <FormField control={form.control} name="date" render={({ field }) => (
              <FormItem><FormLabel>Data *</FormLabel><FormControl><Input type="date" {...field} /></FormControl><FormMessage /></FormItem>
            )} />
            {type === "income" ? (
              <>
                <FormField control={form.control} name="provider" render={({ field }) => (
                  <FormItem><FormLabel>Fornecedor</FormLabel><FormControl><TransactionCombobox value={field.value || ""} onValueChange={field.onChange} options={options.providers} placeholder="Selecione ou crie um fornecedor" label="fornecedor" /></FormControl><FormMessage /></FormItem>
                )} />
                <FormField control={form.control} name="account" render={({ field }) => (
                  <FormItem><FormLabel>Conta *</FormLabel><FormControl><TransactionCombobox value={field.value || ""} onValueChange={field.onChange} options={options.accounts} placeholder="Selecione ou crie uma conta" label="conta" /></FormControl><FormMessage /></FormItem>
                )} />
              </>
            ) : null}
            {savedTransactionId && (
              <div className="space-y-3 pt-2 border-t">
                <AttachmentUpload onUpload={handleFileUpload} isUploading={isUploading} disabled={form.formState.isSubmitting} />
                <AttachmentList attachments={attachments} getFileUrl={getFileUrl} onDelete={deleteAttachment} isDeleting={isDeleting} />
              </div>
            )}
            <div className="flex gap-2 justify-end pt-4">
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
              <Button type="submit" disabled={form.formState.isSubmitting}>{form.formState.isSubmitting ? "Salvando..." : "Salvar"}</Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
};
