import { Brain } from "lucide-react";
import { brainHref } from "@/lib/brainLink";
import { cn } from "@/lib/utils";

/**
 * The way back to My Brain. A plain anchor on purpose: My Brain is another
 * application on the same origin, outside this router, so the browser has to
 * load it. Renders nothing on Casa's own domains.
 */
const BrainLink = ({ className }: { className?: string }) => {
  const href = brainHref();
  if (!href) return null;
  return (
    <a
      href={href}
      aria-label="Voltar para o My Brain"
      className={cn(
        "flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium text-muted-foreground hover:text-primary hover:bg-accent/50 transition-colors",
        className,
      )}
    >
      <Brain className="h-4 w-4" />
      <span className="hidden sm:inline">My Brain</span>
    </a>
  );
};

export default BrainLink;
