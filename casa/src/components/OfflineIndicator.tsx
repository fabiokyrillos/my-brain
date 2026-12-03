import { WifiOff } from "lucide-react";
import { useOnlineStatus } from "@/hooks/useOnlineStatus";
import { cn } from "@/lib/utils";

/**
 * Subtle fixed badge shown when the device loses connectivity.
 * Cached content keeps working — this is purely informational.
 */
export function OfflineIndicator() {
  const online = useOnlineStatus();
  if (online) return null;

  return (
    <div
      className={cn(
        "fixed top-3 left-1/2 -translate-x-1/2 z-[100]",
        "flex items-center gap-1.5 px-3 py-1 rounded-full",
        "bg-muted/95 backdrop-blur-md border border-border shadow-md",
        "text-xs font-medium text-muted-foreground"
      )}
      role="status"
      aria-live="polite"
    >
      <WifiOff className="h-3 w-3" />
      <span>Offline — usando cache</span>
    </div>
  );
}
