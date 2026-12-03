import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Authenticate user
    const authHeader = req.headers.get('Authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return new Response(JSON.stringify({ error: 'Missing authorization header' }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const authClient = createClient(supabaseUrl, supabaseAnonKey, { db: { schema: 'casa' }, global: { headers: { Authorization: authHeader } } });

    const token = authHeader.replace('Bearer ', '');
    const { data: claimsData, error: claimsError } = await authClient.auth.getClaims(token);
    if (claimsError || !claimsData?.claims) {
      return new Response(JSON.stringify({ error: 'Invalid or expired token' }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const { historicalData, months } = await req.json();
    
    const OPENAI_API_KEY = Deno.env.get("OPENAI_API_KEY");
    if (!OPENAI_API_KEY) {
      throw new Error("OPENAI_API_KEY is not configured");
    }

    const systemPrompt = `Você é um assistente financeiro especializado em análise e previsão de dados financeiros pessoais. 
Analise os dados históricos fornecidos e gere previsões realistas para os próximos ${months} meses.
Retorne APENAS um JSON válido sem markdown, sem explicações adicionais, no seguinte formato:
{
  "forecast": [
    {
      "month": "2024-11",
      "income": 10000,
      "expense": 7500,
      "balance": 2500,
      "confidence": "high",
      "insights": "Breve explicação do mês"
    }
  ],
  "summary": "Resumo geral das previsões em 2-3 frases"
}`;

    const userPrompt = `Dados históricos de receitas e despesas por mês:
${JSON.stringify(historicalData, null, 2)}

Gere previsões realistas para os próximos ${months} meses considerando:
- Tendências sazonais visíveis nos dados
- Variações médias de receita e despesa
- Padrões de crescimento ou redução
- Meses com comportamentos atípicos

Retorne apenas o JSON no formato especificado.`;

    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${OPENAI_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model: Deno.env.get("OPENAI_MODEL") ?? "gpt-4o-mini", messages: [{ role: "system", content: systemPrompt }, { role: "user", content: userPrompt }], temperature: 0.7 }),
    });

    if (!response.ok) {
      if (response.status === 429) return new Response(JSON.stringify({ error: "Limite de requisições excedido." }), { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      if (response.status === 402) return new Response(JSON.stringify({ error: "Créditos insuficientes." }), { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      return new Response(JSON.stringify({ error: "Erro ao gerar previsão" }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const data = await response.json();
    const content = data.choices[0].message.content;
    
    let jsonContent = content;
    const jsonMatch = content.match(/```json\n([\s\S]*?)\n```/);
    if (jsonMatch) { jsonContent = jsonMatch[1]; }
    else { const codeMatch = content.match(/```\n([\s\S]*?)\n```/); if (codeMatch) { jsonContent = codeMatch[1]; } }
    
    const forecast = JSON.parse(jsonContent);
    return new Response(JSON.stringify(forecast), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (error) {
    console.error("Error in financial-forecast:", error);
    return new Response(JSON.stringify({ error: "Erro ao gerar previsão" }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
