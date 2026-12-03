import { useEffect, useState } from "react";
import { HardDrive, Trash2, Loader2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { clearAllCaches, estimateCacheSize, formatBytes } from "@/lib/offline/cacheManagement";

export function CacheSettings() {
  const [size, setSize] = useState<number | null>(null);
  const [clearing, setClearing] = useState(false);

  const refresh = async () => {
    const bytes = await estimateCacheSize();
    setSize(bytes);
  };

  useEffect(() => {
    refresh();
  }, []);

  const handleClear = async () => {
    setClearing(true);
    try {
      await clearAllCaches();
      toast.success("Cache limpo", {
        description: "Todo o conteúdo cacheado foi removido.",
      });
      await refresh();
    } catch {
      toast.error("Não foi possível limpar o cache");
    } finally {
      setClearing(false);
    }
  };

  return (
    <Card className="border-border">
      <CardContent className="p-4 space-y-3">
        <div className="flex items-center gap-3">
          <HardDrive className="h-4 w-4 text-primary flex-shrink-0" />
          <div className="flex-1 min-w-0">
            <h3 className="font-medium text-sm">Cache offline</h3>
            <p className="text-xs text-muted-foreground">
              {size === null ? "Calculando..." : `${formatBytes(size)} armazenados localmente`}
            </p>
          </div>
        </div>
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button
              variant="outline"
              size="sm"
              className="w-full gap-2"
              disabled={clearing || size === 0}
            >
              {clearing ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Trash2 className="h-4 w-4" />
              )}
              Limpar cache
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Limpar todo o cache?</AlertDialogTitle>
              <AlertDialogDescription>
                Isso remove imagens, dados e arquivos armazenados localmente. O conteúdo
                será baixado novamente na próxima vez que você abrir o app com conexão.
                Sua sessão de login permanecerá ativa.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancelar</AlertDialogCancel>
              <AlertDialogAction onClick={handleClear}>Limpar</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </CardContent>
    </Card>
  );
}
