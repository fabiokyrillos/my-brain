import { useState } from 'react';
import { useScrollRestoration } from '@/hooks/useScrollRestoration';
import { useParams, useNavigate } from 'react-router-dom';
import { useDestination, useUpdateDestination, useDeleteDestination, useDestinationVisits, useCreateDestinationVisit, useUpdateDestinationVisit, useDeleteDestinationVisit } from '@/hooks/travel/useDestinations';
import { useSubdestinations } from '@/hooks/travel/useSubdestinations';
import { useTips } from '@/hooks/travel/useTips';
import { SubdestinationCard } from '@/components/travel/SubdestinationCard';
import { TipCard } from '@/components/travel/TipCard';
import { TipsFilter } from '@/components/travel/TipsFilter';
import { TipsSearchSort, type SortOption } from '@/components/travel/TipsSearchSort';
import { CreateSubdestinationDialog } from '@/components/travel/CreateSubdestinationDialog';
import { DeleteConfirmDialog } from '@/components/travel/DeleteConfirmDialog';
import { CoverUpload } from '@/components/travel/CoverUpload';
import TripDetailsSection from '@/components/travel/TripDetailsSection';
import TripChecklist from '@/components/travel/TripChecklist';
import { ShoppingListsTab } from '@/components/travel/shopping/ShoppingListsTab';
import TripBudgetTab from '@/components/travel/TripBudgetTab';
import { MergeTipsDialog } from '@/components/travel/MergeTipsDialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { ArrowLeft, Plus, Loader2, MapPin, Lightbulb, Map, Trash2, Calendar, X, Pencil, Check, ClipboardList, Ticket, ShoppingCart, Wallet, Merge, CheckSquare, Image as ImageIcon } from 'lucide-react';
import { useDestinationPhotos } from '@/hooks/travel/useTipPhotos';
import { PhotoGroupsManager } from '@/components/travel/PhotoGroupsManager';
import { format } from 'date-fns';
import { toast } from 'sonner';
import type { TipCost, TipPriority, TipStatus } from '@/types/travel';

