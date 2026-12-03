import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

const ITEMS_PER_PAGE = 50;

export type SortDirection = "asc" | "desc" | null;

export const usePaginatedIncomes = (
  page: number, 
  startDate?: string, 
  endDate?: string,
  searchTerm?: string,
  category?: string,
  sortColumn?: string,
  sortDirection?: SortDirection
) => {
  return useQuery({
    queryKey: ["incomes", "paginated", page, startDate, endDate, searchTerm, category, sortColumn, sortDirection],
    queryFn: async () => {
      const from = page * ITEMS_PER_PAGE;
      const to = from + ITEMS_PER_PAGE - 1;

      let query = supabase
        .from("incomes")
        .select("*", { count: "exact" });

      // Apply sorting
      if (sortColumn && sortDirection) {
        query = query.order(sortColumn, { ascending: sortDirection === "asc" });
      } else {
        query = query.order("date", { ascending: false });
      }

      query = query.range(from, to);

      if (startDate && endDate) {
        query = query.gte("date", startDate).lte("date", endDate);
      }

      if (searchTerm) {
        query = query.or(`description.ilike.%${searchTerm}%,category.ilike.%${searchTerm}%,provider.ilike.%${searchTerm}%,account.ilike.%${searchTerm}%`);
      }

      if (category && category !== "all") {
        query = query.eq("category", category);
      }

      const { data, error, count } = await query;
      if (error) throw error;

      return {
        data: data || [],
        count: count || 0,
        totalPages: Math.ceil((count || 0) / ITEMS_PER_PAGE),
      };
    },
  });
};
