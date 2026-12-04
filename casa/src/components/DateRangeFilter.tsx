import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CalendarIcon, X } from "lucide-react";
import { format, startOfYear, endOfYear, startOfMonth, endOfMonth, subYears, subMonths, subDays } from "date-fns";
import { ptBR } from "date-fns/locale";
import { cn } from "@/lib/utils";
import { useDateFilter } from "@/contexts/DateFilterContext";

interface DateRangeFilterProps {
  onDateRangeChange: (startDate: string, endDate: string) => void;
  onClearFilters?: () => void;
}

export const DateRangeFilter = ({ onDateRangeChange, onClearFilters }: DateRangeFilterProps) => {
  const { dateFilter, setDateFilter } = useDateFilter();
  const [selectedPreset, setSelectedPreset] = useState<string>(dateFilter.preset);
  const [customStartDate, setCustomStartDate] = useState<Date>();
  const [customEndDate, setCustomEndDate] = useState<Date>();
  const [isStartOpen, setIsStartOpen] = useState(false);
  const [isEndOpen, setIsEndOpen] = useState(false);

  // Initialize with stored filter on mount
  useEffect(() => {
    onDateRangeChange(dateFilter.startDate, dateFilter.endDate);
  }, []);

  const handlePresetChange = (value: string) => {
    setSelectedPreset(value);
    const today = new Date();
    let startDate: Date;
    let endDate: Date;

    switch (value) {
      case "current-month":
        startDate = startOfMonth(today);
        endDate = endOfMonth(today); // Changed to end of month to include future transactions
        break;
      case "previous-month": {
        const previousMonth = subMonths(today, 1);
        startDate = startOfMonth(previousMonth);
        endDate = endOfMonth(previousMonth);
        break;
      }
      case "last-7-days":
        startDate = subDays(today, 7);
        endDate = today;
        break;
      case "last-30-days":
        startDate = subDays(today, 30);
        endDate = today;
        break;
      case "last-90-days":
        startDate = subDays(today, 90);
        endDate = today;
        break;
      case "current-year":
        startDate = startOfYear(today);
        endDate = endOfYear(today); // Changed to end of year to include future transactions
        break;
      case "previous-year": {
        const previousYear = subYears(today, 1);
        startDate = startOfYear(previousYear);
        endDate = endOfYear(previousYear);
        break;
      }
      case "ytd":
        startDate = startOfYear(today);
        endDate = today;
        break;
      case "all":
        // Use a very old start date and far future end date
        startDate = new Date(2000, 0, 1);
        endDate = new Date(2099, 11, 31);
        break;
      case "custom":
        return; // Don't auto-apply for custom
      default:
        startDate = startOfMonth(today);
        endDate = endOfMonth(today);
    }

    const startFormatted = format(startDate, "yyyy-MM-dd");
    const endFormatted = format(endDate, "yyyy-MM-dd");
    setDateFilter(startFormatted, endFormatted, value);
    onDateRangeChange(startFormatted, endFormatted);
  };

  const handleCustomDateChange = () => {
    if (customStartDate && customEndDate) {
      const startFormatted = format(customStartDate, "yyyy-MM-dd");
      const endFormatted = format(customEndDate, "yyyy-MM-dd");
      setDateFilter(startFormatted, endFormatted, "custom");
      onDateRangeChange(startFormatted, endFormatted);
    }
  };

  const handleClearFilters = () => {
    const today = new Date();
    const startDate = startOfMonth(today);
    const endDate = endOfMonth(today);
    const startFormatted = format(startDate, "yyyy-MM-dd");
    const endFormatted = format(endDate, "yyyy-MM-dd");
    
    setSelectedPreset("current-month");
    setCustomStartDate(undefined);
    setCustomEndDate(undefined);
    setDateFilter(startFormatted, endFormatted, "current-month");
    onDateRangeChange(startFormatted, endFormatted);
    onClearFilters?.();
  };

  const showClearButton = selectedPreset !== "current-month" || onClearFilters;

  return (
    <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center">
      <Select value={selectedPreset} onValueChange={handlePresetChange}>
        <SelectTrigger className="w-full sm:w-[200px]">
          <SelectValue placeholder="Selecionar período" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="current-month">Mês atual</SelectItem>
          <SelectItem value="previous-month">Mês anterior</SelectItem>
          <SelectItem value="last-7-days">Últimos 7 dias</SelectItem>
          <SelectItem value="last-30-days">Últimos 30 dias</SelectItem>
          <SelectItem value="last-90-days">Últimos 90 dias</SelectItem>
          <SelectItem value="current-year">Ano atual</SelectItem>
          <SelectItem value="previous-year">Ano anterior</SelectItem>
          <SelectItem value="ytd">YTD</SelectItem>
          <SelectItem value="all">Tudo</SelectItem>
          <SelectItem value="custom">Personalizado</SelectItem>
        </SelectContent>
      </Select>

      {selectedPreset === "custom" && (
        <div className="flex flex-col sm:flex-row gap-2 flex-1">
          <Popover open={isStartOpen} onOpenChange={setIsStartOpen}>
            <PopoverTrigger asChild>
              <Button
                variant="outline"
                className={cn(
                  "justify-start text-left font-normal flex-1",
                  !customStartDate && "text-muted-foreground"
                )}
              >
                <CalendarIcon className="mr-2 h-4 w-4" />
                {customStartDate ? format(customStartDate, "dd/MM/yyyy") : "Data inicial"}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="start">
              <Calendar
                mode="single"
                selected={customStartDate}
                onSelect={(date) => {
                  setCustomStartDate(date);
                  setIsStartOpen(false);
                }}
                disabled={(date) => {
                  if (customEndDate) {
                    const dateTime = new Date(date).setHours(0, 0, 0, 0);
                    const endDateTime = new Date(customEndDate).setHours(0, 0, 0, 0);
                    if (dateTime > endDateTime) return true;
                  }
                  return false;
                }}
                initialFocus
                className="pointer-events-auto"
              />
            </PopoverContent>
          </Popover>

          <Popover open={isEndOpen} onOpenChange={setIsEndOpen}>
            <PopoverTrigger asChild>
              <Button
                variant="outline"
                className={cn(
                  "justify-start text-left font-normal flex-1",
                  !customEndDate && "text-muted-foreground"
                )}
              >
                <CalendarIcon className="mr-2 h-4 w-4" />
                {customEndDate ? format(customEndDate, "dd/MM/yyyy") : "Data final"}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="start">
              <Calendar
                mode="single"
                selected={customEndDate}
                onSelect={(date) => {
                  setCustomEndDate(date);
                  setIsEndOpen(false);
                }}
                disabled={(date) => {
                  if (customStartDate) {
                    const dateTime = new Date(date).setHours(0, 0, 0, 0);
                    const startDateTime = new Date(customStartDate).setHours(0, 0, 0, 0);
                    if (dateTime < startDateTime) return true;
                  }
                  return false;
                }}
                initialFocus
                className="pointer-events-auto"
              />
            </PopoverContent>
          </Popover>

          <Button onClick={handleCustomDateChange} disabled={!customStartDate || !customEndDate}>
            Aplicar
          </Button>
        </div>
      )}

      {showClearButton && (
        <Button
          variant="ghost"
          size="sm"
          onClick={handleClearFilters}
          className="gap-1 text-muted-foreground hover:text-foreground"
        >
          <X className="h-4 w-4" />
          <span className="hidden sm:inline">Limpar</span>
        </Button>
      )}
    </div>
  );
};
