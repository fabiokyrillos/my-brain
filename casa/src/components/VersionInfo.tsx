import { useState } from "react";
import { GitCommit, RefreshCw, Loader2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { APP_VERSION, APP_BUILD_DATE, formatBuildDate } from "@/lib/version";

/**
 * Displays the currently running app version + build date so the user can
 * confirm they're seeing the latest deploy. The "Verificar atualização"
 * button forces the service worker to re-check and reloads the page.
 */
export function VersionInfo() {
  const [checking, setChecking] = useState(false);

  const handleCheckUpdate = async () => {
    setChecking(true);
    try {
      if ("serviceWorker" in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.update()));
      }
      toast.success("Recarregando para buscar a versão mais recente...");
      setTimeout(() => window.location.reload(), 600);
    } catch {
      toast.error("Não foi possível verificar atualizações");
      setChecking(false);
    }
  };

  return (
    <Card className="border-border">
      <CardContent className="p-4 space-y-3">
        <div className="flex items-center gap-3">
          <GitCommit className="h-4 w-4 text-primary flex-shrink-0" />
          <div className="flex-1 min-w-0">
            <h3 className="font-medium text-sm">Versão do app</h3>
            <p className="text-xs text-muted-foreground truncate">
              v{APP_VERSION} · {formatBuildDate(APP_BUILD_DATE)}
            </p>
          </div>
        </div>
        <Button
          variant="outline"
          size="sm"
          className="w-full gap-2"
          onClick={handleCheckUpdate}
          disabled={checking}
        >
          {checking ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <RefreshCw className="h-4 w-4" />
          )}
          Verificar atualização
        </Button>
      </CardContent>
    </Card>
  );
}
