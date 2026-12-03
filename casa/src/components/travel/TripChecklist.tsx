import { useState, useMemo } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Plus, Trash2, Save, ClipboardList } from "lucide-react";
import { useTripChecklist, useTripChecklistTemplates, CHECKLIST_CATEGORIES } from "@/hooks/travel/useTripChecklist";
import TripChecklistTemplates, { DEFAULT_TEMPLATE_ITEMS, MIAMI_ORLANDO_TEMPLATE } from "./TripChecklistTemplates";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

interface TripChecklistProps {
  visitId: string;
}

const TripChecklist = ({ visitId }: TripChecklistProps) => {
  const { items, isLoading, otherTrips, addItem, toggleItem, deleteItem, addFromTemplate, importFromTrip } = useTripChecklist(visitId);
  const { templates, saveTemplate, deleteTemplate } = useTripChecklistTemplates();
  const [newTitle, setNewTitle] = useState("");
  const [newCategory, setNewCategory] = useState("Geral");
  const [templateName, setTemplateName] = useState("");
  const [showSaveTemplate, setShowSaveTemplate] = useState(false);

  const grouped = useMemo(() => {
    const groups: Record<string, typeof items> = {};
    for (const item of items) {
      if (!groups[item.category]) groups[item.category] = [];
      groups[item.category].push(item);
    }
    return groups;
  }, [items]);

  const progress = items.length > 0 ? (items.filter((i) => i.is_checked).length / items.length) * 100 : 0;
  const checkedCount = items.filter((i) => i.is_checked).length;

  const handleAdd = () => {
    if (!newTitle.trim()) return;
    addItem.mutate({ title: newTitle.trim(), category: newCategory });
    setNewTitle("");
  };

  const handleSaveAsTemplate = () => {
    if (!templateName.trim() || items.length === 0) return;
    saveTemplate.mutate({
      name: templateName.trim(),
      items: items.map((i) => ({ title: i.title, category: i.category })),
    });
    setTemplateName("");
    setShowSaveTemplate(false);
    toast.success("Template salvo!");
  };

  if (isLoading) return null;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold flex items-center gap-2">
          <ClipboardList className="h-4 w-4 text-primary" />
          Checklist de Preparação
        </h3>
        <div className="flex gap-2">
          {items.length > 0 && (
            <Button variant="ghost" size="sm" onClick={() => setShowSaveTemplate(true)}>
              <Save className="h-3.5 w-3.5 mr-1" /> Salvar template
            </Button>
          )}
          <TripChecklistTemplates
            templates={templates}
            otherTrips={otherTrips}
            onApplyDefault={() => {
              addFromTemplate.mutate(DEFAULT_TEMPLATE_ITEMS);
              toast.success("Template padrão aplicado!");
            }}
            onApplyMiamiOrlando={() => {
              addFromTemplate.mutate(MIAMI_ORLANDO_TEMPLATE);
              toast.success("Template Miami & Orlando aplicado!");
            }}
            onApplyTemplate={(templateItems) => {
              addFromTemplate.mutate(templateItems);
              toast.success("Template aplicado!");
            }}
            onImportFromTrip={(sourceVisitId) => {
              importFromTrip.mutate(sourceVisitId, {
                onSuccess: () => toast.success("Checklist importado!"),
                onError: () => toast.error("Erro ao importar checklist"),
              });
            }}
            onDeleteTemplate={(id) => deleteTemplate.mutate(id)}
          />
        </div>
      </div>

      {/* Progress */}
      {items.length > 0 && (
        <div className="space-y-1">
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>{checkedCount}/{items.length} itens</span>
            <span>{Math.round(progress)}%</span>
          </div>
          <Progress value={progress} className="h-2" />
        </div>
      )}

      {/* Add item */}
      <div className="flex gap-2">
        <Input
          placeholder="Novo item..."
          value={newTitle}
          onChange={(e) => setNewTitle(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleAdd()}
          className="flex-1"
        />
        <Select value={newCategory} onValueChange={setNewCategory}>
          <SelectTrigger className="w-[130px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {CHECKLIST_CATEGORIES.map((c) => (
              <SelectItem key={c} value={c}>{c}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button size="icon" onClick={handleAdd} disabled={!newTitle.trim()}>
          <Plus className="h-4 w-4" />
        </Button>
      </div>

      {/* Items by category */}
      {items.length === 0 ? (
        <Card>
          <CardContent className="py-8 text-center">
            <p className="text-sm text-muted-foreground">Nenhum item ainda. Adicione manualmente ou use um template.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {Object.entries(grouped).map(([cat, catItems]) => (
            <Card key={cat}>
              <CardContent className="p-3">
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-sm font-medium">{cat}</span>
                  <Badge variant="secondary" className="text-xs">
                    {catItems.filter((i) => i.is_checked).length}/{catItems.length}
                  </Badge>
                </div>
                <div className="space-y-1">
                  {catItems.map((item) => (
                    <div
                      key={item.id}
                      className={cn(
                        "flex items-center gap-3 py-1.5 px-2 rounded-md group",
                        item.is_checked && "opacity-50"
                      )}
                    >
                      <Checkbox
                        checked={item.is_checked}
                        onCheckedChange={(checked) =>
                          toggleItem.mutate({ id: item.id, is_checked: !!checked })
                        }
                      />
                      <span className={cn("text-sm flex-1", item.is_checked && "line-through")}>
                        {item.title}
                      </span>
                      {item.checked_by_name && (
                        <span className="text-xs text-muted-foreground">✓ {item.checked_by_name}</span>
                      )}
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-6 w-6 opacity-0 group-hover:opacity-100"
                        onClick={() => deleteItem.mutate(item.id)}
                      >
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Save as template dialog */}
      <Dialog open={showSaveTemplate} onOpenChange={setShowSaveTemplate}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Salvar como Template</DialogTitle>
          </DialogHeader>
          <Input
            placeholder="Nome do template..."
            value={templateName}
            onChange={(e) => setTemplateName(e.target.value)}
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowSaveTemplate(false)}>Cancelar</Button>
            <Button onClick={handleSaveAsTemplate} disabled={!templateName.trim()}>Salvar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default TripChecklist;
