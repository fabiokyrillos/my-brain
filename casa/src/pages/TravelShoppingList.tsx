import { useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ChevronLeft, Plus, Check, Trash2, Package, MoreVertical, Pencil } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Progress } from '@/components/ui/progress';
import { Input } from '@/components/ui/input';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useShoppingListItems, useAddListItem, useToggleListItem, useDeleteListItem, type ShoppingList, type ShoppingListItem } from '@/hooks/travel/useShoppingList';
import { useShoppingItems } from '@/hooks/travel/useShopping';
import { AddListItemDialog } from '@/components/travel/shopping/AddListItemDialog';
import { EditListItemDialog } from '@/components/travel/shopping/EditListItemDialog';

export default function TravelShoppingListPage() {
  const { id } = useParams<{ id: string }>();
  const [showAddItem, setShowAddItem] = useState(false);
  const [quickAddName, setQuickAddName] = useState('');
  const [itemToDelete, setItemToDelete] = useState<string | null>(null);
  const [itemToEdit, setItemToEdit] = useState<ShoppingListItem | null>(null);

  const { data: list, isLoading: loadingList } = useQuery({
    queryKey: ['travel-shopping-list', id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('travel_shopping_lists')
        .select('*, destination:destinations(id, name, country:countries(flag_emoji))')
        .eq('id', id).single();
      if (error) throw error;
      return data as ShoppingList;
    },
    enabled: !!id,
  });

  const { data: items, isLoading: loadingItems } = useShoppingListItems(id || '');
  const { data: shoppingItems } = useShoppingItems();
  const addItem = useAddListItem();
  const toggleItem = useToggleListItem();
  const deleteItem = useDeleteListItem();

  const checkedCount = items?.filter(i => i.is_checked).length || 0;
  const totalCount = items?.length || 0;
  const progress = totalCount > 0 ? (checkedCount / totalCount) * 100 : 0;

  const handleQuickAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickAddName.trim() || !id) return;
    await addItem.mutateAsync({ shopping_list_id: id, custom_name: quickAddName.trim() });
    setQuickAddName('');
  };

  const handleToggle = (itemId: string, currentState: boolean) => {
    if (!id) return;
    toggleItem.mutate({ id: itemId, is_checked: !currentState, listId: id });
  };

  const handleDelete = (itemId: string) => {
    if (!id) return;
    deleteItem.mutate({ id: itemId, listId: id });
    setItemToDelete(null);
  };

  if (loadingList) return <div className="flex-1 p-4 md:p-6 space-y-4"><Skeleton className="h-8 w-48" /><Skeleton className="h-64" /></div>;

  if (!list) return (
    <div className="flex-1 p-4 md:p-6 text-center py-12">
      <p className="text-muted-foreground">Lista não encontrada</p>
      <Link to="/viagens/compras"><Button variant="link">Voltar para Compras</Button></Link>
    </div>
  );

  return (
    <div className="flex-1 p-4 md:p-6 pb-24 md:pb-6 overflow-x-hidden overflow-y-auto">
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="flex items-start gap-4">
          <Link to="/viagens/compras"><Button variant="ghost" size="icon"><ChevronLeft className="h-5 w-5" /></Button></Link>
          <div className="flex-1">
            <h1 className="text-2xl font-bold text-foreground">{list.name}</h1>
            {list.destination && <p className="text-muted-foreground text-sm mt-1">{list.destination.country?.flag_emoji} {list.destination.name}</p>}
            {list.description && <p className="text-muted-foreground text-sm mt-1">{list.description}</p>}
          </div>
          <Button variant="outline" size="icon" onClick={() => setShowAddItem(true)} title="Adicionar item completo"><Plus className="h-4 w-4" /></Button>
        </div>

        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium">Progresso</span>
              <span className="text-sm text-muted-foreground">{checkedCount} de {totalCount} itens</span>
            </div>
            <Progress value={progress} className="h-2" />
            {progress === 100 && totalCount > 0 && (
              <div className="flex items-center gap-2 mt-3 text-green-600"><Check className="h-5 w-5" /><span className="font-medium">Lista concluída! 🎉</span></div>
            )}
          </CardContent>
        </Card>

        <form onSubmit={handleQuickAdd} className="flex gap-2">
          <Input placeholder="Adicionar item rápido..." value={quickAddName} onChange={(e) => setQuickAddName(e.target.value)} className="flex-1" />
          <Button type="submit" disabled={!quickAddName.trim() || addItem.isPending}><Plus className="h-4 w-4" /></Button>
        </form>

        <Card>
          <CardHeader><CardTitle className="text-base">Itens da Lista</CardTitle></CardHeader>
          <CardContent>
            {loadingItems ? (
              <div className="space-y-3">{[1, 2, 3].map(i => <Skeleton key={i} className="h-14" />)}</div>
            ) : !items || items.length === 0 ? (
              <div className="text-center py-8">
                <Package className="h-12 w-12 text-muted-foreground/50 mx-auto mb-4" />
                <p className="text-muted-foreground mb-4">Nenhum item na lista</p>
                <Button onClick={() => setShowAddItem(true)}><Plus className="h-4 w-4 mr-2" />Adicionar Primeiro Item</Button>
              </div>
            ) : (
              <div className="space-y-2">
                {items.map((item) => (
                  <div key={item.id} className={`flex items-center gap-3 p-3 rounded-lg border transition-colors ${item.is_checked ? 'bg-muted/50 border-muted' : 'bg-card border-border hover:bg-muted/30'}`}>
                    <Checkbox checked={item.is_checked} onCheckedChange={() => handleToggle(item.id, item.is_checked)} />
                    {item.shopping_item?.image_url ? (
                      <img src={item.shopping_item.image_url} alt="" className="w-10 h-10 rounded object-cover" />
                    ) : (
                      <div className="w-10 h-10 rounded bg-muted flex items-center justify-center"><Package className="h-5 w-5 text-muted-foreground/50" /></div>
                    )}
                    <div className="flex-1 min-w-0">
                      <p className={`font-medium truncate ${item.is_checked ? 'line-through text-muted-foreground' : ''}`}>{item.shopping_item?.product_name || item.custom_name}</p>
                      <div className="flex items-center gap-2 mt-0.5">
                        {item.quantity > 1 && <Badge variant="outline" className="text-xs">x{item.quantity}</Badge>}
                        {item.shopping_item?.category && <span className="text-xs text-muted-foreground">{item.shopping_item.category}</span>}
                        {item.notes && <span className="text-xs text-muted-foreground truncate">• {item.notes}</span>}
                      </div>
                    </div>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" className="h-8 w-8"><MoreVertical className="h-4 w-4" /></Button></DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => setItemToEdit(item)}><Pencil className="h-4 w-4 mr-2" />Editar</DropdownMenuItem>
                        <DropdownMenuItem className="text-destructive" onClick={() => setItemToDelete(item.id)}><Trash2 className="h-4 w-4 mr-2" />Remover</DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <AddListItemDialog open={showAddItem} onOpenChange={setShowAddItem} listId={id!} shoppingItems={shoppingItems || []} destinationId={list?.destination_id || undefined} />
        <EditListItemDialog open={!!itemToEdit} onOpenChange={(open) => !open && setItemToEdit(null)} item={itemToEdit} listId={id!} destinationId={list?.destination_id || undefined} />

        <AlertDialog open={!!itemToDelete} onOpenChange={() => setItemToDelete(null)}>
          <AlertDialogContent>
            <AlertDialogHeader><AlertDialogTitle>Remover item?</AlertDialogTitle><AlertDialogDescription>O item será removido da lista.</AlertDialogDescription></AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancelar</AlertDialogCancel>
              <AlertDialogAction onClick={() => itemToDelete && handleDelete(itemToDelete)} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Remover</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </div>
  );
}
