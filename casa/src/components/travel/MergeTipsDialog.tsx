import { useMemo, useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Checkbox } from '@/components/ui/checkbox';
import { Badge } from '@/components/ui/badge';
import { Loader2, Merge, Star, AlertCircle, Eye, Trash2, Image as ImageIcon, Tag as TagIcon, FolderOpen, Wand2, ArrowRight } from 'lucide-react';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { useMergeTips, type MergeFieldValues } from '@/hooks/travel/useMergeTips';
import type { Tip, TipCost, TipPriority, TipStatus, TipSource, TravelCategory, TravelTag, TipPhoto } from '@/types/travel';

interface MergeTipsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tips: Tip[];
  onMerged?: () => void;
}

type ScalarKey = keyof MergeFieldValues;

const FIELD_LABELS: Record<ScalarKey, string> = {
  title: 'Título',
  description: 'Descrição',
  personal_notes: 'Notas pessoais',
  destination_id: 'Destino',
  subdestination_id: 'Sub-destino',
  cost: 'Custo',
  priority: 'Prioridade',
  status: 'Status',
  is_touristic: 'Turístico',
  is_must_see: 'Imperdível',
  source: 'Fonte',
  source_url: 'URL da fonte',
  maps_url: 'URL do Maps',
};

function displayValue(key: ScalarKey, value: any): string {
  if (value === null || value === undefined || value === '') return '— (vazio)';
  if (typeof value === 'boolean') return value ? 'Sim' : 'Não';
  return String(value);
}

