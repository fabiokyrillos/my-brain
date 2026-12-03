import { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Archive, ArchiveRestore, Trash2, CheckSquare, X, FolderPlus, MoreVertical, Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
  DropdownMenuSeparator, DropdownMenuLabel,
} from '@/components/ui/dropdown-menu';
import { DeleteConfirmDialog } from './DeleteConfirmDialog';
import {
  DEFAULT_GROUPS, getGroupMeta,
  useTipPhotoGroups, useCreateTipPhotoGroup, useDeleteTipPhotoGroup,
  useUpdateTipPhotos, useDeleteTipPhotos,
} from '@/hooks/travel/useTipPhotos';
import type { TipPhoto } from '@/types/travel';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

interface PhotoLike extends TipPhoto {
  tip_title?: string;
}

interface Props {
  photos: PhotoLike[];
  /** Show tip title beside each photo (used in destination gallery) */
  showTipTitle?: boolean;
}

const ARCHIVED_TAB = '__archived__';

export function PhotoGroupsManager({ photos, showTipTitle = false }: Props) {
  const { data: customGroups = [] } = useTipPhotoGroups();
  const createGroup = useCreateTipPhotoGroup();
  const deleteGroup = useDeleteTipPhotoGroup();
  const updatePhotos = useUpdateTipPhotos();
  const deletePhotos = useDeleteTipPhotos();

  const [activeGroup, setActiveGroup] = useState<string>('avaliando');
  const [selectionMode, setSelectionMode] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [newGroupOpen, setNewGroupOpen] = useState(false);
  const [newGroupName, setNewGroupName] = useState('');
  const [previewPhoto, setPreviewPhoto] = useState<PhotoLike | null>(null);

  const allGroups = useMemo(() => {
    const customMapped = customGroups.map(g => ({
      slug: g.slug, name: g.name, color: g.color, icon: g.icon || '📷', isCustom: true, id: g.id,
    }));
    return [
      ...DEFAULT_GROUPS.map(g => ({ ...g, isCustom: false, id: '' })),
      ...customMapped,
    ];
  }, [customGroups]);

  const grouped = useMemo(() => {
    const map = new Map<string, PhotoLike[]>();
    map.set(ARCHIVED_TAB, []);
    allGroups.forEach(g => map.set(g.slug, []));
    photos.forEach(p => {
      if (p.is_archived) {
        map.get(ARCHIVED_TAB)!.push(p);
        return;
      }
      const slug = p.photo_group || 'avaliando';
      if (!map.has(slug)) map.set(slug, []);
      map.get(slug)!.push(p);
    });
    return map;
  }, [photos, allGroups]);

  const currentPhotos = grouped.get(activeGroup) || [];
  const isArchivedView = activeGroup === ARCHIVED_TAB;

  const toggleSelect = (id: string) => {
    setSelected(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const exitSelection = () => { setSelectionMode(false); setSelected(new Set()); };

  const moveTo = async (groupSlug: string, ids: string[]) => {
    if (ids.length === 0) return;
    try {
      await updatePhotos.mutateAsync({
        photoIds: ids,
        changes: { photo_group: groupSlug, is_archived: false },
      });
      const meta = getGroupMeta(groupSlug, customGroups);
      toast.success(`${ids.length} foto(s) movida(s) para ${meta.name}`);
      exitSelection();
    } catch { toast.error('Erro ao mover fotos'); }
  };

  const archive = async (ids: string[], archived: boolean) => {
    if (ids.length === 0) return;
    try {
      await updatePhotos.mutateAsync({ photoIds: ids, changes: { is_archived: archived } });
      toast.success(archived ? `${ids.length} foto(s) arquivada(s)` : `${ids.length} foto(s) restaurada(s)`);
      exitSelection();
    } catch { toast.error('Erro ao atualizar fotos'); }
  };

  const handleDelete = async () => {
    const ids = Array.from(selected);
    try {
      await deletePhotos.mutateAsync(ids);
      toast.success(`${ids.length} foto(s) excluída(s)`);
      setConfirmDelete(false);
      exitSelection();
    } catch { toast.error('Erro ao excluir fotos'); }
  };

  const handleCreateGroup = async () => {
    const name = newGroupName.trim();
    if (!name) return;
    try {
      const grp = await createGroup.mutateAsync({ name });
      toast.success(`Grupo "${name}" criado`);
      setNewGroupName('');
      setNewGroupOpen(false);
      setActiveGroup(grp.slug);
    } catch { toast.error('Erro ao criar grupo'); }
  };

  const handleDeleteCustomGroup = async (id: string, slug: string) => {
    try {
      // Move photos in this group back to "avaliando"
      const photosInGroup = (grouped.get(slug) || []).map(p => p.id);
      if (photosInGroup.length > 0) {
        await updatePhotos.mutateAsync({ photoIds: photosInGroup, changes: { photo_group: 'avaliando' } });
      }
      await deleteGroup.mutateAsync(id);
      toast.success('Grupo excluído');
      setActiveGroup('avaliando');
    } catch { toast.error('Erro ao excluir grupo'); }
  };

  if (photos.length === 0) {
    return (
      <div className="text-center py-8 text-sm text-muted-foreground">
        Nenhuma foto disponível. Adicione fotos às dicas para organizá-las aqui.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* Header with selection toggle */}
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-foreground">Galeria de fotos</h3>
        <div className="flex gap-1.5">
          <Button
            variant={selectionMode ? 'default' : 'outline'}
            size="sm"
            onClick={() => selectionMode ? exitSelection() : setSelectionMode(true)}
            className="h-8 text-xs gap-1"
          >
            {selectionMode ? <><X className="h-3.5 w-3.5" />Cancelar</> : <><CheckSquare className="h-3.5 w-3.5" />Selecionar</>}
          </Button>
          <Button variant="outline" size="sm" onClick={() => setNewGroupOpen(true)} className="h-8 text-xs gap-1">
            <FolderPlus className="h-3.5 w-3.5" />Grupo
          </Button>
        </div>
      </div>

      {/* Tabs */}
      <Tabs value={activeGroup} onValueChange={(v) => { setActiveGroup(v); setSelected(new Set()); }}>
        <div className="overflow-x-auto -mx-1 px-1">
          <TabsList className="h-auto p-1 inline-flex w-auto min-w-full justify-start gap-1 flex-nowrap">
            {allGroups.map(g => {
              const count = grouped.get(g.slug)?.length || 0;
              return (
                <TabsTrigger
                  key={g.slug}
                  value={g.slug}
                  className="data-[state=active]:bg-background gap-1.5 text-xs h-8 px-2.5 whitespace-nowrap"
                >
                  <span>{g.icon}</span>
                  <span>{g.name}</span>
                  {count > 0 && (
                    <Badge variant="secondary" className="h-4 px-1 text-[10px]">{count}</Badge>
                  )}
                </TabsTrigger>
              );
            })}
            <TabsTrigger value={ARCHIVED_TAB} className="gap-1.5 text-xs h-8 px-2.5 whitespace-nowrap">
              <Archive className="h-3 w-3" />
              <span>Arquivadas</span>
              {(grouped.get(ARCHIVED_TAB)?.length || 0) > 0 && (
                <Badge variant="secondary" className="h-4 px-1 text-[10px]">{grouped.get(ARCHIVED_TAB)!.length}</Badge>
              )}
            </TabsTrigger>
          </TabsList>
        </div>

        {/* Custom group delete shortcut */}
        {(() => {
          const cust = customGroups.find(g => g.slug === activeGroup);
          if (!cust) return null;
          return (
            <div className="flex justify-end pt-2">
              <Button
                variant="ghost" size="sm"
                onClick={() => handleDeleteCustomGroup(cust.id, cust.slug)}
                className="h-7 text-xs text-destructive hover:text-destructive gap-1"
              >
                <Trash2 className="h-3 w-3" />Excluir grupo
              </Button>
            </div>
          );
        })()}

        <TabsContent value={activeGroup} className="mt-3">
          {currentPhotos.length === 0 ? (
            <div className="text-center py-6 text-sm text-muted-foreground border border-dashed border-border rounded-lg">
              Nenhuma foto neste grupo
            </div>
          ) : (
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
              {currentPhotos.map(photo => {
                const isSel = selected.has(photo.id);
                return (
                  <motion.div
                    key={photo.id}
                    layout
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.9 }}
                    className={cn(
                      'relative aspect-square rounded-lg overflow-hidden border-2 transition-all',
                      isSel ? 'border-primary ring-2 ring-primary/30' : 'border-transparent'
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        if (selectionMode) toggleSelect(photo.id);
                        else setPreviewPhoto(photo);
                      }}
                      className="w-full h-full block"
                    >
                      <img src={photo.url} alt="" className="w-full h-full object-cover" loading="lazy" />
                      {showTipTitle && photo.tip_title && !selectionMode && (
                        <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-black/70 to-transparent text-white text-[10px] px-1.5 py-1 truncate text-left">
                          {photo.tip_title}
                        </div>
                      )}
                      {isSel && (
                        <div className="absolute inset-0 bg-primary/20 flex items-center justify-center">
                          <div className="bg-primary text-primary-foreground rounded-full w-7 h-7 flex items-center justify-center">
                            <Check className="h-4 w-4" />
                          </div>
                        </div>
                      )}
                    </button>

                    {!selectionMode && (
                      <div className="absolute top-1 right-1">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <button
                              type="button"
                              className="bg-background/80 backdrop-blur rounded-full p-1 hover:bg-background"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <MoreVertical className="h-3.5 w-3.5 text-foreground" />
                            </button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
                            <DropdownMenuLabel className="text-xs">Mover para</DropdownMenuLabel>
                            {allGroups.filter(g => g.slug !== activeGroup).map(g => (
                              <DropdownMenuItem key={g.slug} onClick={() => moveTo(g.slug, [photo.id])}>
                                <span className="mr-2">{g.icon}</span>{g.name}
                              </DropdownMenuItem>
                            ))}
                            <DropdownMenuSeparator />
                            {photo.is_archived ? (
                              <DropdownMenuItem onClick={() => archive([photo.id], false)}>
                                <ArchiveRestore className="h-4 w-4 mr-2" />Restaurar
                              </DropdownMenuItem>
                            ) : (
                              <DropdownMenuItem onClick={() => archive([photo.id], true)}>
                                <Archive className="h-4 w-4 mr-2" />Arquivar
                              </DropdownMenuItem>
                            )}
                            <DropdownMenuItem
                              onClick={async () => {
                                try {
                                  await deletePhotos.mutateAsync([photo.id]);
                                  toast.success('Foto excluída');
                                } catch { toast.error('Erro ao excluir'); }
                              }}
                              className="text-destructive focus:text-destructive"
                            >
                              <Trash2 className="h-4 w-4 mr-2" />Excluir
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    )}
                  </motion.div>
                );
              })}
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* Floating bulk action bar */}
      <AnimatePresence>
        {selectionMode && selected.size > 0 && (
          <motion.div
            initial={{ y: 100, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 100, opacity: 0 }}
            className="fixed bottom-20 md:bottom-6 inset-x-3 md:left-1/2 md:-translate-x-1/2 md:inset-x-auto md:w-auto z-50"
          >
            <div className="bg-card border border-border rounded-xl shadow-xl p-2 flex items-center gap-2">
              <Badge className="ml-1">{selected.size}</Badge>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button size="sm" className="h-9 text-xs gap-1">Mover para</Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start">
                  {allGroups.map(g => (
                    <DropdownMenuItem key={g.slug} onClick={() => moveTo(g.slug, Array.from(selected))}>
                      <span className="mr-2">{g.icon}</span>{g.name}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
              {isArchivedView ? (
                <Button size="sm" variant="outline" className="h-9 text-xs gap-1"
                  onClick={() => archive(Array.from(selected), false)}>
                  <ArchiveRestore className="h-3.5 w-3.5" />Restaurar
                </Button>
              ) : (
                <Button size="sm" variant="outline" className="h-9 text-xs gap-1"
                  onClick={() => archive(Array.from(selected), true)}>
                  <Archive className="h-3.5 w-3.5" />Arquivar
                </Button>
              )}
              <Button size="sm" variant="outline" className="h-9 text-xs gap-1 text-destructive hover:text-destructive"
                onClick={() => setConfirmDelete(true)}>
                <Trash2 className="h-3.5 w-3.5" />Excluir
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* New group dialog */}
      <Dialog open={newGroupOpen} onOpenChange={setNewGroupOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader><DialogTitle>Novo grupo de fotos</DialogTitle></DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="grp-name">Nome do grupo</Label>
            <Input
              id="grp-name"
              value={newGroupName}
              onChange={e => setNewGroupName(e.target.value)}
              placeholder="Ex: Presentes, Para revisar..."
              onKeyDown={e => e.key === 'Enter' && handleCreateGroup()}
              autoFocus
            />
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setNewGroupOpen(false)}>Cancelar</Button>
            <Button onClick={handleCreateGroup} disabled={!newGroupName.trim() || createGroup.isPending}>
              Criar grupo
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Photo preview */}
      <Dialog open={!!previewPhoto} onOpenChange={(o) => !o && setPreviewPhoto(null)}>
        <DialogContent className="max-w-3xl p-2">
          {previewPhoto && (
            <div className="space-y-2">
              <img src={previewPhoto.url} alt="" className="w-full max-h-[75vh] object-contain rounded" />
              {previewPhoto.tip_title && (
                <p className="text-sm text-muted-foreground text-center">{previewPhoto.tip_title}</p>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      <DeleteConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title={`Excluir ${selected.size} foto(s)?`}
        description="Esta ação não pode ser desfeita."
        onConfirm={handleDelete}
        loading={deletePhotos.isPending}
      />
    </div>
  );
}
