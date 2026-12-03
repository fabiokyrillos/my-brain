import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export const useTransactionOptions = (type: "income" | "expense") => {
  const table = type === "income" ? "incomes" : "expenses";

  const { data: categories = [] } = useQuery({
    queryKey: ["categories", type],
    queryFn: async () => {
      const { data, error } = await supabase
        .from(table)
        .select("category");
      
      if (error) throw error;
      return [...new Set(data.map(item => item.category))];
    },
  });

  const { data: descriptions = [] } = useQuery({
    queryKey: ["descriptions", type],
    queryFn: async () => {
      const { data, error } = await supabase
        .from(table)
        .select("description");
      
      if (error) throw error;
      return [...new Set(data.map(item => item.description))];
    },
  });

  const { data: providers = [] } = useQuery({
    queryKey: ["providers"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("incomes")
        .select("provider")
        .not("provider", "is", null);
      
      if (error) throw error;
      return [...new Set(data.map(item => item.provider).filter(Boolean))];
    },
    enabled: type === "income",
  });

  const { data: accounts = [] } = useQuery({
    queryKey: ["accounts"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("incomes")
        .select("account");
      
      if (error) throw error;
      return [...new Set(data.map(item => item.account))];
    },
    enabled: type === "income",
  });

  return {
    categories,
    descriptions,
    providers,
    accounts,
    origins: [],
  };
};
