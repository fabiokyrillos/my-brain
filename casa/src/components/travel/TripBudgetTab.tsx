import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Plus, Trash2, ChevronDown, DollarSign, TrendingUp } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import {
  useTripBudgetCategories,
  useCreateBudgetCategory,
  useDeleteBudgetCategory,
  useAddBudgetExpense,
  useDeleteBudgetExpense,
} from '@/hooks/travel/useTripBudget';

interface TripBudgetTabProps {
  visitId: string;
}

export default function TripBudgetTab({ visitId }: TripBudgetTabProps) {
  const { data: categories = [], isLoading } = useTripBudgetCategories(visitId);
  const createCategory = useCreateBudgetCategory();
  const deleteCategory = useDeleteBudgetCategory();
  const addExpense = useAddBudgetExpense();
  const deleteExpense = useDeleteBudgetExpense();

  const [newCatName, setNewCatName] = useState('');
  const [newCatAmount, setNewCatAmount] = useState('');
  const [expenseForms, setExpenseForms] = useState<Record<string, { desc: string; amount: string }>>({});

  const totalEstimated = categories.reduce((s, c) => s + Number(c.estimated_amount), 0);
  const totalSpent = categories.reduce((s, c) => s + (c.total_spent || 0), 0);
  const overallProgress = totalEstimated > 0 ? Math.min((totalSpent / totalEstimated) * 100, 100) : 0;

  const handleAddCategory = async () => {
    if (!newCatName.trim() || !newCatAmount) return;
    try {
      await createCategory.mutateAsync({ visit_id: visitId, name: newCatName.trim(), estimated_amount: parseFloat(newCatAmount) });
      setNewCatName(''); setNewCatAmount('');
      toast.success('Categoria adicionada');
    } catch { toast.error('Erro ao adicionar'); }
  };

  const handleAddExpense = async (categoryId: string) => {
    const form = expenseForms[categoryId];
    if (!form?.desc.trim() || !form?.amount) return;
    try {
      await addExpense.mutateAsync({
        category_id: categoryId,
        description: form.desc.trim(),
        amount: parseFloat(form.amount),
        visitId,
      });
      setExpenseForms(prev => ({ ...prev, [categoryId]: { desc: '', amount: '' } }));
      toast.success('Despesa registrada');
    } catch { toast.error('Erro ao registrar'); }
  };

  const fmt = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'USD' });

  if (isLoading) return <div className="py-8 text-center text-muted-foreground">Carregando...</div>;

  return (
    <div className="space-y-4 pt-4">
      {/* Summary */}
      <Card className="p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold text-foreground flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-primary" /> Resumo do Orçamento
          </h3>
          <Badge variant={totalSpent > totalEstimated ? 'destructive' : 'secondary'} className="text-xs">
            {fmt(totalSpent)} / {fmt(totalEstimated)}
          </Badge>
        </div>
        <Progress value={overallProgress} className={cn('h-2.5', totalSpent > totalEstimated && '[&>div]:bg-destructive')} />
        {totalEstimated > 0 && (
          <p className="text-xs text-muted-foreground">
            {totalSpent > totalEstimated
              ? `Estourado em ${fmt(totalSpent - totalEstimated)}`
              : `Restam ${fmt(totalEstimated - totalSpent)}`}
          </p>
        )}
      </Card>

      {/* Add category */}
      <div className="flex gap-2">
        <Input placeholder="Nova categoria (ex: Hospedagem)" value={newCatName} onChange={e => setNewCatName(e.target.value)} className="flex-1" />
        <Input type="number" placeholder="Estimativa" value={newCatAmount} onChange={e => setNewCatAmount(e.target.value)} className="w-28" />
        <Button size="icon" onClick={handleAddCategory} disabled={!newCatName.trim() || !newCatAmount || createCategory.isPending}>
          <Plus className="h-4 w-4" />
        </Button>
      </div>

      {/* Category list */}
      {categories.length === 0 ? (
        <div className="text-center py-8 text-muted-foreground">
          <DollarSign className="h-10 w-10 mx-auto mb-3 opacity-30" />
          <p>Adicione categorias de orçamento acima</p>
        </div>
      ) : (
        <div className="space-y-3">
          {categories.map(cat => {
            const progress = cat.estimated_amount > 0 ? Math.min(((cat.total_spent || 0) / cat.estimated_amount) * 100, 100) : 0;
            const over = (cat.total_spent || 0) > cat.estimated_amount;
            const form = expenseForms[cat.id] || { desc: '', amount: '' };

            return (
              <Collapsible key={cat.id}>
                <Card className="p-3">
                  <CollapsibleTrigger className="w-full">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <ChevronDown className="h-4 w-4 text-muted-foreground transition-transform [&[data-state=open]]:rotate-180" />
                        <span className="font-medium text-foreground">{cat.name}</span>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className={cn('text-sm font-medium', over ? 'text-destructive' : 'text-foreground')}>
                          {fmt(cat.total_spent || 0)} / {fmt(cat.estimated_amount)}
                        </span>
                        <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground hover:text-destructive"
                          onClick={(e) => { e.stopPropagation(); deleteCategory.mutate({ id: cat.id, visitId }); }}>
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                    <Progress value={progress} className={cn('h-1.5 mt-2', over && '[&>div]:bg-destructive')} />
                  </CollapsibleTrigger>
                  <CollapsibleContent className="pt-3 space-y-2">
                    {/* Expense list */}
                    {cat.expenses && cat.expenses.length > 0 && (
                      <div className="space-y-1 pl-6">
                        {cat.expenses.map(exp => (
                          <div key={exp.id} className="flex items-center justify-between text-sm group">
                            <span className="text-muted-foreground">{exp.description}</span>
                            <div className="flex items-center gap-2">
                              <span className="font-medium text-foreground">{fmt(exp.amount)}</span>
                              <Button variant="ghost" size="icon" className="h-6 w-6 opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-destructive"
                                onClick={() => deleteExpense.mutate({ id: exp.id, visitId })}>
                                <Trash2 className="h-3 w-3" />
                              </Button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                    {/* Add expense */}
                    <div className="flex gap-2 pl-6">
                      <Input placeholder="Descrição" value={form.desc}
                        onChange={e => setExpenseForms(prev => ({ ...prev, [cat.id]: { ...form, desc: e.target.value } }))}
                        className="flex-1 h-8 text-sm" />
                      <Input type="number" placeholder="Valor" value={form.amount}
                        onChange={e => setExpenseForms(prev => ({ ...prev, [cat.id]: { ...form, amount: e.target.value } }))}
                        className="w-24 h-8 text-sm" />
                      <Button size="sm" className="h-8" onClick={() => handleAddExpense(cat.id)}
                        disabled={!form.desc.trim() || !form.amount}>
                        <Plus className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </CollapsibleContent>
                </Card>
              </Collapsible>
            );
          })}
        </div>
      )}
    </div>
  );
}
