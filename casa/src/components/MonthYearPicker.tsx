import { useState } from "react";
import { format, setMonth, setYear } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

interface MonthYearPickerProps {
  currentDate: Date;
  onDateChange: (date: Date) => void;
}

const MONTHS = [
  "Jan", "Fev", "Mar", "Abr", "Mai", "Jun",
  "Jul", "Ago", "Set", "Out", "Nov", "Dez",
];

export function MonthYearPicker({ currentDate, onDateChange }: MonthYearPickerProps) {
  const [open, setOpen] = useState(false);
  const [viewYear, setViewYear] = useState(currentDate.getFullYear());

  const selectedMonth = currentDate.getMonth();
  const selectedYear = currentDate.getFullYear();

  const handleSelect = (monthIndex: number) => {
    const newDate = setMonth(setYear(currentDate, viewYear), monthIndex);
    onDateChange(newDate);
    setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={(o) => { setOpen(o); if (o) setViewYear(selectedYear); }}>
      <PopoverTrigger asChild>
        <Button variant="ghost" className="text-lg font-medium min-w-[140px] capitalize">
          {format(currentDate, "MMMM yyyy", { locale: ptBR })}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[280px] p-4" align="center">
        <div className="flex items-center justify-between mb-4">
          <Button variant="ghost" size="icon" onClick={() => setViewYear(viewYear - 1)}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <span className="font-semibold text-sm">{viewYear}</span>
          <Button variant="ghost" size="icon" onClick={() => setViewYear(viewYear + 1)}>
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {MONTHS.map((month, idx) => {
            const isSelected = idx === selectedMonth && viewYear === selectedYear;
            return (
              <Button
                key={month}
                variant={isSelected ? "default" : "ghost"}
                size="sm"
                className={cn("text-sm", isSelected && "font-bold")}
                onClick={() => handleSelect(idx)}
              >
                {month}
              </Button>
            );
          })}
        </div>
      </PopoverContent>
    </Popover>
  );
}
