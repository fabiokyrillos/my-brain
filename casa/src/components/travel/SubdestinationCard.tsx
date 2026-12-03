import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Navigation, Trash2 } from 'lucide-react';
import { useDeleteSubdestination } from '@/hooks/travel/useSubdestinations';
import { DeleteConfirmDialog } from '@/components/travel/DeleteConfirmDialog';
import type { Subdestination } from '@/types/travel';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { StorageImage } from "@/components/StorageImage";

export function SubdestinationCard({ subdestination }: { subdestination: Subdestination }) {
  const deleteSubdestination = useDeleteSubdestination();
  const [showDelete, setShowDelete] = useState(false);

  const handleDelete = async () => {
    try {
      await deleteSubdestination.mutateAsync(subdestination.id);
      toast.success('Sub-destino excluído');
      setShowDelete(false);
    } catch { toast.error('Erro ao excluir'); }
  };

  return (
    <>
      <Link to={`/viagens/subdestino/${subdestination.id}`}>
        <Card className={cn('group relative overflow-hidden transition-all duration-300 hover:shadow-lg hover:-translate-y-1 border-border/50')}>
          <div className="relative h-24 overflow-hidden">
            {subdestination.cover_image_url ? (
              <StorageImage src={subdestination.cover_image_url} alt={subdestination.name} className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105" />
            ) : (
              <div className="h-full w-full bg-gradient-to-br from-secondary/60 to-secondary/30" />
            )}
            <Button variant="secondary" size="sm" onClick={(e) => { e.preventDefault(); e.stopPropagation(); setShowDelete(true); }}
              className="absolute top-2 right-2 h-7 w-7 p-0 bg-black/50 text-white hover:bg-destructive hover:text-white backdrop-blur-sm opacity-0 group-hover:opacity-100 transition-opacity">
              <Trash2 className="h-3 w-3" />
            </Button>
          </div>
          <div className="p-3">
            <div className="flex items-start justify-between gap-2">
              <h4 className="text-base font-semibold text-foreground group-hover:text-secondary transition-colors flex items-center gap-1">
                <Navigation className="h-4 w-4" />{subdestination.name}
              </h4>
              <div className="flex flex-col items-end">
                <span className="text-xl font-bold text-secondary">{subdestination.tips_count || 0}</span>
                <span className="text-xs text-muted-foreground">dicas</span>
              </div>
            </div>
          </div>
        </Card>
      </Link>
      <DeleteConfirmDialog
        open={showDelete}
        onOpenChange={setShowDelete}
        title="Excluir sub-destino"
        description={`Tem certeza que deseja excluir "${subdestination.name}"?`}
        onConfirm={handleDelete}
        loading={deleteSubdestination.isPending}
      />
    </>
  );
}
