import { createContext, useContext, useState, useEffect, ReactNode } from "react";
import { format, startOfMonth } from "date-fns";

interface DateFilterState {
  startDate: string;
  endDate: string;
  preset: string;
}

interface DateFilterContextType {
  dateFilter: DateFilterState;
  setDateFilter: (startDate: string, endDate: string, preset: string) => void;
}

const DateFilterContext = createContext<DateFilterContextType | undefined>(undefined);

const STORAGE_KEY = "dateFilterState";

export const DateFilterProvider = ({ children }: { children: ReactNode }) => {
  const [dateFilter, setDateFilterState] = useState<DateFilterState>(() => {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      try {
        return JSON.parse(stored);
      } catch {
        // fallback to default
      }
    }
    const today = new Date();
    return {
      startDate: format(startOfMonth(today), "yyyy-MM-dd"),
      endDate: format(today, "yyyy-MM-dd"),
      preset: "current-month",
    };
  });

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(dateFilter));
  }, [dateFilter]);

  const setDateFilter = (startDate: string, endDate: string, preset: string) => {
    setDateFilterState({ startDate, endDate, preset });
  };

  return (
    <DateFilterContext.Provider value={{ dateFilter, setDateFilter }}>
      {children}
    </DateFilterContext.Provider>
  );
};

export const useDateFilter = () => {
  const context = useContext(DateFilterContext);
  if (!context) {
    throw new Error("useDateFilter must be used within a DateFilterProvider");
  }
  return context;
};
