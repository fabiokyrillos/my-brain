import { useState, useMemo } from "react";
import { ShoppingCart, Plus, Check, Copy, Trash2, ChevronDown, ChevronRight, AlertTriangle, Package, Pencil, Eye, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Label } from "@/components/ui/label";
import { useShoppingLists, SHOPPING_CATEGORIES, ShoppingListItem, ShoppingList as ShoppingListType } from "@/hooks/useShoppingLists";
import { cn } from "@/lib/utils";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

// Sub-component for viewing a completed list's items
const HistoryListView = ({ list, onClose, useListItems }: {
  list: ShoppingListType;
  onClose: () => void;
  useListItems: (id: string | null) => ReturnType<ReturnType<typeof useShoppingLists>["useListItems"]>;
}) => {
  const { data: historyItems = [], isLoading } = useListItems(list.id);

  const grouped = useMemo(() => {
    const groups: Record<string, ShoppingListItem[]> = {};
    for (const item of historyItems) {
      if (!groups[item.category]) groups[item.category] = [];
      groups[item.category].push(item);
    }
    return groups;
  }, [historyItems]);

  const total = historyItems.reduce((s, i) => s + (i.estimated_price || 0), 0);
  const checked = historyItems.filter((i) => i.is_checked).length;

  return (
    <DialogContent className="max-h-[80vh] overflow-y-auto">
      <DialogHeader>
        <DialogTitle>{list.name}</DialogTitle>
        <DialogDescription>
          {list.completed_at
            ? `Finalizada em ${format(new Date(list.completed_at), "dd/MM/yyyy", { locale: ptBR })}`
            : format(new Date(list.created_at), "dd/MM/yyyy", { locale: ptBR })}
          {" · "}{checked}/{historyItems.length} comprados · R$ {total.toFixed(2)}
        </DialogDescription>
      </DialogHeader>
      {isLoading ? (
        <p className="text-muted-foreground text-sm py-4">Carregando...</p>
      ) : (
        <div className="space-y-3">
          {Object.entries(grouped).map(([cat, catItems]) => (
            <div key={cat}>
              <p className="text-sm font-medium text-foreground mb-1">{cat}</p>
              {catItems.map((item) => (
                <div key={item.id} className="flex items-center gap-2 py-1 px-2 text-sm">
                  <Checkbox checked={item.is_checked} disabled className="pointer-events-none" />
                  <span className={cn("text-foreground", item.is_checked && "line-through opacity-50")}>
                    {item.name}
                  </span>
                  {item.quantity && <span className="text-xs text-muted-foreground">({item.quantity})</span>}
                  {item.estimated_price && (
                    <span className="text-xs text-muted-foreground ml-auto">R$ {item.estimated_price.toFixed(2)}</span>
                  )}
                </div>
              ))}
            </div>
          ))}
        </div>
      )}
      <DialogFooter>
        <Button variant="outline" onClick={onClose}>Fechar</Button>
      </DialogFooter>
    </DialogContent>
  );
};

