import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ClipboardList, Plus, Check, Trash2, MoreVertical, MapPin } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { useShoppingLists, useDeleteShoppingList } from '@/hooks/travel/useShoppingList';
import { CreateShoppingListDialog } from './CreateShoppingListDialog';

interface ShoppingListsTabProps {
  destinationId?: string;
}

export function ShoppingListsTab({ destinationId }: ShoppingListsTabProps) {
  const { data: lists, isLoading } = useShoppingLists(destinationId);
  const deleteList = useDeleteShoppingList();
  const [showCreate, setShowCreate] = useState(false);
  const [listToDelete, setListToDelete] = useState<string | null>(null);

  if (isLoading) return <div className="space-y-4"><Skeleton className="h-24" /><Skeleton className="h-24" /><Skeleton className="h-24" /></div>;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold flex items-center gap-2"><ClipboardList className="h-4 w-4" />Minhas Listas ({lists?.length || 0})</h3>
        <Button size="sm" onClick={() => setShowCreate(true)}><Plus className="h-4 w-4 mr-1" />Nova Lista</Button>
      </div>

      {!lists || lists.length === 0 ? (
        <div className="text-center py-12 bg-muted/30 rounded-xl border border-dashed border-border">
          <ClipboardList className="h-12 w-12 mx-auto mb-4 text-muted-foreground/50" />
          <h3 className="text-lg font-semibold mb-2">Nenhuma lista criada</h3>
          <p className="text-muted-foreground mb-4 text-sm">Crie listas para organizar suas compras durante a viagem</p>
          <Button onClick={() => setShowCreate(true)}><Plus className="h-4 w-4 mr-2" />Criar Lista</Button>
        </div>
      ) : (
        <div className="grid gap-3">
          {lists.map((list) => {
            const progress = list.items_count && list.items_count > 0 ? ((list.checked_count || 0) / list.items_count) * 100 : 0;
            const isComplete = progress === 100 && list.items_count! > 0;
            return (
              <Link key={list.id} to={`/viagens/compras/lista/${list.id}`}>
                <Card className={`hover:shadow-md transition-shadow cursor-pointer ${isComplete ? 'border-green-300 dark:border-green-800' : ''}`}>
                  <CardContent className="p-4">
                    <div className="flex items-start gap-3">
                      <div className={`p-2 rounded-full ${isComplete ? 'bg-green-100 dark:bg-green-900' : 'bg-muted'}`}>
                        {isComplete ? <Check className="h-5 w-5 text-green-600 dark:text-green-400" /> : <ClipboardList className="h-5 w-5 text-muted-foreground" />}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <h4 className="font-medium truncate">{list.name}</h4>
                          {isComplete && <Badge className="bg-green-600 hover:bg-green-700 text-xs">Concluída</Badge>}
                        </div>
                        {list.destination && <p className="text-sm text-muted-foreground flex items-center gap-1 mt-0.5"><MapPin className="h-3 w-3" />{list.destination.country?.flag_emoji} {list.destination.name}</p>}
                        {list.description && <p className="text-sm text-muted-foreground mt-1 truncate">{list.description}</p>}
                        <div className="mt-3">
                          <div className="flex items-center justify-between text-xs text-muted-foreground mb-1">
                            <span>{list.checked_count || 0} de {list.items_count || 0} itens</span>
                            <span>{Math.round(progress)}%</span>
                          </div>
                          <Progress value={progress} className="h-1.5" />
                        </div>
                      </div>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild onClick={(e) => e.preventDefault()}>
                          <Button variant="ghost" size="icon" className="h-8 w-8"><MoreVertical className="h-4 w-4" /></Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem className="text-destructive" onClick={(e) => { e.preventDefault(); setListToDelete(list.id); }}>
                            <Trash2 className="h-4 w-4 mr-2" />Excluir
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>
      )}

      <CreateShoppingListDialog open={showCreate} onOpenChange={setShowCreate} defaultDestinationId={destinationId} />

      <AlertDialog open={!!listToDelete} onOpenChange={() => setListToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader><AlertDialogTitle>Excluir lista?</AlertDialogTitle><AlertDialogDescription>A lista e todos os seus itens serão removidos permanentemente.</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={() => { if (listToDelete) { deleteList.mutate(listToDelete); setListToDelete(null); } }} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Excluir</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
