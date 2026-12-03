import { useState, useEffect } from "react";
import { Loader2, TrendingUp, Sparkles, ExternalLink, Save } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { format, addMonths } from "date-fns";
import { ptBR } from "date-fns/locale";
import { cn } from "@/lib/utils";
import { Link } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useHouseholdId } from "@/hooks/useHousehold";

interface ForecastMonth {
  month: string;
  income: number;
  expense: number;
  balance: number;
  confidence: string;
}

interface Forecast {
  forecast: ForecastMonth[];
  summary: string;
}

interface ForecastSummaryProps {
  historicalData: Array<{
    month: string;
    income: number;
    expense: number;
    balance: number;
  }>;
}

export function ForecastSummary({ historicalData }: ForecastSummaryProps) {
  const [forecast, setForecast] = useState<Forecast | null>(null);
  const [loading, setLoading] = useState(false);
  const householdId = useHouseholdId();
  const queryClient = useQueryClient();

  // Load saved forecast
  const { data: savedForecast } = useQuery({
    queryKey: ["financial_forecast", householdId],
    queryFn: async () => {
      if (!householdId) return null;
      const { data, error } = await (supabase as any)
        .from("financial_forecasts")
        .select("*")
        .eq("household_id", householdId)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    enabled: !!householdId,
  });

  // Load saved forecast on mount
  useEffect(() => {
    if (savedForecast && !forecast) {
      setForecast({
        forecast: savedForecast.forecast_data as ForecastMonth[],
        summary: savedForecast.summary || "",
      });
    }
  }, [savedForecast]);

  const saveForecast = useMutation({
    mutationFn: async (data: Forecast) => {
      if (!householdId) throw new Error("Household não encontrado");
      const { error } = await (supabase as any)
        .from("financial_forecasts")
        .insert({
          household_id: householdId,
          forecast_data: data.forecast,
          summary: data.summary,
          forecast_months: data.forecast.length,
        });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["financial_forecast"] });
    },
  });

  const generateForecast = async () => {
    if (historicalData.length < 3) {
      toast.error("Necessário pelo menos 3 meses de dados para gerar previsão");
      return;
    }

    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("financial-forecast", {
        body: { historicalData: historicalData.slice(0, 12), months: 3 },
      });

      if (error) throw error;
      setForecast(data);
      // Auto-save
      saveForecast.mutate(data);
      toast.success("Previsão gerada e salva!");
    } catch (error: any) {
      console.error("Forecast error:", error);
      toast.error(error.message || "Erro ao gerar previsão");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-primary" />
            Previsão Financeira
          </CardTitle>
          <Link to="/financeiro/resumo">
            <Button variant="ghost" size="sm" className="text-xs">
              Ver detalhes
              <ExternalLink className="h-3 w-3 ml-1" />
            </Button>
          </Link>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {!forecast ? (
          <div className="text-center py-4">
            <p className="text-sm text-muted-foreground mb-3">
              Gere uma previsão baseada no seu histórico financeiro
            </p>
            <Button onClick={generateForecast} disabled={loading} size="sm">
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Gerando...
                </>
              ) : (
                <>
                  <TrendingUp className="h-4 w-4 mr-2" />
                  Gerar Previsão
                </>
              )}
            </Button>
          </div>
        ) : (
          <>
            <p className="text-sm text-muted-foreground">{forecast.summary}</p>
            <div className="space-y-2">
              {forecast.forecast.slice(0, 3).map((month, idx) => {
                const monthDate = addMonths(new Date(), idx + 1);
                return (
                  <div
                    key={month.month}
                    className="flex items-center justify-between p-2 rounded-lg bg-secondary/30"
                  >
                    <span className="text-sm font-medium capitalize">
                      {format(monthDate, "MMM/yy", { locale: ptBR })}
                    </span>
                    <div className="flex items-center gap-4 text-xs">
                      <span className="text-success">
                        +R$ {month.income.toLocaleString("pt-BR", { minimumFractionDigits: 0 })}
                      </span>
                      <span className="text-destructive">
                        -R$ {month.expense.toLocaleString("pt-BR", { minimumFractionDigits: 0 })}
                      </span>
                      <span
                        className={cn(
                          "font-medium",
                          month.balance >= 0 ? "text-success" : "text-destructive"
                        )}
                      >
                        {month.balance >= 0 ? "+" : ""}R$ {month.balance.toLocaleString("pt-BR", { minimumFractionDigits: 0 })}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
            {savedForecast && (
              <p className="text-xs text-muted-foreground text-center">
                Última previsão: {format(new Date(savedForecast.created_at), "dd/MM/yyyy HH:mm")}
              </p>
            )}
            <Button
              variant="outline"
              size="sm"
              className="w-full"
              onClick={() => setForecast(null)}
            >
              Gerar Nova Previsão
            </Button>
          </>
        )}
      </CardContent>
    </Card>
  );
}