const ShoppingList = () => {
  const {
    activeList, completedLists, items, isLoading, suggestions,
    createList, updateList, completeList, deleteList, addItem, updateItem, toggleItem, deleteItem, copyList, useListItems,
  } = useShoppingLists();

  const [showAddItem, setShowAddItem] = useState(false);
  const [showNewList, setShowNewList] = useState(false);
  const [showEditList, setShowEditList] = useState(false);
  const [editingItem, setEditingItem] = useState<ShoppingListItem | null>(null);
  const [viewingList, setViewingList] = useState<ShoppingListType | null>(null);
  const [collapsedCategories, setCollapsedCategories] = useState<Set<string>>(new Set());

  // Form state
  const [itemName, setItemName] = useState("");
  const [itemCategory, setItemCategory] = useState("Outros");
  const [itemQuantity, setItemQuantity] = useState("");
  const [itemPrice, setItemPrice] = useState("");
  const [itemConsumption, setItemConsumption] = useState("");

  const [newListName, setNewListName] = useState("");
  const [editListName, setEditListName] = useState("");

  const groupedItems = useMemo(() => {
    const groups: Record<string, ShoppingListItem[]> = {};
    for (const item of items) {
      if (!groups[item.category]) groups[item.category] = [];
      groups[item.category].push(item);
    }
    return groups;
  }, [items]);

  const checkedCount = items.filter((i) => i.is_checked).length;
  const totalEstimated = items.reduce((sum, i) => sum + (i.estimated_price || 0), 0);
  const progress = items.length > 0 ? (checkedCount / items.length) * 100 : 0;

  const toggleCategory = (cat: string) => {
    setCollapsedCategories((prev) => {
      const next = new Set(prev);
      if (next.has(cat)) next.delete(cat);
      else next.add(cat);
      return next;
    });
  };

  const resetItemForm = () => {
    setItemName("");
    setItemCategory("Outros");
    setItemQuantity("");
    setItemPrice("");
    setItemConsumption("");
  };

  const handleAddItem = () => {
    if (!itemName.trim() || !activeList) return;
    addItem.mutate({
      list_id: activeList.id,
      name: itemName.trim(),
      category: itemCategory,
      quantity: itemQuantity || undefined,
      estimated_price: itemPrice ? parseFloat(itemPrice) : undefined,
      consumption_days: itemConsumption ? parseInt(itemConsumption) : undefined,
    });
    resetItemForm();
    setShowAddItem(false);
  };

  const handleEditItem = () => {
    if (!editingItem || !itemName.trim()) return;
    updateItem.mutate({
      id: editingItem.id,
      name: itemName.trim(),
      category: itemCategory,
      quantity: itemQuantity || null,
      estimated_price: itemPrice ? parseFloat(itemPrice) : null,
      consumption_days: itemConsumption ? parseInt(itemConsumption) : null,
    });
    resetItemForm();
    setEditingItem(null);
  };

  const openEditItem = (item: ShoppingListItem) => {
    setItemName(item.name);
    setItemCategory(item.category);
    setItemQuantity(item.quantity || "");
    setItemPrice(item.estimated_price?.toString() || "");
    setItemConsumption(item.consumption_days?.toString() || "");
    setEditingItem(item);
  };

  const handleCreateList = () => {
    if (!newListName.trim()) return;
    createList.mutate(newListName.trim());
    setNewListName("");
    setShowNewList(false);
  };

  const handleEditList = () => {
    if (!editListName.trim() || !activeList) return;
    updateList.mutate({ id: activeList.id, name: editListName.trim() });
    setEditListName("");
    setShowEditList(false);
  };

  const handleAddSuggestions = () => {
    if (!activeList) return;
    for (const s of suggestions) {
      addItem.mutate({
        list_id: activeList.id,
        name: s.name,
        category: s.category,
        quantity: s.quantity || undefined,
        estimated_price: s.estimated_price || undefined,
        consumption_days: s.consumption_days || undefined,
      });
    }
  };

  if (isLoading) {
    return (
      <main className="flex-1 p-4 md:p-8 pb-24 md:pb-8">
        <p className="text-muted-foreground">Carregando...</p>
      </main>
    );
  }

  return (
    <main className="flex-1 p-4 md:p-8 pb-24 md:pb-8 max-w-4xl">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-2">
          <ShoppingCart className="h-6 w-6 text-primary" />
          <h1 className="text-2xl font-bold text-foreground">Lista de Compras</h1>
        </div>
      </div>

      <Tabs defaultValue="active" className="space-y-4">
        <TabsList>
          <TabsTrigger value="active">Lista Ativa</TabsTrigger>
          <TabsTrigger value="restock">
            Reposição
            {suggestions.length > 0 && (
              <Badge variant="destructive" className="ml-1.5 h-5 min-w-5 text-xs px-1">
                {suggestions.length}
              </Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="history">Histórico</TabsTrigger>
        </TabsList>

        {/* ===== ACTIVE LIST TAB ===== */}
        <TabsContent value="active" className="space-y-4">
          {!activeList ? (
            <Card>
              <CardContent className="flex flex-col items-center gap-4 py-12">
                <Package className="h-12 w-12 text-muted-foreground" />
                <p className="text-muted-foreground">Nenhuma lista ativa</p>
                <Button onClick={() => setShowNewList(true)}>
                  <Plus className="h-4 w-4 mr-1" /> Nova Lista
                </Button>
              </CardContent>
            </Card>
          ) : (
            <>
              {/* Summary cards */}
              {/* Total cost estimate banner */}
              <Card className="border-primary/30 bg-primary/5">
                <CardContent className="flex items-center justify-between py-3 px-4">
                  <div>
                    <p className="text-xs text-muted-foreground">Custo estimado total</p>
                    <p className="text-xl font-bold text-foreground">R$ {totalEstimated.toFixed(2)}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-muted-foreground">Progresso</p>
                    <p className="text-sm font-semibold text-primary">{checkedCount}/{items.length} itens</p>
                  </div>
                </CardContent>
              </Card>

              {/* Progress */}
              <div className="space-y-1">
                <div className="flex justify-between text-sm text-muted-foreground">
                  <button
                    className="flex items-center gap-1 hover:text-foreground transition-colors"
                    onClick={() => { setEditListName(activeList.name); setShowEditList(true); }}
                  >
                    <span>{activeList.name}</span>
                    <Pencil className="h-3 w-3" />
                  </button>
                  <span>{checkedCount}/{items.length}</span>
                </div>
                <Progress value={progress} className="h-2" />
              </div>

              {/* Suggestions banner */}
              {suggestions.length > 0 && (
                <Card className="border-destructive/30 bg-destructive/5">
                  <CardContent className="flex items-center justify-between py-3 px-4">
                    <div className="flex items-center gap-2 text-sm">
                      <AlertTriangle className="h-4 w-4 text-destructive" />
                      <span className="text-foreground">{suggestions.length} item(ns) precisam reposição</span>
                    </div>
                    <Button size="sm" variant="outline" onClick={handleAddSuggestions}>
                      Adicionar todos
                    </Button>
                  </CardContent>
                </Card>
              )}

              {/* Items by category */}
              <div className="space-y-2">
                {Object.entries(groupedItems).map(([category, catItems]) => {
                  const isCollapsed = collapsedCategories.has(category);
                  const catChecked = catItems.filter((i) => i.is_checked).length;
                  return (
                    <Card key={category}>
                      <button
                        className="w-full flex items-center justify-between px-4 py-3 text-left"
                        onClick={() => toggleCategory(category)}
                      >
                        <div className="flex items-center gap-2">
                          {isCollapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                          <span className="font-medium text-foreground">{SHOPPING_CATEGORIES.find(c => c.name === category)?.emoji || '📦'} {category}</span>
                          <Badge variant="secondary" className="text-xs">{catChecked}/{catItems.length}</Badge>
                        </div>
                      </button>
                      {!isCollapsed && (
                        <CardContent className="pt-0 pb-2 px-4 space-y-1">
                          {catItems.map((item) => (
                            <div
                              key={item.id}
                              className={cn(
                                "flex items-center gap-3 py-2 px-2 rounded-md group transition-colors",
                                item.is_checked && "opacity-50"
                              )}
                            >
                              <Checkbox
                                checked={item.is_checked}
                                onCheckedChange={(checked) =>
                                  toggleItem.mutate({ id: item.id, is_checked: !!checked })
                                }
                              />
                              <div className="flex-1 min-w-0">
                                <span className={cn("text-sm text-foreground", item.is_checked && "line-through")}>
                                  {item.name}
                                </span>
                                {item.quantity && (
                                  <span className="text-xs text-muted-foreground ml-2">({item.quantity})</span>
                                )}
                                {item.consumption_days && !item.is_checked && (
                                  <Badge variant="outline" className="ml-2 text-xs">
                                    {item.consumption_days}d
                                  </Badge>
                                )}
                                {item.created_by_name && !item.is_checked && (
                                  <span className="text-xs text-muted-foreground/70 ml-2">· {item.created_by_name}</span>
                                )}
                                {item.is_checked && item.checked_by_name && (
                                  <span className="text-xs text-muted-foreground/70 ml-2">✓ {item.checked_by_name}</span>
                                )}
                              </div>
                              {item.estimated_price && (
                                <span className="text-xs text-muted-foreground whitespace-nowrap">
                                  R$ {item.estimated_price.toFixed(2)}
                                </span>
                              )}
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7 opacity-0 group-hover:opacity-100"
                                onClick={() => openEditItem(item)}
                              >
                                <Pencil className="h-3 w-3" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7 opacity-0 group-hover:opacity-100"
                                onClick={() => deleteItem.mutate(item.id)}
                              >
                                <Trash2 className="h-3 w-3" />
                              </Button>
                            </div>
                          ))}
                        </CardContent>
                      )}
                    </Card>
                  );
                })}
              </div>

              {/* Action buttons */}
              <div className="flex gap-2">
                <Button onClick={() => { resetItemForm(); setShowAddItem(true); }} className="flex-1">
                  <Plus className="h-4 w-4 mr-1" /> Adicionar Item
                </Button>
                <Button
                  variant="outline"
                  onClick={() => completeList.mutate(activeList.id)}
                  disabled={completeList.isPending}
                >
                  <Check className="h-4 w-4 mr-1" /> Finalizar
                </Button>
              </div>
            </>
          )}
        </TabsContent>

        {/* ===== RESTOCK TAB ===== */}
        <TabsContent value="restock" className="space-y-4">
          {suggestions.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center">
                <RefreshCw className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
                <p className="text-muted-foreground">Nenhum item precisa de reposição no momento</p>
                <p className="text-xs text-muted-foreground mt-1">
                  Itens com tempo de consumo definido aparecerão aqui quando estiverem perto de acabar
                </p>
              </CardContent>
            </Card>
          ) : (
            <>
              <p className="text-sm text-muted-foreground">
                Itens cujo prazo de consumo estimado já expirou ou está próximo (3 dias):
              </p>
              {activeList && (
                <Button variant="outline" size="sm" onClick={handleAddSuggestions}>
                  <Plus className="h-3 w-3 mr-1" /> Adicionar todos à lista ativa
                </Button>
              )}
              <div className="space-y-2">
                {suggestions.map((s) => {
                  const purchasedDate = new Date(s.purchased_at!);
                  const expiryDate = new Date(purchasedDate.getTime() + s.consumption_days! * 86400000);
                  const daysLeft = Math.ceil((expiryDate.getTime() - Date.now()) / 86400000);
                  return (
                    <Card key={s.id}>
                      <CardContent className="flex items-center justify-between py-3 px-4">
                        <div>
                          <p className="text-sm font-medium text-foreground">{s.name}</p>
                          <p className="text-xs text-muted-foreground">{s.category} · {s.quantity || "sem qtd"}</p>
                        </div>
                        <Badge variant={daysLeft <= 0 ? "destructive" : "secondary"}>
                          {daysLeft <= 0 ? "Expirado" : `${daysLeft}d restantes`}
                        </Badge>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            </>
          )}
        </TabsContent>

        {/* ===== HISTORY TAB ===== */}
        <TabsContent value="history" className="space-y-3">
          {completedLists.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center text-muted-foreground">
                Nenhuma lista finalizada ainda
              </CardContent>
            </Card>
          ) : (
            completedLists.map((list) => (
              <Card key={list.id}>
                <CardContent className="flex items-center justify-between py-4 px-4">
                  <div>
                    <p className="font-medium text-foreground">{list.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {list.completed_at
                        ? format(new Date(list.completed_at), "dd/MM/yyyy", { locale: ptBR })
                        : format(new Date(list.created_at), "dd/MM/yyyy", { locale: ptBR })}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <Button size="sm" variant="outline" onClick={() => setViewingList(list)}>
                      <Eye className="h-3 w-3 mr-1" /> Ver
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        copyList.mutate({
                          sourceListId: list.id,
                          newName: `${list.name} (cópia)`,
                        })
                      }
                      disabled={!!activeList || copyList.isPending}
                    >
                      <Copy className="h-3 w-3 mr-1" /> Duplicar
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => deleteList.mutate(list.id)}
                    >
                      <Trash2 className="h-3 w-3" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </TabsContent>
      </Tabs>

      {/* ===== ADD/EDIT ITEM DIALOG ===== */}
      <Dialog
        open={showAddItem || !!editingItem}
        onOpenChange={(open) => {
          if (!open) { setShowAddItem(false); setEditingItem(null); resetItemForm(); }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingItem ? "Editar Item" : "Adicionar Item"}</DialogTitle>
            <DialogDescription>Preencha os dados do item</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Nome *</Label>
              <Input value={itemName} onChange={(e) => setItemName(e.target.value)} placeholder="Ex: Tomate" />
            </div>
            <div>
              <Label>Categoria</Label>
              <div className="flex flex-wrap gap-2 mt-1.5">
                {SHOPPING_CATEGORIES.map((c) => (
                  <button
                    key={c.name}
                    type="button"
                    onClick={() => setItemCategory(c.name)}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium transition-all cursor-pointer hover:scale-105",
                      itemCategory === c.name
                        ? "bg-primary text-primary-foreground ring-2 ring-primary ring-offset-2 ring-offset-background"
                        : "bg-muted text-muted-foreground hover:bg-muted/80"
                    )}
                  >
                    <span>{c.emoji}</span>
                    <span>{c.name}</span>
                  </button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Quantidade</Label>
                <Input value={itemQuantity} onChange={(e) => setItemQuantity(e.target.value)} placeholder="Ex: 2kg" />
              </div>
              <div>
                <Label>Preço estimado</Label>
                <Input type="number" step="0.01" value={itemPrice} onChange={(e) => setItemPrice(e.target.value)} placeholder="R$" />
              </div>
            </div>
            <div>
              <Label>Tempo de consumo (dias)</Label>
              <Input type="number" value={itemConsumption} onChange={(e) => setItemConsumption(e.target.value)} placeholder="Ex: 7" />
              <p className="text-xs text-muted-foreground mt-1">Para sugestão automática de recompra</p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setShowAddItem(false); setEditingItem(null); resetItemForm(); }}>
              Cancelar
            </Button>
            <Button
              onClick={editingItem ? handleEditItem : handleAddItem}
              disabled={!itemName.trim()}
            >
              {editingItem ? "Salvar" : "Adicionar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ===== EDIT LIST NAME DIALOG ===== */}
      <Dialog open={showEditList} onOpenChange={setShowEditList}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Editar Lista</DialogTitle>
            <DialogDescription>Altere o nome da lista</DialogDescription>
          </DialogHeader>
          <div>
            <Label>Nome da lista</Label>
            <Input value={editListName} onChange={(e) => setEditListName(e.target.value)} />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowEditList(false)}>Cancelar</Button>
            <Button onClick={handleEditList} disabled={!editListName.trim()}>Salvar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ===== NEW LIST DIALOG ===== */}
      <Dialog open={showNewList} onOpenChange={setShowNewList}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Nova Lista de Compras</DialogTitle>
            <DialogDescription>Dê um nome para sua lista</DialogDescription>
          </DialogHeader>
          <div>
            <Label>Nome da lista</Label>
            <Input
              value={newListName}
              onChange={(e) => setNewListName(e.target.value)}
              placeholder={`Compras ${format(new Date(), "dd/MM")}`}
            />
          </div>
          {suggestions.length > 0 && (
            <div className="rounded-md border p-3 space-y-1">
              <p className="text-sm font-medium flex items-center gap-1">
                <AlertTriangle className="h-3 w-3 text-destructive" />
                Itens para reposição ({suggestions.length})
              </p>
              {suggestions.map((s) => (
                <p key={s.id} className="text-xs text-muted-foreground">
                  • {s.name} ({s.category})
                </p>
              ))}
              <p className="text-xs text-muted-foreground italic">
                Serão adicionados automaticamente à nova lista
              </p>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowNewList(false)}>Cancelar</Button>
            <Button onClick={() => {
              handleCreateList();
              if (suggestions.length > 0) {
                setTimeout(() => handleAddSuggestions(), 500);
              }
            }} disabled={!newListName.trim()}>
              Criar Lista
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ===== VIEW HISTORY LIST DIALOG ===== */}
      <Dialog open={!!viewingList} onOpenChange={(open) => { if (!open) setViewingList(null); }}>
        {viewingList && (
          <HistoryListView list={viewingList} onClose={() => setViewingList(null)} useListItems={useListItems} />
        )}
      </Dialog>
    </main>
  );
};

export default ShoppingList;