export function MergeTipsDialog({ open, onOpenChange, tips, onMerged }: MergeTipsDialogProps) {
  const mergeMutation = useMergeTips();
  const [primaryId, setPrimaryId] = useState<string>(tips[0]?.id ?? '');
  const [merged, setMerged] = useState<MergeFieldValues | null>(null);
  const [selectedCategoryIds, setSelectedCategoryIds] = useState<Set<string>>(new Set());
  const [selectedTagIds, setSelectedTagIds] = useState<Set<string>>(new Set());
  const [selectedPhotoIds, setSelectedPhotoIds] = useState<Set<string>>(new Set());
  const [confirmStep, setConfirmStep] = useState(false);

  // Reset when tips change or dialog reopens
  useEffect(() => {
    if (!open) return;
    const initialPrimary = tips[0];
    if (!initialPrimary) return;
    setPrimaryId(initialPrimary.id);
    initFromPrimary(initialPrimary);
    setConfirmStep(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, tips.map(t => t.id).join(',')]);

  function initFromPrimary(tip: Tip) {
    setMerged({
      title: tip.title,
      description: tip.description,
      personal_notes: tip.personal_notes,
      destination_id: tip.destination_id,
      subdestination_id: tip.subdestination_id,
      cost: tip.cost,
      priority: tip.priority,
      status: tip.status,
      is_touristic: tip.is_touristic,
      is_must_see: tip.is_must_see,
      source: tip.source,
      source_url: tip.source_url,
      maps_url: tip.maps_url,
    });
    // Pre-select union of all categories/tags/photos
    const cats = new Set<string>();
    const tags = new Set<string>();
    const photos = new Set<string>();
    for (const t of tips) {
      t.categories?.forEach(c => cats.add(c.id));
      t.tags?.forEach(g => tags.add(g.id));
      t.photos?.forEach(p => photos.add(p.id));
    }
    setSelectedCategoryIds(cats);
    setSelectedTagIds(tags);
    setSelectedPhotoIds(photos);
  }

  // Aggregate unique categories / tags / photos across all tips
  const allCategories = useMemo(() => {
    const map = new Map<string, TravelCategory>();
    tips.forEach(t => t.categories?.forEach(c => map.set(c.id, c)));
    return Array.from(map.values());
  }, [tips]);

  const allTags = useMemo(() => {
    const map = new Map<string, TravelTag>();
    tips.forEach(t => t.tags?.forEach(g => map.set(g.id, g)));
    return Array.from(map.values());
  }, [tips]);

  const allPhotos = useMemo(() => {
    const list: { photo: TipPhoto; ownerTitle: string }[] = [];
    tips.forEach(t => t.photos?.forEach(p => list.push({ photo: p, ownerTitle: t.title })));
    return list;
  }, [tips]);

  const primaryTip = tips.find(t => t.id === primaryId);
  const absorbedTips = tips.filter(t => t.id !== primaryId);

  const handlePrimaryChange = (id: string) => {
    setPrimaryId(id);
    const tip = tips.find(t => t.id === id);
    if (tip) initFromPrimary(tip);
  };

  const setField = <K extends ScalarKey>(key: K, value: MergeFieldValues[K]) => {
    setMerged(prev => (prev ? { ...prev, [key]: value } : prev));
  };

  // For each scalar field, list distinct values across tips so user can pick
  const fieldOptions = useMemo(() => {
    if (!merged) return {} as Record<ScalarKey, any[]>;
    const out: Record<string, any[]> = {};
    (Object.keys(FIELD_LABELS) as ScalarKey[]).forEach(key => {
      const seen = new Set<string>();
      const opts: any[] = [];
      tips.forEach(t => {
        const v = (t as any)[key];
        const sig = JSON.stringify(v ?? null);
        if (!seen.has(sig)) {
          seen.add(sig);
          opts.push(v ?? null);
        }
      });
      out[key] = opts;
    });
    return out as Record<ScalarKey, any[]>;
  }, [tips, merged]);

  const handleConfirmMerge = async () => {
    if (!primaryTip || !merged) return;
    try {
      await mergeMutation.mutateAsync({
        primaryTip,
        absorbedTips,
        mergedFields: merged,
        categoryIds: Array.from(selectedCategoryIds),
        tagIds: Array.from(selectedTagIds),
        photoIds: Array.from(selectedPhotoIds),
      });
      toast.success(`${absorbedTips.length} dica(s) mesclada(s) com sucesso!`);
      onOpenChange(false);
      onMerged?.();
    } catch (e: any) {
      toast.error(e?.message || 'Erro ao mesclar dicas');
    }
  };

  // Build preview data
  const previewCategories = allCategories.filter(c => selectedCategoryIds.has(c.id));
  const previewTags = allTags.filter(t => selectedTagIds.has(t.id));
  const previewPhotos = allPhotos.filter(p => selectedPhotoIds.has(p.photo.id));

  // Conflict counter
  const conflictCount = useMemo(() => {
    if (!merged) return 0;
    let n = 0;
    (Object.keys(FIELD_LABELS) as ScalarKey[]).forEach(key => {
      const opts = fieldOptions[key] || [];
      if (opts.length > 1) n++;
    });
    return n;
  }, [fieldOptions, merged]);

  const useAllFromPrimary = () => {
    if (!primaryTip) return;
    initFromPrimary(primaryTip);
    toast.success('Valores da dica principal aplicados');
  };

  if (!merged || !primaryTip) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl w-screen sm:w-auto h-[100dvh] sm:h-auto sm:max-h-[90vh] max-w-none sm:max-w-4xl rounded-none sm:rounded-lg flex flex-col p-0 gap-0 inset-0 sm:inset-auto translate-x-0 sm:translate-x-[-50%] translate-y-0 sm:translate-y-[-50%] top-0 sm:top-1/2 left-0 sm:left-1/2">
        <DialogHeader className="p-4 sm:p-6 pb-3 border-b">
          <DialogTitle className="flex items-center gap-2 text-base sm:text-lg">
            <Merge className="h-5 w-5 text-primary flex-shrink-0" />
            <span className="line-clamp-1">Mesclar {tips.length} dicas em uma só</span>
          </DialogTitle>
          <DialogDescription className="text-xs sm:text-sm">
            Escolha a principal, decida cada campo e selecione fotos, categorias e tags. As demais serão excluídas.
          </DialogDescription>
        </DialogHeader>

        <ScrollArea className="flex-1 px-4 sm:px-6 py-3 sm:py-4">
          {confirmStep ? (
            /* ============ PREVIEW MODE ============ */
            <Tabs defaultValue="result" className="space-y-4">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2 text-sm font-semibold text-primary">
                  <Eye className="h-4 w-4" /> Preview da mesclagem
                </div>
                <TabsList className="h-8">
                  <TabsTrigger value="result" className="text-xs h-6">Resultado</TabsTrigger>
                  <TabsTrigger value="diff" className="text-xs h-6">Antes vs Depois</TabsTrigger>
                </TabsList>
              </div>

              <TabsContent value="result" className="space-y-4 mt-0">
                {/* Preview card */}
                <div className="rounded-lg border-2 border-primary/30 bg-card overflow-hidden">
                  {previewPhotos.length > 0 && (
                    <div className="grid grid-cols-3 sm:grid-cols-4 gap-1 p-2 bg-muted/30">
                      {previewPhotos.slice(0, 8).map(({ photo }) => (
                        <div key={photo.id} className="aspect-square rounded overflow-hidden">
                          <img src={photo.url} alt="" className="w-full h-full object-cover" />
                        </div>
                      ))}
                      {previewPhotos.length > 8 && (
                        <div className="aspect-square rounded bg-muted flex items-center justify-center text-xs text-muted-foreground">
                          +{previewPhotos.length - 8}
                        </div>
                      )}
                    </div>
                  )}

                  <div className="p-4 space-y-3">
                    <div>
                      <h3 className="text-lg font-bold">{merged.title || '(sem título)'}</h3>
                      {merged.description && (
                        <p className="text-sm text-muted-foreground mt-1 whitespace-pre-wrap">{merged.description}</p>
                      )}
                    </div>

                    {merged.personal_notes && (
                      <div className="text-xs p-2 rounded bg-muted/50 border-l-2 border-primary/50">
                        <span className="font-medium">Notas pessoais: </span>
                        <span className="whitespace-pre-wrap">{merged.personal_notes}</span>
                      </div>
                    )}

                    <div className="flex flex-wrap gap-1.5 text-xs">
                      {merged.status && <Badge variant="secondary">Status: {merged.status}</Badge>}
                      {merged.priority && <Badge variant="secondary">Prioridade: {merged.priority}</Badge>}
                      {merged.cost && <Badge variant="secondary">Custo: {merged.cost}</Badge>}
                      {merged.is_must_see && <Badge className="bg-amber-500/20 text-amber-700 dark:text-amber-400 border-amber-500/30">⭐ Imperdível</Badge>}
                      {merged.is_touristic && <Badge variant="outline">Turístico</Badge>}
                      {merged.source && <Badge variant="outline">Fonte: {merged.source}</Badge>}
                    </div>

                    {(merged.source_url || merged.maps_url) && (
                      <div className="space-y-1 text-xs">
                        {merged.source_url && <div className="truncate text-muted-foreground">🔗 {merged.source_url}</div>}
                        {merged.maps_url && <div className="truncate text-muted-foreground">📍 {merged.maps_url}</div>}
                      </div>
                    )}

                    {previewCategories.length > 0 && (
                      <div>
                        <div className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground mb-1 flex items-center gap-1">
                          <FolderOpen className="h-3 w-3" /> Categorias ({previewCategories.length})
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {previewCategories.map(c => (
                            <span key={c.id} className="text-xs px-2 py-0.5 rounded-full border" style={{ borderColor: c.color, backgroundColor: `${c.color}20`, color: c.color }}>
                              {c.name}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {previewTags.length > 0 && (
                      <div>
                        <div className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground mb-1 flex items-center gap-1">
                          <TagIcon className="h-3 w-3" /> Tags ({previewTags.length})
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {previewTags.map(t => (
                            <span key={t.id} className="text-xs px-2 py-0.5 rounded-full border" style={{ borderColor: t.color, backgroundColor: `${t.color}20`, color: t.color }}>
                              #{t.name}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="text-[10px] text-muted-foreground pt-2 border-t flex items-center gap-3">
                      <span className="flex items-center gap-1"><ImageIcon className="h-3 w-3" /> {previewPhotos.length} foto(s)</span>
                      <span>•</span>
                      <span>ID mantido: <code className="text-[10px]">{primaryTip.id.slice(0, 8)}…</code></span>
                    </div>
                  </div>
                </div>

                {/* What will be deleted */}
                <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-3">
                  <div className="flex items-center gap-2 text-sm font-semibold text-destructive mb-2">
                    <Trash2 className="h-4 w-4" /> Será excluído ({absorbedTips.length})
                  </div>
                  <div className="space-y-1.5">
                    {absorbedTips.map(t => {
                      const lostPhotos = (t.photos?.filter(p => !selectedPhotoIds.has(p.id)).length) || 0;
                      const lostCats = (t.categories?.filter(c => !selectedCategoryIds.has(c.id)).length) || 0;
                      const lostTags = (t.tags?.filter(g => !selectedTagIds.has(g.id)).length) || 0;
                      return (
                        <div key={t.id} className="text-xs flex items-center justify-between gap-2 p-2 rounded bg-background/50">
                          <span className="line-clamp-1 font-medium">{t.title}</span>
                          {(lostPhotos + lostCats + lostTags) > 0 && (
                            <span className="text-[10px] text-destructive whitespace-nowrap">
                              {lostPhotos > 0 && `${lostPhotos} foto(s) `}
                              {lostCats > 0 && `${lostCats} cat. `}
                              {lostTags > 0 && `${lostTags} tag(s) `}
                              descartadas
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="flex items-start gap-2 p-3 rounded-md bg-destructive/10 border border-destructive/20">
                  <AlertCircle className="h-4 w-4 text-destructive flex-shrink-0 mt-0.5" />
                  <p className="text-xs text-destructive">
                    Esta ação não pode ser desfeita. Revise o preview acima antes de confirmar.
                  </p>
                </div>
              </TabsContent>

              <TabsContent value="diff" className="space-y-3 mt-0">
                <p className="text-xs text-muted-foreground">
                  Compare cada dica original (esquerda) com o resultado final (direita) para cada campo.
                </p>
                {(Object.keys(FIELD_LABELS) as ScalarKey[]).map(key => {
                  const opts = fieldOptions[key] || [];
                  if (opts.length <= 1) return null;
                  const finalVal = (merged as any)[key];
                  return (
                    <div key={key} className="rounded-md border bg-card p-3 space-y-2">
                      <div className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                        {FIELD_LABELS[key]}
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr] gap-2 items-center">
                        <div className="space-y-1">
                          {tips.map(t => {
                            const v = (t as any)[key];
                            const isFinal = JSON.stringify(v ?? null) === JSON.stringify(finalVal ?? null);
                            return (
                              <div key={t.id} className={cn(
                                'text-xs p-1.5 rounded border line-clamp-2',
                                isFinal ? 'border-primary/40 bg-primary/5' : 'border-border bg-muted/30 text-muted-foreground'
                              )} title={t.title}>
                                <span className="opacity-60 mr-1">[{t.title.slice(0, 20)}{t.title.length > 20 ? '…' : ''}]</span>
                                {displayValue(key, v)}
                              </div>
                            );
                          })}
                        </div>
                        <ArrowRight className="h-4 w-4 text-primary mx-auto hidden sm:block" />
                        <div className="text-xs p-2 rounded border-2 border-primary/40 bg-primary/5 font-medium">
                          {displayValue(key, finalVal)}
                        </div>
                      </div>
                    </div>
                  );
                })}
                {conflictCount === 0 && (
                  <div className="text-center text-sm text-muted-foreground py-8">
                    Sem conflitos — todos os campos têm valores idênticos.
                  </div>
                )}
              </TabsContent>
            </Tabs>
          ) : (
          <div className="space-y-6">
            {/* Primary tip selector */}
            <section className="space-y-2">
              <Label className="text-sm font-semibold flex items-center gap-1.5">
                <Star className="h-4 w-4 text-yellow-500" /> Dica principal (mantém o ID)
              </Label>
              <div className="grid gap-2">
                {tips.map(t => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => handlePrimaryChange(t.id)}
                    className={cn(
                      'text-left p-3 rounded-md border-2 transition-all hover:bg-muted/50',
                      primaryId === t.id ? 'border-primary bg-primary/5' : 'border-border'
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-sm line-clamp-1">{t.title}</span>
                      {primaryId === t.id && <Badge variant="secondary" className="text-xs">Principal</Badge>}
                    </div>
                    {t.description && <p className="text-xs text-muted-foreground line-clamp-1 mt-0.5">{t.description}</p>}
                  </button>
                ))}
              </div>
            </section>

            {/* Scalar field choices */}
            <section className="space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <Label className="text-sm font-semibold flex items-center gap-2">
                  Campos da dica
                  {conflictCount > 0 && (
                    <Badge variant="outline" className="text-[10px] gap-1 px-1.5 py-0 border-amber-500/40 text-amber-600 dark:text-amber-400">
                      <AlertCircle className="h-2.5 w-2.5" /> {conflictCount} conflito{conflictCount > 1 ? 's' : ''}
                    </Badge>
                  )}
                </Label>
                {conflictCount > 0 && (
                  <Button type="button" variant="ghost" size="sm" className="h-7 text-xs gap-1.5" onClick={useAllFromPrimary}>
                    <Wand2 className="h-3 w-3" /> Usar tudo da principal
                  </Button>
                )}
              </div>
              <div className="space-y-3">
                {(Object.keys(FIELD_LABELS) as ScalarKey[]).map(key => {
                  const opts = fieldOptions[key] || [];
                  const current = (merged as any)[key];
                  const hasConflict = opts.length > 1;

                  // Free-text fields → input/textarea
                  const isText = ['title', 'description', 'personal_notes', 'source_url', 'maps_url'].includes(key);
                  const isLongText = ['description', 'personal_notes'].includes(key);

                  return (
                    <div key={key} className="space-y-1.5">
                      <div className="flex items-center gap-2">
                        <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                          {FIELD_LABELS[key]}
                        </Label>
                        {hasConflict && (
                          <Badge variant="outline" className="text-[10px] gap-1 px-1.5 py-0">
                            <AlertCircle className="h-2.5 w-2.5" /> conflito
                          </Badge>
                        )}
                      </div>

                      {isText ? (
                        <>
                          {isLongText ? (
                            <Textarea
                              value={(current as string) ?? ''}
                              onChange={e => setField(key, (e.target.value || null) as any)}
                              rows={2}
                              className="text-sm"
                            />
                          ) : (
                            <Input
                              value={(current as string) ?? ''}
                              onChange={e => setField(key, (e.target.value || null) as any)}
                              className="text-sm h-9"
                            />
                          )}
                          {hasConflict && (
                            <div className="flex flex-wrap gap-1.5 pt-1">
                              {opts.map((v, i) => (
                                <button
                                  key={i}
                                  type="button"
                                  onClick={() => setField(key, v as any)}
                                  className={cn(
                                    'text-xs px-2 py-0.5 rounded border transition-colors max-w-[300px] truncate',
                                    JSON.stringify(current ?? null) === JSON.stringify(v ?? null)
                                      ? 'bg-primary/10 border-primary text-primary'
                                      : 'bg-muted/50 border-border hover:bg-muted'
                                  )}
                                  title={displayValue(key, v)}
                                >
                                  {displayValue(key, v)}
                                </button>
                              ))}
                            </div>
                          )}
                        </>
                      ) : (
                        <div className="flex flex-wrap gap-1.5">
                          {opts.map((v, i) => (
                            <button
                              key={i}
                              type="button"
                              onClick={() => setField(key, v as any)}
                              className={cn(
                                'text-xs px-3 py-1 rounded-full border transition-colors',
                                JSON.stringify(current ?? null) === JSON.stringify(v ?? null)
                                  ? 'bg-primary/10 border-primary text-primary font-medium'
                                  : 'bg-muted/50 border-border hover:bg-muted'
                              )}
                            >
                              {displayValue(key, v)}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Categories */}
            {allCategories.length > 0 && (
              <section className="space-y-2">
                <Label className="text-sm font-semibold">Categorias ({selectedCategoryIds.size}/{allCategories.length})</Label>
                <div className="flex flex-wrap gap-1.5">
                  {allCategories.map(cat => {
                    const isSel = selectedCategoryIds.has(cat.id);
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => {
                          setSelectedCategoryIds(prev => {
                            const next = new Set(prev);
                            if (next.has(cat.id)) next.delete(cat.id); else next.add(cat.id);
                            return next;
                          });
                        }}
                        className={cn(
                          'text-xs px-3 py-1 rounded-full border transition-all',
                          isSel ? 'border-2 font-medium' : 'opacity-50 border'
                        )}
                        style={isSel ? { borderColor: cat.color, backgroundColor: `${cat.color}20`, color: cat.color } : {}}
                      >
                        {cat.name}
                      </button>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Tags */}
            {allTags.length > 0 && (
              <section className="space-y-2">
                <Label className="text-sm font-semibold">Tags ({selectedTagIds.size}/{allTags.length})</Label>
                <div className="flex flex-wrap gap-1.5">
                  {allTags.map(tag => {
                    const isSel = selectedTagIds.has(tag.id);
                    return (
                      <button
                        key={tag.id}
                        type="button"
                        onClick={() => {
                          setSelectedTagIds(prev => {
                            const next = new Set(prev);
                            if (next.has(tag.id)) next.delete(tag.id); else next.add(tag.id);
                            return next;
                          });
                        }}
                        className={cn(
                          'text-xs px-3 py-1 rounded-full border transition-all',
                          isSel ? 'border-2 font-medium' : 'opacity-50 border'
                        )}
                        style={isSel ? { borderColor: tag.color, backgroundColor: `${tag.color}20`, color: tag.color } : {}}
                      >
                        #{tag.name}
                      </button>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Photos */}
            {allPhotos.length > 0 && (
              <section className="space-y-2">
                <Label className="text-sm font-semibold">Fotos ({selectedPhotoIds.size}/{allPhotos.length})</Label>
                <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2">
                  {allPhotos.map(({ photo, ownerTitle }) => {
                    const isSel = selectedPhotoIds.has(photo.id);
                    return (
                      <button
                        key={photo.id}
                        type="button"
                        onClick={() => {
                          setSelectedPhotoIds(prev => {
                            const next = new Set(prev);
                            if (next.has(photo.id)) next.delete(photo.id); else next.add(photo.id);
                            return next;
                          });
                        }}
                        className={cn(
                          'relative aspect-square rounded-md overflow-hidden border-2 transition-all',
                          isSel ? 'border-primary' : 'border-transparent opacity-50 hover:opacity-80'
                        )}
                        title={ownerTitle}
                      >
                        <img src={photo.url} alt="" className="w-full h-full object-cover" />
                        <div className="absolute top-1 right-1">
                          <Checkbox checked={isSel} className="bg-background/80" />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            )}
          </div>
          )}
        </ScrollArea>

        <DialogFooter className="p-3 sm:p-4 border-t bg-muted/30 sm:bg-muted/30">
          {!confirmStep ? (
            <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2 w-full">
              <div className="text-[11px] sm:text-xs text-muted-foreground text-center sm:text-left">
                {conflictCount > 0
                  ? `${conflictCount} campo(s) com valores divergentes`
                  : 'Sem conflitos — pronto para mesclar'}
              </div>
              <div className="flex gap-2 w-full sm:w-auto">
                <Button variant="outline" onClick={() => onOpenChange(false)} className="flex-1 sm:flex-none">Cancelar</Button>
                <Button onClick={() => setConfirmStep(true)} className="gap-2 flex-1 sm:flex-none">
                  <Eye className="h-4 w-4" /> Revisar
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col-reverse sm:flex-row gap-2 w-full sm:justify-end">
              <Button variant="outline" onClick={() => setConfirmStep(false)} disabled={mergeMutation.isPending} className="w-full sm:w-auto">
                Voltar e editar
              </Button>
              <Button variant="destructive" onClick={handleConfirmMerge} disabled={mergeMutation.isPending} className="gap-2 w-full sm:w-auto">
                {mergeMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Merge className="h-4 w-4" />}
                Confirmar mesclagem
              </Button>
            </div>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
