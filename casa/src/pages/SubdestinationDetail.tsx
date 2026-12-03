import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useSubdestination, useSubdestinationChildren } from '@/hooks/travel/useSubdestinations';
import { useTips } from '@/hooks/travel/useTips';
import { SubdestinationCard } from '@/components/travel/SubdestinationCard';
import { TipCard } from '@/components/travel/TipCard';
import { TipsSearchSort, type SortOption } from '@/components/travel/TipsSearchSort';
import { CreateSubdestinationDialog } from '@/components/travel/CreateSubdestinationDialog';
import { Button } from '@/components/ui/button';
import { ArrowLeft, Plus, Loader2, MapPin, Lightbulb } from 'lucide-react';

const SubdestinationDetail = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { data: sub, isLoading } = useSubdestination(id!);
  const { data: children } = useSubdestinationChildren(id!);
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<SortOption>('date_desc');
  const { data: tips } = useTips({ subdestination_id: id, search });
  const [showCreateSub, setShowCreateSub] = useState(false);

  if (isLoading) return <div className="flex-1 flex items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-muted-foreground" /></div>;
  if (!sub) return <div className="flex-1 flex items-center justify-center text-muted-foreground">Sub-destino não encontrado</div>;

  return (
    <div className="flex-1 p-4 md:p-6 pb-24 md:pb-6 overflow-x-hidden overflow-y-auto">
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate(-1)}><ArrowLeft className="h-5 w-5" /></Button>
          <div className="flex-1">
            <h1 className="text-2xl font-bold text-foreground">{sub.name}</h1>
            {sub.description && <p className="text-muted-foreground text-sm mt-1">{sub.description}</p>}
          </div>
          <Button onClick={() => navigate(`/viagens/nova-dica?destination=${sub.destination_id}&subdestination=${sub.id}`)} size="sm" className="gap-1">
            <Plus className="h-4 w-4" /> Dica
          </Button>
        </div>

        {children && children.length > 0 && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-foreground flex items-center gap-2"><MapPin className="h-5 w-5" />Sub-áreas</h2>
              <Button variant="outline" size="sm" onClick={() => setShowCreateSub(true)} className="gap-1"><Plus className="h-4 w-4" />Sub-área</Button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {children.map(c => <SubdestinationCard key={c.id} subdestination={c} />)}
            </div>
          </div>
        )}

        <div className="space-y-4">
          <h2 className="text-lg font-semibold text-foreground flex items-center gap-2"><Lightbulb className="h-5 w-5" />Dicas ({tips?.length || 0})</h2>
          <TipsSearchSort search={search} onSearchChange={setSearch} sort={sort} onSortChange={setSort} />
          {tips && tips.length > 0 ? (
            <div className="space-y-3">{tips.map(tip => <TipCard key={tip.id} tip={tip} />)}</div>
          ) : (
            <div className="text-center py-8 text-muted-foreground">
              <Lightbulb className="h-10 w-10 mx-auto mb-2 opacity-30" />
              <p>Nenhuma dica aqui ainda</p>
            </div>
          )}
        </div>
      </div>
      <CreateSubdestinationDialog open={showCreateSub} onOpenChange={setShowCreateSub} parentSubdestinationId={id!} />
    </div>
  );
};

export default SubdestinationDetail;
