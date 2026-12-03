import { useState } from "react";
import { Target, Plus, Trash2, Check, X } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import { useSavingsGoals } from "@/hooks/useSavingsGoals";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

interface SavingsGoalsProps {
  currentDate: Date;
  balance: number;
}

export function SavingsGoals({ currentDate, balance }: SavingsGoalsProps) {
  const { goals, createGoal, updateGoal, deleteGoal } = useSavingsGoals(currentDate);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [targetAmount, setTargetAmount] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState("");

  const handleCreate = () => {
    if (!title || !targetAmount) return;
    createGoal.mutate(
      { title, target_amount: parseFloat(targetAmount) },
      {
        onSuccess: () => {
          toast.success("Meta criada!");
          setTitle("");
          setTargetAmount("");
          setDialogOpen(false);
        },
      }
    );
  };

  const handleUpdateCurrent = (id: string) => {
    if (!editValue) return;
    updateGoal.mutate(
      { id, current_amount: parseFloat(editValue) },
      { onSuccess: () => { setEditingId(null); setEditValue(""); } }
    );
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Target className="h-4 w-4 text-primary" />
            <CardTitle className="text-lg">Metas de Economia</CardTitle>
          </div>
          <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
            <DialogTrigger asChild>
              <Button variant="ghost" size="icon" className="h-8 w-8">
                <Plus className="h-4 w-4" />
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Nova Meta de Economia</DialogTitle>
              </DialogHeader>
              <div className="space-y-4 pt-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium">Título</label>
                  <Input
                    placeholder="Ex: Reserva de emergência"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">Valor da Meta</label>
                  <Input
                    type="number"
                    placeholder="R$ 0,00"
                    value={targetAmount}
                    onChange={(e) => setTargetAmount(e.target.value)}
                  />
                </div>
                <Button onClick={handleCreate} className="w-full" disabled={createGoal.isPending}>
                  Criar Meta
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {goals.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-4">
            Nenhuma meta definida para este mês
          </p>
        ) : (
          goals.map((goal) => {
            const pct = Math.min((goal.current_amount / goal.target_amount) * 100, 100);
            const reached = goal.current_amount >= goal.target_amount;

            return (
              <div key={goal.id} className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium">{goal.title}</span>
                  <div className="flex items-center gap-1">
                    {editingId === goal.id ? (
                      <>
                        <Input
                          type="number"
                          value={editValue}
                          onChange={(e) => setEditValue(e.target.value)}
                          className="w-24 h-7 text-xs"
                          placeholder="Atual"
                        />
                        <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => handleUpdateCurrent(goal.id)}>
                          <Check className="h-3 w-3" />
                        </Button>
                        <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => setEditingId(null)}>
                          <X className="h-3 w-3" />
                        </Button>
                      </>
                    ) : (
                      <>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 text-xs px-2"
                          onClick={() => {
                            setEditingId(goal.id);
                            setEditValue(goal.current_amount.toString());
                          }}
                        >
                          R$ {Number(goal.current_amount).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                        </Button>
                        <span className="text-xs text-muted-foreground">
                          / R$ {Number(goal.target_amount).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                        </span>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-6 w-6 text-destructive"
                          onClick={() => deleteGoal.mutate(goal.id)}
                        >
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      </>
                    )}
                  </div>
                </div>
                <Progress
                  value={pct}
                  className={cn("h-2", reached && "[&>div]:bg-[hsl(var(--success))]")}
                />
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>{Math.round(pct)}% alcançado</span>
                  {reached && <span className="text-success font-medium">✓ Meta atingida!</span>}
                </div>
              </div>
            );
          })
        )}
      </CardContent>
    </Card>
  );
}
