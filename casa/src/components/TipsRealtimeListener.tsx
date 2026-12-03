import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { isLocalTipChange } from "@/lib/tipLocalChanges";
import { showDeviceNotification } from "@/lib/deviceNotifications";

type TipRow = { id: string; title?: string };

/** Keeps tip lists live and notifies about edits/deletions made elsewhere. */
export function TipsRealtimeListener() {
  const queryClient = useQueryClient();

  useEffect(() => {
    // Find a tip title in the cached lists (delete events only carry the id).
    const cachedTitle = (id: string): string | null => {
      for (const [, data] of queryClient.getQueriesData<TipRow[] | TipRow>({ queryKey: ["tips"] })) {
        const found = Array.isArray(data) ? data.find((t) => t?.id === id) : null;
        if (found) return found.title ?? "";
      }
      const single = queryClient.getQueryData<TipRow>(["tip", id]);
      return single ? single.title ?? "" : null;
    };

    const notify = async (title: string, body: string, url?: string) => {
      const shown = document.visibilityState === "hidden" && (await showDeviceNotification(title, body, url));
      if (!shown) toast(title, { description: body });
    };

    const channel = supabase
      .channel(`tips-live-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "*", schema: "casa", table: "tips" }, (payload) => {
        const row = (payload.eventType === "DELETE" ? payload.old : payload.new) as TipRow;
        if (!row?.id) return;
        const local = isLocalTipChange(row.id);
        const knownTitle = cachedTitle(row.id);

        queryClient.invalidateQueries({ queryKey: ["tips"] });
        queryClient.invalidateQueries({ queryKey: ["tip", row.id] });
        if (payload.eventType !== "UPDATE") queryClient.invalidateQueries({ queryKey: ["destinations"] });

        if (local) return;
        if (payload.eventType === "UPDATE") {
          notify("Dica editada", `“${row.title || knownTitle || "Dica"}” foi atualizada.`, `/viagens/dica/${row.id}`);
        } else if (payload.eventType === "DELETE" && knownTitle !== null) {
          // Only notify for tips this household could see.
          notify("Dica excluída", knownTitle ? `“${knownTitle}” foi excluída.` : "Uma dica foi excluída.");
        }
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [queryClient]);

  return null;
}
