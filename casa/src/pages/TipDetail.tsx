import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useTip, useDeleteTip } from '@/hooks/travel/useTips';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { CategoryChip } from '@/components/travel/ui/CategoryChip';
import { TagChip } from '@/components/travel/ui/TagChip';
import { CostBadge } from '@/components/travel/ui/CostBadge';
import { StatusBadge } from '@/components/travel/ui/StatusBadge';
import { PriorityBadge } from '@/components/travel/ui/PriorityBadge';
import { SourceIcon } from '@/components/travel/ui/SourceIcon';
import { DeleteConfirmDialog } from '@/components/travel/DeleteConfirmDialog';
import { ArrowLeft, Edit, Trash2, ExternalLink, MapPin, Star, Eye, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { PhotoGroupsManager } from '@/components/travel/PhotoGroupsManager';

const TipDetail = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { data: tip, isLoading } = useTip(id!);
  const deleteTip = useDeleteTip();
  const [showDelete, setShowDelete] = useState(false);

  const handleDelete = async () => {
    try {
      await deleteTip.mutateAsync(id!);
      toast.success('Dica excluída');
      navigate(-1);
    } catch { toast.error('Erro ao excluir'); }
  };

  if (isLoading) return <div className="flex-1 flex items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-muted-foreground" /></div>;
  if (!tip) return <div className="flex-1 flex items-center justify-center text-muted-foreground">Dica não encontrada</div>;

  return (
    <div className="flex-1 p-4 md:p-6 pb-24 md:pb-6 overflow-x-hidden overflow-y-auto">
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate(-1)}><ArrowLeft className="h-5 w-5" /></Button>
          <div className="flex-1">
            <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
              {tip.is_must_see && <Star className="h-5 w-5 text-yellow-500 fill-yellow-500" />}
              {tip.title}
            </h1>
            <p className="text-sm text-muted-foreground">
              {tip.destination?.country?.flag_emoji} {tip.destination?.name}
              {tip.subdestination && ` › ${tip.subdestination.name}`}
            </p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="icon" onClick={() => navigate(`/viagens/editar-dica/${tip.id}`)}><Edit className="h-4 w-4" /></Button>
            <Button variant="outline" size="icon" onClick={() => setShowDelete(true)} className="text-destructive hover:text-destructive"><Trash2 className="h-4 w-4" /></Button>
          </div>
        </div>

        {tip.photos && tip.photos.length > 0 && (
          <Card className="p-3">
            <PhotoGroupsManager photos={tip.photos} />
          </Card>
        )}

        <div className="flex flex-wrap gap-2">
          <StatusBadge status={tip.status} />
          {tip.cost && <CostBadge cost={tip.cost} />}
          <PriorityBadge priority={tip.priority} />
          {tip.is_touristic && <span className="inline-flex items-center gap-1 rounded-full bg-muted px-3 py-1 text-sm font-medium text-muted-foreground"><Eye className="h-4 w-4" />Turístico</span>}
          {tip.source && <span className="inline-flex items-center gap-1 rounded-full bg-muted px-3 py-1 text-sm"><SourceIcon source={tip.source} />{tip.source}</span>}
        </div>

        {tip.categories && tip.categories.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {tip.categories.map(cat => <CategoryChip key={cat.id} category={cat} />)}
          </div>
        )}

        {tip.tags && tip.tags.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {tip.tags.map(tag => <TagChip key={tag.id} tag={tag} />)}
          </div>
        )}

        {tip.description && (
          <Card className="p-4">
            <h3 className="font-semibold mb-2 text-foreground">Descrição</h3>
            <p className="text-muted-foreground whitespace-pre-wrap">{tip.description}</p>
          </Card>
        )}

        {tip.personal_notes && (
          <Card className="p-4 border-primary/20 bg-primary/5">
            <h3 className="font-semibold mb-2 text-foreground">📝 Notas Pessoais</h3>
            <p className="text-muted-foreground whitespace-pre-wrap">{tip.personal_notes}</p>
          </Card>
        )}

        {(tip.source_url || tip.maps_url) && (
          <Card className="p-4">
            <h3 className="font-semibold mb-3 text-foreground">Links</h3>
            <div className="flex flex-wrap gap-2">
              {tip.source_url && (
                <Button variant="outline" size="sm" onClick={() => window.open(tip.source_url!, '_blank')} className="gap-2">
                  <ExternalLink className="h-4 w-4" />Fonte Original
                </Button>
              )}
              {tip.maps_url && (
                <Button variant="outline" size="sm" onClick={() => window.open(tip.maps_url!, '_blank')} className="gap-2">
                  <MapPin className="h-4 w-4" />Google Maps
                </Button>
              )}
            </div>
          </Card>
        )}
      </div>
      <DeleteConfirmDialog
        open={showDelete}
        onOpenChange={setShowDelete}
        title="Excluir dica"
        description={`Tem certeza que deseja excluir "${tip.title}"? Esta ação não pode ser desfeita.`}
        onConfirm={handleDelete}
        loading={deleteTip.isPending}
      />
    </div>
  );
};

export default TipDetail;
