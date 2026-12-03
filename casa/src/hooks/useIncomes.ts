import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

const PAGE_SIZE = 1000;

export const useIncomes = (startDate?: string, endDate?: string, searchTerm?: string, category?: string) => {
  return useQuery({
    queryKey: ["incomes", startDate, endDate, searchTerm, category],
    queryFn: async () => {
      const allRows: any[] = [];
      let from = 0;

      while (true) {
        let query = supabase
          .from("incomes")
          .select("*")
          .order("date", { ascending: false })
          .range(from, from + PAGE_SIZE - 1);

        if (startDate && endDate) {
          query = query.gte("date", startDate).lte("date", endDate);
        }

        if (searchTerm) {
          query = query.or(`description.ilike.%${searchTerm}%,category.ilike.%${searchTerm}%,provider.ilike.%${searchTerm}%,account.ilike.%${searchTerm}%`);
        }

        if (category && category !== "all") {
          query = query.eq("category", category);
        }

        const { data, error } = await query;
        if (error) throw error;

        const pageRows = data || [];
        allRows.push(...pageRows);

        if (pageRows.length < PAGE_SIZE) {
          break;
        }

        from += PAGE_SIZE;
      }

      return { data: allRows, count: allRows.length };
    },
  });
};
