import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { MapPin, Compass, Star, Trash2, Plane } from 'lucide-react';
import { useUpdateDestination, useDeleteDestination } from '@/hooks/travel/useDestinations';
import { DeleteConfirmDialog } from '@/components/travel/DeleteConfirmDialog';
import type { Destination } from '@/types/travel';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { differenceInDays, parseISO, format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { StorageImage } from "@/components/StorageImage";

export function DestinationCard({ destination, nextTripDate }: { destination: Destination; nextTripDate?: string }) {
  const updateDestination = useUpdateDestination();
  const deleteDestination = useDeleteDestination();
  const [showDelete, setShowDelete] = useState(false);

  const toggleActive = async (e: React.MouseEvent) => {
    e.preventDefault(); e.stopPropagation();
    try {
      await updateDestination.mutateAsync({ id: destination.id, is_active: !destination.is_active });
      toast.success(destination.is_active ? 'Destino desativado' : 'Destino ativado!');
    } catch { toast.error('Erro ao atualizar destino'); }
  };

  const handleDelete = async () => {
    try {
      await deleteDestination.mutateAsync(destination.id);
      toast.success('Destino excluído');
      setShowDelete(false);
    } catch { toast.error('Erro ao excluir destino'); }
  };

  return (
    <>
      <Link to={`/viagens/destino/${destination.id}`}>
        <Card className={cn('group relative overflow-hidden transition-all duration-300 hover:shadow-lg hover:-translate-y-1 border-border/50',
          destination.is_active && 'ring-2 ring-primary ring-offset-2 ring-offset-background')}>
          <div className="relative h-32 overflow-hidden">
            {destination.cover_image_url ? (
              <StorageImage src={destination.cover_image_url} alt={destination.name} className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105" />
            ) : (
              <div className="h-full w-full bg-gradient-to-br from-primary/60 to-primary/30" />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/30 to-transparent" />
            <div className="absolute top-2 right-2 flex gap-1">
              <Button variant={destination.is_active ? "default" : "secondary"} size="sm" onClick={toggleActive}
                className={cn("h-7 px-2 gap-1 text-xs font-medium",
                  destination.is_active ? "" : "bg-black/50 text-white hover:bg-black/70 backdrop-blur-sm")}>
                {destination.is_active ? <><Compass className="h-3 w-3" />Ativo</> : <><Star className="h-3 w-3" />Ativar</>}
              </Button>
              <Button variant="secondary" size="sm" onClick={(e) => { e.preventDefault(); e.stopPropagation(); setShowDelete(true); }}
                className="h-7 w-7 p-0 bg-black/50 text-white hover:bg-destructive hover:text-white backdrop-blur-sm">
                <Trash2 className="h-3 w-3" />
              </Button>
            </div>
            {destination.country?.flag_emoji && <div className="absolute top-2 left-2 text-2xl drop-shadow-lg">{destination.country.flag_emoji}</div>}
            <div className="absolute bottom-2 left-3 right-3">
              <h3 className="text-lg font-bold text-white drop-shadow-md">{destination.name}</h3>
              {nextTripDate && (() => {
                const days = differenceInDays(parseISO(nextTripDate), new Date());
                return (
                  <Badge className="mt-1 bg-primary/90 text-primary-foreground text-xs gap-1">
                    <Plane className="h-3 w-3" />
                    {days <= 0 ? 'Viagem hoje!' : days === 1 ? 'Amanhã!' : `Em ${days} dias`}
                    <span className="opacity-75">• {format(parseISO(nextTripDate), "dd/MM", { locale: ptBR })}</span>
                  </Badge>
                );
              })()}
            </div>
          </div>
          <div className="p-4">
            <div className="flex items-start justify-between gap-2">
              <p className="text-sm text-muted-foreground flex items-center gap-1"><MapPin className="h-3 w-3" />{destination.country?.name}</p>
              <div className="flex flex-col items-end">
                <span className="text-2xl font-bold text-primary">{destination.tips_count || 0}</span>
                <span className="text-xs text-muted-foreground">dicas</span>
              </div>
            </div>
            {destination.description && <p className="mt-2 text-sm text-muted-foreground line-clamp-2">{destination.description}</p>}
          </div>
        </Card>
      </Link>
      <DeleteConfirmDialog
        open={showDelete}
        onOpenChange={setShowDelete}
        title="Excluir destino"
        description={`Tem certeza que deseja excluir "${destination.name}"? Todas as dicas e sub-destinos associados serão removidos permanentemente.`}
        onConfirm={handleDelete}
        loading={deleteDestination.isPending}
      />
    </>
  );
}
