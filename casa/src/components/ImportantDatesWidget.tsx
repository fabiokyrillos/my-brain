import { useMemo } from "react";
import { Card } from "@/components/ui/card";
import { Heart, CalendarHeart } from "lucide-react";
import { useImportantDates } from "@/hooks/useImportantDates";
import { differenceInDays, parseISO, setYear, format, startOfDay } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Link } from "react-router-dom";

const ImportantDatesWidget = () => {
  const { data: dates = [] } = useImportantDates();

  const upcoming = useMemo(() => {
    const today = startOfDay(new Date());
    const thisYear = today.getFullYear();

    return dates
      .map((d) => {
        const eventDate = startOfDay(parseISO(d.event_date));
        let nextOccurrence = d.is_recurring ? setYear(eventDate, thisYear) : eventDate;
        if (d.is_recurring && nextOccurrence < today) {
          nextOccurrence = setYear(eventDate, thisYear + 1);
        }
        const daysUntil = differenceInDays(nextOccurrence, today);
        return { ...d, nextOccurrence, daysUntil };
      })
      .filter((d) => d.daysUntil >= 0)
      .sort((a, b) => a.daysUntil - b.daysUntil)
      .slice(0, 3);
  }, [dates]);

  if (dates.length === 0) return null;

  return (
    <Link to="/casa/datas-importantes">
      <Card className="p-4 border-border space-y-3 hover:border-primary/30 transition-colors cursor-pointer">
        <div className="flex items-center gap-2">
          <CalendarHeart className="h-4 w-4 text-primary" />
          <h3 className="text-sm font-semibold">Datas Importantes</h3>
        </div>

        {upcoming.length === 0 ? (
          <p className="text-xs text-muted-foreground">Nenhuma data próxima</p>
        ) : (
          <div className="space-y-2">
            {upcoming.map((d) => (
              <div key={d.id} className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Heart className="h-3.5 w-3.5 text-pink-500" />
                  <span className="text-sm">{d.title}</span>
                </div>
                <span className={`text-xs font-medium ${d.daysUntil <= 7 ? "text-primary" : "text-muted-foreground"}`}>
                  {d.daysUntil === 0 ? "Hoje! 🎉" : `em ${d.daysUntil} dia${d.daysUntil > 1 ? "s" : ""}`}
                </span>
              </div>
            ))}
          </div>
        )}
      </Card>
    </Link>
  );
};

export default ImportantDatesWidget;