const DestinationDetail = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { data: destination, isLoading: loadingDest } = useDestination(id!);
  const { data: subdestinations } = useSubdestinations(id);
  const { data: visits } = useDestinationVisits(id);
  const updateDestination = useUpdateDestination();
  const updateVisit = useUpdateDestinationVisit();
  const createVisit = useCreateDestinationVisit();
  const deleteVisit = useDeleteDestinationVisit();
  const deleteDestination = useDeleteDestination();
  const [filters, setFilters] = useState<{ category_id?: string; tag_id?: string; status?: TipStatus; cost?: TipCost; priority?: TipPriority }>({});
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<SortOption>('date_desc');
  const { data: tips } = useTips({ destination_id: id, search, ...filters });
  const [showCreateSub, setShowCreateSub] = useState(false);
  const [showAddVisit, setShowAddVisit] = useState(false);
  const [showDeleteDest, setShowDeleteDest] = useState(false);
  const [visitStart, setVisitStart] = useState('');
  const [visitEnd, setVisitEnd] = useState('');
  const [visitNotes, setVisitNotes] = useState('');
  const [editingVisitId, setEditingVisitId] = useState<string | null>(null);
  const [editVisitStart, setEditVisitStart] = useState('');
  const [editVisitEnd, setEditVisitEnd] = useState('');
  const [editVisitNotes, setEditVisitNotes] = useState('');

  // Inline editing
  const [editingName, setEditingName] = useState(false);
  const [editingDesc, setEditingDesc] = useState(false);
  const [editName, setEditName] = useState('');
  const [editDesc, setEditDesc] = useState('');

  // Tip selection / merge
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedTipIds, setSelectedTipIds] = useState<Set<string>>(new Set());
  const [mergeOpen, setMergeOpen] = useState(false);

  const toggleTipSelection = (tipId: string) => {
    setSelectedTipIds(prev => {
      const next = new Set(prev);
      if (next.has(tipId)) next.delete(tipId); else next.add(tipId);
      return next;
    });
  };

  const exitSelectionMode = () => {
    setSelectionMode(false);
    setSelectedTipIds(new Set());
  };

  const sortedTips = [...(tips || [])].sort((a, b) => {
    const priorityOrder = { high: 3, medium: 2, low: 1 };
    switch (sort) {
      case 'date_asc': return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
      case 'priority_high': return (priorityOrder[b.priority] || 0) - (priorityOrder[a.priority] || 0);
      case 'priority_low': return (priorityOrder[a.priority] || 0) - (priorityOrder[b.priority] || 0);
      default: return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    }
  });

  const handleDeleteDestination = async () => {
    try {
      await deleteDestination.mutateAsync(id!);
      toast.success('Destino excluído');
      navigate('/viagens/destinos');
    } catch { toast.error('Erro ao excluir'); }
  };

  const handleSaveName = async () => {
    if (!editName.trim()) return;
    try {
      await updateDestination.mutateAsync({ id: id!, name: editName.trim() });
      toast.success('Nome atualizado');
      setEditingName(false);
    } catch { toast.error('Erro ao atualizar'); }
  };

  const handleSaveDesc = async () => {
    try {
      await updateDestination.mutateAsync({ id: id!, description: editDesc.trim() || undefined });
      toast.success('Descrição atualizada');
      setEditingDesc(false);
    } catch { toast.error('Erro ao atualizar'); }
  };

  const handleAddVisit = async () => {
    if (!visitStart) return;
    try {
      await createVisit.mutateAsync({
        destination_id: id!,
        start_date: visitStart,
        end_date: visitEnd || undefined,
        notes: visitNotes || undefined,
      });
      toast.success('Viagem adicionada!');
      setShowAddVisit(false);
      setVisitStart(''); setVisitEnd(''); setVisitNotes('');
    } catch { toast.error('Erro ao salvar'); }
  };

  const handleDeleteVisit = async (visitId: string) => {
    try {
      await deleteVisit.mutateAsync({ id: visitId, destinationId: id! });
      toast.success('Viagem removida');
    } catch { toast.error('Erro ao remover'); }
  };

  if (loadingDest) return <div className="flex-1 flex items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-muted-foreground" /></div>;
  if (!destination) return <div className="flex-1 flex items-center justify-center text-muted-foreground">Destino não encontrado</div>;

  return (
    <DestinationScrollContainer destinationId={id!}>
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate('/viagens/destinos')}><ArrowLeft className="h-5 w-5" /></Button>
          <div className="flex-1">
            <div className="flex items-center gap-2">
              {destination.country?.flag_emoji && <span className="text-2xl">{destination.country.flag_emoji}</span>}
              {editingName ? (
                <div className="flex items-center gap-2 flex-1">
                  <Input value={editName} onChange={e => setEditName(e.target.value)}
                    className="text-2xl font-bold h-auto py-0.5"
                    onKeyDown={e => { if (e.key === 'Enter') handleSaveName(); if (e.key === 'Escape') setEditingName(false); }}
                    autoFocus />
                  <Button variant="ghost" size="icon" onClick={handleSaveName} className="h-8 w-8 text-primary"><Check className="h-4 w-4" /></Button>
                  <Button variant="ghost" size="icon" onClick={() => setEditingName(false)} className="h-8 w-8"><X className="h-4 w-4" /></Button>
                </div>
              ) : (
                <h1 className="text-2xl font-bold text-foreground group flex items-center gap-2 cursor-pointer"
                  onClick={() => { setEditName(destination.name); setEditingName(true); }}>
                  {destination.name}
                  <Pencil className="h-4 w-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                </h1>
              )}
            </div>
            {editingDesc ? (
              <div className="flex items-start gap-2 mt-1">
                <Textarea value={editDesc} onChange={e => setEditDesc(e.target.value)}
                  className="text-sm min-h-[60px]"
                  onKeyDown={e => { if (e.key === 'Escape') setEditingDesc(false); }}
                  autoFocus />
                <div className="flex flex-col gap-1">
                  <Button variant="ghost" size="icon" onClick={handleSaveDesc} className="h-7 w-7 text-primary"><Check className="h-3 w-3" /></Button>
                  <Button variant="ghost" size="icon" onClick={() => setEditingDesc(false)} className="h-7 w-7"><X className="h-3 w-3" /></Button>
                </div>
              </div>
            ) : (
              <p className="text-muted-foreground text-sm mt-1 cursor-pointer hover:text-foreground transition-colors group flex items-center gap-1"
                onClick={() => { setEditDesc(destination.description || ''); setEditingDesc(true); }}>
                {destination.description || 'Adicionar descrição...'}
                <Pencil className="h-3 w-3 opacity-0 group-hover:opacity-100 transition-opacity" />
              </p>
            )}
          </div>
          <div className="flex gap-2">
            <Button onClick={() => navigate(`/viagens/nova-dica?destination=${id}`)} className="gap-2">
              <Plus className="h-4 w-4" /> Nova Dica
            </Button>
            <Button variant="outline" size="icon" onClick={() => setShowDeleteDest(true)} className="text-destructive hover:text-destructive">
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* Cover Image */}
        <CoverUpload
          currentUrl={destination.cover_image_url}
          onUpload={async (url) => {
            await updateDestination.mutateAsync({ id: id!, cover_image_url: url } as any);
            toast.success('Capa atualizada');
          }}
          onRemove={async () => {
            await updateDestination.mutateAsync({ id: id!, cover_image_url: null } as any);
            toast.success('Capa removida');
          }}
          folder="destination-covers"
        />

        {/* Travel Dates Section */}
        <Card className="p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-semibold text-foreground flex items-center gap-2">
              <Calendar className="h-4 w-4 text-primary" /> Datas de Viagem
            </h3>
            <Dialog open={showAddVisit} onOpenChange={setShowAddVisit}>
              <DialogTrigger asChild>
                <Button variant="outline" size="sm" className="gap-1"><Plus className="h-3 w-3" />Adicionar</Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader><DialogTitle>Adicionar Viagem</DialogTitle></DialogHeader>
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-sm font-medium text-foreground">Início *</label>
                      <Input type="date" value={visitStart} onChange={e => setVisitStart(e.target.value)} />
                    </div>
                    <div>
                      <label className="text-sm font-medium text-foreground">Fim</label>
                      <Input type="date" value={visitEnd} onChange={e => setVisitEnd(e.target.value)} />
                    </div>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-foreground">Notas</label>
                    <Input value={visitNotes} onChange={e => setVisitNotes(e.target.value)} placeholder="Ex: Férias de verão" />
                  </div>
                  <Button onClick={handleAddVisit} disabled={!visitStart} className="w-full">Salvar</Button>
                </div>
              </DialogContent>
            </Dialog>
          </div>
          {visits && visits.length > 0 ? (
            <div className="space-y-2">
              {visits.map(visit => (
                <div key={visit.id} className="p-2 rounded-lg bg-muted/50 group">
                  {editingVisitId === visit.id ? (
                    <div className="space-y-2">
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="text-xs font-medium text-muted-foreground">Início</label>
                          <Input type="date" value={editVisitStart} onChange={e => setEditVisitStart(e.target.value)} className="h-8 text-sm" />
                        </div>
                        <div>
                          <label className="text-xs font-medium text-muted-foreground">Fim</label>
                          <Input type="date" value={editVisitEnd} onChange={e => setEditVisitEnd(e.target.value)} className="h-8 text-sm" />
                        </div>
                      </div>
                      <Input value={editVisitNotes} onChange={e => setEditVisitNotes(e.target.value)} placeholder="Notas" className="h-8 text-sm" />
                      <div className="flex gap-1 justify-end">
                        <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={() => setEditingVisitId(null)}>Cancelar</Button>
                        <Button size="sm" className="h-7 text-xs" disabled={!editVisitStart} onClick={async () => {
                          try {
                            await updateVisit.mutateAsync({
                              id: visit.id,
                              destinationId: id!,
                              start_date: editVisitStart,
                              end_date: editVisitEnd || null,
                              notes: editVisitNotes || null,
                            });
                            toast.success('Viagem atualizada');
                            setEditingVisitId(null);
                          } catch { toast.error('Erro ao atualizar'); }
                        }}>Salvar</Button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3 cursor-pointer" onClick={() => {
                        setEditingVisitId(visit.id);
                        setEditVisitStart(visit.start_date);
                        setEditVisitEnd(visit.end_date || '');
                        setEditVisitNotes(visit.notes || '');
                      }}>
                        <Calendar className="h-4 w-4 text-muted-foreground" />
                        <div>
                          <span className="text-sm font-medium text-foreground">
                            {format(new Date(visit.start_date + 'T12:00:00'), 'dd/MM/yyyy')}
                            {visit.end_date && ` → ${format(new Date(visit.end_date + 'T12:00:00'), 'dd/MM/yyyy')}`}
                          </span>
                          {visit.notes && <p className="text-xs text-muted-foreground">{visit.notes}</p>}
                        </div>
                        <Pencil className="h-3 w-3 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                      </div>
                      <Button variant="ghost" size="sm" onClick={() => handleDeleteVisit(visit.id)}
                        className="h-7 w-7 p-0 opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-destructive">
                        <X className="h-3 w-3" />
                      </Button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">Nenhuma viagem registrada</p>
          )}
        </Card>

        {/* Trip Details & Checklist per visit */}
        {visits && visits.filter(v => {
          const startDate = new Date(v.start_date + 'T12:00:00');
          return startDate >= new Date(new Date().toDateString());
        }).map(visit => (
          <Card key={`visit-section-${visit.id}`} className="p-4">
            <p className="text-xs text-muted-foreground mb-3">
              Viagem — {format(new Date(visit.start_date + 'T12:00:00'), 'dd/MM/yyyy')}
              {visit.notes && ` · ${visit.notes}`}
            </p>
            <Tabs defaultValue="details">
              <TabsList className="w-full">
                <TabsTrigger value="details" className="gap-1 flex-1"><Ticket className="h-3.5 w-3.5" />Detalhes</TabsTrigger>
                <TabsTrigger value="checklist" className="gap-1 flex-1"><ClipboardList className="h-3.5 w-3.5" />Checklist</TabsTrigger>
                <TabsTrigger value="shopping" className="gap-1 flex-1"><ShoppingCart className="h-3.5 w-3.5" />Compras</TabsTrigger>
                <TabsTrigger value="budget" className="gap-1 flex-1"><Wallet className="h-3.5 w-3.5" />Orçamento</TabsTrigger>
              </TabsList>
              <TabsContent value="details">
                <TripDetailsSection visitId={visit.id} />
              </TabsContent>
              <TabsContent value="checklist">
                <TripChecklist visitId={visit.id} />
              </TabsContent>
              <TabsContent value="shopping">
                <ShoppingListsTab destinationId={id} />
              </TabsContent>
              <TabsContent value="budget">
                <TripBudgetTab visitId={visit.id} />
              </TabsContent>
            </Tabs>
          </Card>
        ))}

        <Tabs defaultValue="tips">
          <TabsList>
            <TabsTrigger value="tips" className="gap-1"><Lightbulb className="h-4 w-4" />Dicas ({tips?.length || 0})</TabsTrigger>
            <TabsTrigger value="photos" className="gap-1"><ImageIcon className="h-4 w-4" />Fotos</TabsTrigger>
            <TabsTrigger value="subdestinations" className="gap-1"><Map className="h-4 w-4" />Sub-destinos ({subdestinations?.length || 0})</TabsTrigger>
          </TabsList>

          <TabsContent value="tips" className="space-y-4 mt-4">
            <TipsSearchSort search={search} onSearchChange={setSearch} sort={sort} onSortChange={setSort} />
            <TipsFilter filters={filters} onChange={setFilters} />

            {/* Selection toolbar */}
            <div className="flex items-center justify-end gap-2">
              {!selectionMode ? (
                <Button variant="outline" size="sm" className="gap-1.5" onClick={() => setSelectionMode(true)} disabled={!sortedTips.length}>
                  <CheckSquare className="h-4 w-4" /> Selecionar
                </Button>
              ) : (
                <>
                  <Badge variant="secondary">{selectedTipIds.size} selecionada(s)</Badge>
                  <Button size="sm" className="gap-1.5" disabled={selectedTipIds.size < 2} onClick={() => setMergeOpen(true)}>
                    <Merge className="h-4 w-4" /> Mesclar
                  </Button>
                  <Button variant="ghost" size="sm" className="gap-1" onClick={exitSelectionMode}>
                    <X className="h-4 w-4" /> Sair
                  </Button>
                </>
              )}
            </div>

            {sortedTips.length > 0 ? (
              <div className="space-y-3">
                {sortedTips.map(tip => (
                  <TipCard
                    key={tip.id}
                    tip={tip}
                    selectionMode={selectionMode}
                    selected={selectedTipIds.has(tip.id)}
                    onToggleSelect={toggleTipSelection}
                  />
                ))}
              </div>
            ) : (
              <div className="text-center py-12 text-muted-foreground">
                <Lightbulb className="h-12 w-12 mx-auto mb-3 opacity-30" />
                <p>Nenhuma dica encontrada</p>
              </div>
            )}

            <MergeTipsDialog
              open={mergeOpen}
              onOpenChange={setMergeOpen}
              tips={sortedTips.filter(t => selectedTipIds.has(t.id))}
              onMerged={exitSelectionMode}
            />
          </TabsContent>

          <TabsContent value="photos" className="space-y-4 mt-4">
            <DestinationPhotosTab destinationId={id!} />
          </TabsContent>

          <TabsContent value="subdestinations" className="space-y-4 mt-4">
            <div className="flex justify-end">
              <Button variant="outline" size="sm" onClick={() => setShowCreateSub(true)} className="gap-1">
                <Plus className="h-4 w-4" /> Sub-destino
              </Button>
            </div>
            {subdestinations && subdestinations.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {subdestinations.filter(s => !s.parent_subdestination_id).map(sub => (
                  <SubdestinationCard key={sub.id} subdestination={sub} />
                ))}
              </div>
            ) : (
              <div className="text-center py-12 text-muted-foreground">
                <MapPin className="h-12 w-12 mx-auto mb-3 opacity-30" />
                <p>Nenhum sub-destino ainda</p>
              </div>
            )}
          </TabsContent>
        </Tabs>
      </div>
      <CreateSubdestinationDialog open={showCreateSub} onOpenChange={setShowCreateSub} destinationId={id!} />
      <DeleteConfirmDialog
        open={showDeleteDest}
        onOpenChange={setShowDeleteDest}
        title="Excluir destino"
        description={`Tem certeza que deseja excluir "${destination.name}"? Todas as dicas e sub-destinos serão removidos permanentemente.`}
        onConfirm={handleDeleteDestination}
        loading={deleteDestination.isPending}
      />
    </DestinationScrollContainer>
  );
};

const DestinationScrollContainer = ({ destinationId, children }: { destinationId: string; children: React.ReactNode }) => {
  const [el, setEl] = useState<HTMLDivElement | null>(null);
  useScrollRestoration(`destination-${destinationId}`, el);
  return (
    <div ref={setEl} className="flex-1 p-4 md:p-6 pb-24 md:pb-6 overflow-x-hidden overflow-y-auto">
      {children}
    </div>
  );
};

const DestinationPhotosTab = ({ destinationId }: { destinationId: string }) => {
  const { data: photos = [], isLoading } = useDestinationPhotos(destinationId);
  if (isLoading) {
    return <div className="flex justify-center py-8"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>;
  }
  return <PhotoGroupsManager photos={photos} showTipTitle />;
};

export default DestinationDetail;
