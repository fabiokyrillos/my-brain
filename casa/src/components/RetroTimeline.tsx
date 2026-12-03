import { useMemo } from "react";
import { Badge } from "@/components/ui/badge";
import { Heart, User, Calendar as CalendarIcon } from "lucide-react";
import { format, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale";
import { cn } from "@/lib/utils";

interface Event {
  id: string;
  title: string;
  description: string | null;
  marker: string;
  is_in_pot: boolean;
  event_date: string | null;
  created_at: string;
}

const defaultStyle = { dot: "bg-muted-foreground", line: "bg-muted-foreground/30", badge: "bg-muted text-muted-foreground border-border" };

const markerStyles: Record<string, { dot: string; line: string; badge: string; icon: React.ReactNode }> = {
  Casal: {
    dot: "bg-pink-500",
    line: "bg-pink-500/30",
    badge: "bg-pink-500/20 text-pink-300 border-pink-500/40",
    icon: <Heart className="h-3 w-3" />,
  },
};

const getMemberStyle = (marker: string): { dot: string; line: string; badge: string; icon: React.ReactNode } => {
  if (markerStyles[marker]) return markerStyles[marker];
  // Generate consistent style based on marker name hash
  const colors = [
    { dot: "bg-sky-500", line: "bg-sky-500/30", badge: "bg-sky-500/20 text-sky-300 border-sky-500/40" },
    { dot: "bg-violet-500", line: "bg-violet-500/30", badge: "bg-violet-500/20 text-violet-300 border-violet-500/40" },
    { dot: "bg-amber-500", line: "bg-amber-500/30", badge: "bg-amber-500/20 text-amber-300 border-amber-500/40" },
    { dot: "bg-emerald-500", line: "bg-emerald-500/30", badge: "bg-emerald-500/20 text-emerald-300 border-emerald-500/40" },
  ];
  const hash = marker.split("").reduce((a, c) => a + c.charCodeAt(0), 0);
  const style = colors[hash % colors.length];
  return { ...style, icon: <User className="h-3 w-3" /> };
};

interface Props {
  events: Event[];
}

const RetroTimeline = ({ events }: Props) => {
  // Group events by month, sorted chronologically
  const monthGroups = useMemo(() => {
    const sorted = [...events].sort((a, b) => {
      const dateA = a.event_date || a.created_at.slice(0, 10);
      const dateB = b.event_date || b.created_at.slice(0, 10);
      return dateA.localeCompare(dateB);
    });

    const groups = new Map<string, Event[]>();
    sorted.forEach((e) => {
      const dateStr = e.event_date || e.created_at.slice(0, 10);
      const monthKey = dateStr.slice(0, 7); // yyyy-MM
      if (!groups.has(monthKey)) groups.set(monthKey, []);
      groups.get(monthKey)!.push(e);
    });

    return Array.from(groups.entries()).map(([month, items]) => ({
      month,
      label: format(parseISO(month + "-01"), "MMMM", { locale: ptBR }),
      events: items,
    }));
  }, [events]);

  if (events.length === 0) {
    return (
      <div className="text-center py-12 text-muted-foreground">
        Nenhum evento para exibir na timeline
      </div>
    );
  }

  return (
    <div className="relative">
      {monthGroups.map((group, gi) => (
        <div key={group.month} className="mb-8 last:mb-0">
          {/* Month label */}
          <div className="flex items-center gap-3 mb-4">
            <div className="h-px flex-1 bg-border" />
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground capitalize">
              {group.label}
            </span>
            <div className="h-px flex-1 bg-border" />
          </div>

          {/* Events in this month */}
          <div className="relative ml-4 pl-6 border-l-2 border-border space-y-4">
            {group.events.map((event, ei) => {
              const style = getMemberStyle(event.marker);
              const dateStr = event.event_date || event.created_at.slice(0, 10);

              return (
                <div key={event.id} className="relative group">
                  {/* Dot on timeline */}
                  <div
                    className={cn(
                      "absolute -left-[31px] top-1.5 w-4 h-4 rounded-full border-2 border-background shadow-sm transition-transform group-hover:scale-125",
                      style.dot
                    )}
                  />

                  {/* Content */}
                  <div className="p-3 rounded-lg bg-card/60 border border-border/40 hover:border-border transition-colors">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap mb-1">
                          <h4 className="font-medium text-sm">{event.title}</h4>
                          <Badge variant="outline" className={cn("text-xs px-1.5 py-0", style.badge)}>
                            {style.icon}
                            <span className="ml-1">{event.marker}</span>
                          </Badge>
                          {event.is_in_pot && (
                            <Badge variant="secondary" className="text-xs px-1.5 py-0">
                              🫙 potinho
                            </Badge>
                          )}
                        </div>
                        {event.description && (
                          <p className="text-xs text-muted-foreground leading-relaxed mt-1">
                            {event.description}
                          </p>
                        )}
                      </div>
                      <span className="text-xs text-muted-foreground/60 flex-shrink-0 flex items-center gap-1">
                        <CalendarIcon className="h-2.5 w-2.5" />
                        {format(parseISO(dateStr), "dd/MM")}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
};

export default RetroTimeline;
