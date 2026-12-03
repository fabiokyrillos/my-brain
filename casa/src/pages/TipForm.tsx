import { useState, useEffect } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useCreateTip, useUpdateTip, useTip } from '@/hooks/travel/useTips';
import { useDestinations, useCreateDestination, useCountries } from '@/hooks/travel/useDestinations';
import { useSubdestinations, useCreateSubdestination } from '@/hooks/travel/useSubdestinations';
import { useTravelCategories, useCreateTravelCategory } from '@/hooks/travel/useCategories';
import { useTravelTags, useCreateTravelTag } from '@/hooks/travel/useTags';
import { getHouseholdContext } from '@/hooks/useHouseholdContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { ArrowLeft, Save, Loader2, Plus, Home } from 'lucide-react';
import { toast } from 'sonner';
import { PhotoUpload } from '@/components/travel/PhotoUpload';
import { Link } from 'react-router-dom';
import type { TipCost, TipPriority, TipStatus, TipSource } from '@/types/travel';

const CATEGORY_COLORS = ['#ef4444', '#f97316', '#eab308', '#22c55e', '#06b6d4', '#3b82f6', '#8b5cf6', '#ec4899', '#f43f5e', '#14b8a6'];

const TipForm = () => {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const isEdit = !!id;

  const { data: editTip, isLoading: loadingTip } = useTip(id || '');
  const { data: destinations } = useDestinations();
  const { data: countries } = useCountries();
  const createTip = useCreateTip();
  const updateTip = useUpdateTip();
  const createDestination = useCreateDestination();
  const createSubdestination = useCreateSubdestination();
  const createCategory = useCreateTravelCategory();
  const createTag = useCreateTravelTag();

  const [destinationId, setDestinationId] = useState(searchParams.get('destination') || '');
  const { data: subdestinations } = useSubdestinations(destinationId || undefined);
  const { data: categories } = useTravelCategories();
  const { data: tags } = useTravelTags();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [personalNotes, setPersonalNotes] = useState('');
  const [subdestinationId, setSubdestinationId] = useState('');
  const [categoryIds, setCategoryIds] = useState<string[]>([]);
  const [tagIds, setTagIds] = useState<string[]>([]);
  const [cost, setCost] = useState<TipCost | ''>('');
  const [priority, setPriority] = useState<TipPriority>('medium');
  const [status, setStatus] = useState<TipStatus>('want_to_go');
  const [isTouristic, setIsTouristic] = useState(false);
  const [isMustSee, setIsMustSee] = useState(false);
  const [source, setSource] = useState<TipSource | ''>('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [mapsUrl, setMapsUrl] = useState('');
  const [photoUrls, setPhotoUrls] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  // Inline creation state
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newTagName, setNewTagName] = useState('');
  const [showNewDestDialog, setShowNewDestDialog] = useState(false);
  const [newDestName, setNewDestName] = useState('');
  const [newDestCountryId, setNewDestCountryId] = useState('');
  const [showNewSubdestDialog, setShowNewSubdestDialog] = useState(false);
  const [newSubdestName, setNewSubdestName] = useState('');

  useEffect(() => {
    if (editTip && isEdit) {
      setTitle(editTip.title);
      setDescription(editTip.description || '');
      setPersonalNotes(editTip.personal_notes || '');
      setDestinationId(editTip.destination_id);
      setSubdestinationId(editTip.subdestination_id || '');
      setCategoryIds(editTip.categories?.map(c => c.id) || []);
      setTagIds(editTip.tags?.map(t => t.id) || []);
      setCost(editTip.cost || '');
      setPriority(editTip.priority);
      setStatus(editTip.status);
      setIsTouristic(editTip.is_touristic);
      setIsMustSee(editTip.is_must_see);
      setSource(editTip.source || '');
      setSourceUrl(editTip.source_url || '');
      setMapsUrl(editTip.maps_url || '');
      setPhotoUrls(editTip.photos?.map(p => p.url) || []);
    }
  }, [editTip, isEdit]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !destinationId) { toast.error('Preencha título e destino'); return; }
    setSaving(true);
    try {
      const ctx = await getHouseholdContext();
      const data = {
        title: title.trim(),
        description: description || undefined,
        personal_notes: personalNotes || undefined,
        destination_id: destinationId,
        subdestination_id: subdestinationId || undefined,
        category_ids: categoryIds,
        tag_ids: tagIds,
        cost: cost || undefined,
        priority,
        status,
        is_touristic: isTouristic,
        is_must_see: isMustSee,
        source: source || undefined,
        source_url: sourceUrl || undefined,
        maps_url: mapsUrl || undefined,
        photo_urls: photoUrls,
        created_by: ctx.userId,
        household_id: ctx.householdId,
      };
      if (isEdit) {
        await updateTip.mutateAsync({ ...data, id: id! });
        toast.success('Dica atualizada!');
      } else {
        await createTip.mutateAsync(data);
        toast.success('Dica criada!');
      }
      navigate(-1);
    } catch { toast.error('Erro ao salvar'); }
    setSaving(false);
  };

  const handleAddCategory = async () => {
    if (!newCategoryName.trim()) return;
    try {
      const color = CATEGORY_COLORS[Math.floor(Math.random() * CATEGORY_COLORS.length)];
      const result = await createCategory.mutateAsync({ name: newCategoryName.trim(), color });
      setCategoryIds(prev => [...prev, result.id]);
      setNewCategoryName('');
      toast.success('Categoria criada!');
    } catch { toast.error('Erro ao criar categoria'); }
  };

  const handleAddTag = async () => {
    if (!newTagName.trim()) return;
    try {
      const result = await createTag.mutateAsync({ name: newTagName.trim() });
      setTagIds(prev => [...prev, result.id]);
      setNewTagName('');
      toast.success('Tag criada!');
    } catch { toast.error('Erro ao criar tag'); }
  };

  const handleAddDestination = async () => {
    if (!newDestName.trim() || !newDestCountryId) return;
    try {
      const result = await createDestination.mutateAsync({ name: newDestName.trim(), country_id: newDestCountryId });
      setDestinationId(result.id);
      setNewDestName('');
      setNewDestCountryId('');
      setShowNewDestDialog(false);
      toast.success('Destino criado!');
    } catch { toast.error('Erro ao criar destino'); }
  };

  const handleAddSubdestination = async () => {
    if (!newSubdestName.trim() || !destinationId) return;
    try {
      const result = await createSubdestination.mutateAsync({ name: newSubdestName.trim(), destination_id: destinationId });
      setSubdestinationId(result.id);
      setNewSubdestName('');
      setShowNewSubdestDialog(false);
      toast.success('Sub-destino criado!');
    } catch { toast.error('Erro ao criar sub-destino'); }
  };

  if (isEdit && loadingTip) return <div className="flex-1 flex items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-muted-foreground" /></div>;

  return (
    <div className="flex-1 p-4 md:p-6 pb-24 md:pb-6 overflow-x-hidden overflow-y-auto">
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate(-1)}><ArrowLeft className="h-5 w-5" /></Button>
          <Link to="/casa"><Home className="h-5 w-5 text-muted-foreground hover:text-foreground transition-colors" /></Link>
          <h1 className="text-2xl font-bold text-foreground">{isEdit ? 'Editar Dica' : 'Nova Dica'}</h1>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          <Card className="p-4 space-y-4">
            <div className="space-y-2">
              <Label>Título *</Label>
              <Input value={title} onChange={e => setTitle(e.target.value)} placeholder="Nome do lugar ou dica" />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label>Destino *</Label>
                  <button type="button" onClick={() => setShowNewDestDialog(true)} className="text-xs text-primary hover:underline flex items-center gap-0.5">
                    <Plus className="h-3 w-3" /> Novo
                  </button>
                </div>
                <Select value={destinationId} onValueChange={setDestinationId}>
                  <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                  <SelectContent>{destinations?.map(d => <SelectItem key={d.id} value={d.id}>{d.country?.flag_emoji} {d.name}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label>Subdestino</Label>
                  <button type="button" onClick={() => {
                    if (!destinationId) { toast.error('Selecione um destino primeiro'); return; }
                    setShowNewSubdestDialog(true);
                  }} className="text-xs text-primary hover:underline flex items-center gap-0.5">
                    <Plus className="h-3 w-3" /> Novo
                  </button>
                </div>
                <Select value={subdestinationId || '__none__'} onValueChange={v => setSubdestinationId(v === '__none__' ? '' : v)}>
                  <SelectTrigger><SelectValue placeholder="Nenhum" /></SelectTrigger>
                  <SelectContent><SelectItem value="__none__">Nenhum</SelectItem>{subdestinations?.map(s => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </div>

            {/* Categories */}
            <div className="space-y-2">
              <Label>Categorias *</Label>
              <div className="flex flex-wrap gap-2">
                {categories?.map(cat => (
                  <button key={cat.id} type="button"
                    onClick={() => setCategoryIds(prev => prev.includes(cat.id) ? prev.filter(cid => cid !== cat.id) : [...prev, cat.id])}
                    className={`px-3 py-1 rounded-full text-sm font-medium transition-colors border ${categoryIds.includes(cat.id) ? 'text-white border-transparent' : 'bg-muted text-muted-foreground border-border'}`}
                    style={categoryIds.includes(cat.id) ? { backgroundColor: cat.color } : {}}>
                    {cat.icon && <span className="mr-1">{cat.icon}</span>}{cat.name}
                  </button>
                ))}
              </div>
              <div className="flex gap-2">
                <Input value={newCategoryName} onChange={e => setNewCategoryName(e.target.value)} placeholder="Nova categoria..."
                  className="flex-1" onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); handleAddCategory(); } }} />
                <Button type="button" variant="outline" size="icon" onClick={handleAddCategory} disabled={createCategory.isPending}>
                  {createCategory.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                </Button>
              </div>
            </div>

            {/* Tags */}
            <div className="space-y-2">
              <Label>Tags</Label>
              <div className="flex flex-wrap gap-2">
                {tags?.map(tag => (
                  <button key={tag.id} type="button"
                    onClick={() => setTagIds(prev => prev.includes(tag.id) ? prev.filter(tid => tid !== tag.id) : [...prev, tag.id])}
                    className={`px-3 py-1 rounded-full text-sm font-medium transition-colors border ${tagIds.includes(tag.id) ? 'text-white border-transparent' : 'bg-muted text-muted-foreground border-border'}`}
                    style={tagIds.includes(tag.id) ? { backgroundColor: tag.color } : {}}>
                    #{tag.name}
                  </button>
                ))}
              </div>
              <div className="flex gap-2">
                <Input value={newTagName} onChange={e => setNewTagName(e.target.value)} placeholder="Nova tag..."
                  className="flex-1" onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); handleAddTag(); } }} />
                <Button type="button" variant="outline" size="icon" onClick={handleAddTag} disabled={createTag.isPending}>
                  {createTag.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                </Button>
              </div>
            </div>

            <div className="space-y-2">
              <Label>Descrição</Label>
              <Textarea value={description} onChange={e => setDescription(e.target.value)} placeholder="Descrição do lugar..." rows={3} />
            </div>
            <div className="space-y-2">
              <Label>Observações Pessoais</Label>
              <Textarea value={personalNotes} onChange={e => setPersonalNotes(e.target.value)} placeholder="Suas anotações..." rows={3} />
            </div>
          </Card>

          <Card className="p-4 space-y-4">
            <div className="grid grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label>Custo</Label>
                <Select value={cost || '__none__'} onValueChange={v => setCost(v === '__none__' ? '' : v as TipCost)}>
                  <SelectTrigger><SelectValue placeholder="Nenhum" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">Nenhum</SelectItem>
                    <SelectItem value="cheap">💚 Barato</SelectItem>
                    <SelectItem value="medium">💛 Médio</SelectItem>
                    <SelectItem value="expensive">💸 Caro</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Prioridade</Label>
                <Select value={priority} onValueChange={v => setPriority(v as TipPriority)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="low">⬇️ Baixa</SelectItem>
                    <SelectItem value="medium">➡️ Média</SelectItem>
                    <SelectItem value="high">⬆️ Alta</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Status</Label>
                <Select value={status} onValueChange={v => setStatus(v as TipStatus)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="want_to_go">Quero ir</SelectItem>
                    <SelectItem value="been_there">Já fui</SelectItem>
                    <SelectItem value="discarded">Descartado</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="flex gap-6">
              <div className="flex items-center gap-2">
                <Switch checked={isTouristic} onCheckedChange={setIsTouristic} id="touristic" />
                <Label htmlFor="touristic">Turístico</Label>
              </div>
              <div className="flex items-center gap-2">
                <Switch checked={isMustSee} onCheckedChange={setIsMustSee} id="must_see" />
                <Label htmlFor="must_see">Imperdível</Label>
              </div>
            </div>
          </Card>

          <Card className="p-4 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Fonte</Label>
                <Select value={source || '__none__'} onValueChange={v => setSource(v === '__none__' ? '' : v as TipSource)}>
                  <SelectTrigger><SelectValue placeholder="Nenhuma" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">Nenhuma</SelectItem>
                    <SelectItem value="instagram">Instagram</SelectItem>
                    <SelectItem value="youtube">YouTube</SelectItem>
                    <SelectItem value="tiktok">TikTok</SelectItem>
                    <SelectItem value="website">Website</SelectItem>
                    <SelectItem value="other">Outro</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Link da Fonte</Label>
                <Input value={sourceUrl} onChange={e => setSourceUrl(e.target.value)} placeholder="https://" />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Link do Google Maps</Label>
              <Input value={mapsUrl} onChange={e => setMapsUrl(e.target.value)} placeholder="https://maps.google.com/..." />
            </div>
          </Card>

          <Card className="p-4 space-y-4">
            <Label>Fotos</Label>
            <PhotoUpload photos={photoUrls} onChange={setPhotoUrls} />
          </Card>

          <Button type="submit" disabled={saving} className="w-full gap-2 h-12 text-base">
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            {isEdit ? 'Salvar Dica' : 'Criar Dica'}
          </Button>
        </form>
      </div>

      {/* New Destination Dialog */}
      <Dialog open={showNewDestDialog} onOpenChange={setShowNewDestDialog}>
        <DialogContent>
          <DialogHeader><DialogTitle>Novo Destino</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Nome *</Label>
              <Input value={newDestName} onChange={e => setNewDestName(e.target.value)} placeholder="Ex: Orlando" />
            </div>
            <div className="space-y-2">
              <Label>País *</Label>
              <Select value={newDestCountryId} onValueChange={setNewDestCountryId}>
                <SelectTrigger><SelectValue placeholder="Selecione o país" /></SelectTrigger>
                <SelectContent>
                  {countries?.map(c => <SelectItem key={c.id} value={c.id}>{c.flag_emoji} {c.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowNewDestDialog(false)}>Cancelar</Button>
            <Button onClick={handleAddDestination} disabled={createDestination.isPending || !newDestName.trim() || !newDestCountryId}>
              {createDestination.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}Criar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* New Subdestination Dialog */}
      <Dialog open={showNewSubdestDialog} onOpenChange={setShowNewSubdestDialog}>
        <DialogContent>
          <DialogHeader><DialogTitle>Novo Sub-destino</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Nome *</Label>
              <Input value={newSubdestName} onChange={e => setNewSubdestName(e.target.value)} placeholder="Ex: Magic Kingdom" />
            </div>
            <p className="text-sm text-muted-foreground">Será adicionado ao destino: <strong>{destinations?.find(d => d.id === destinationId)?.name}</strong></p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowNewSubdestDialog(false)}>Cancelar</Button>
            <Button onClick={handleAddSubdestination} disabled={createSubdestination.isPending || !newSubdestName.trim()}>
              {createSubdestination.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}Criar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default TipForm;
