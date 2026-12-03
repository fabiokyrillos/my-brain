import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import {
  parseDate,
  parseAmount,
  parseCSV,
  detectType,
  buildColumnMap,
  type DateFormatPreference,
} from "../_shared/csv.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return new Response(JSON.stringify({ error: 'Missing authorization header' }), { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const authClient = createClient(supabaseUrl, supabaseAnonKey, { db: { schema: 'casa' }, global: { headers: { Authorization: authHeader } } });

    const token = authHeader.replace('Bearer ', '');
    const { data: claimsData, error: claimsError } = await authClient.auth.getClaims(token);
    if (claimsError || !claimsData?.claims) {
      return new Response(JSON.stringify({ error: 'Invalid or expired token' }), { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    const body = await req.json();
    const csv: string = body?.csv;
    const dateFormat: DateFormatPreference = body?.dateFormat === 'MM/DD' ? 'MM/DD' : 'DD/MM';
    if (!csv || typeof csv !== 'string') {
      return new Response(JSON.stringify({ error: 'CSV inválido ou ausente' }), { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    const rows = parseCSV(csv);
    if (rows.length < 2) {
      return new Response(JSON.stringify({ error: 'CSV sem conteúdo' }), { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    const header = rows[0];
    const type = detectType(header);
    const colMap = buildColumnMap(header);
    let valid = 0, invalid = 0, ambiguous = 0;
    const issues: Array<{ row: number; errors: string[]; sample?: string[] }> = [];
    const ambiguousSamples: Array<{ row: number; rawDate: string; resolvedDate: string }> = [];
    const preview: Array<{ row: number; rawDate: string; resolvedDate: string; ambiguous: boolean; rawAmount: string; resolvedAmount: number }> = [];

    for (let i = 1; i < rows.length; i++) {
      const r = rows[i];
      const errors: string[] = [];

      if (type === 'unknown') {
        errors.push('Cabeçalho não reconhecido.');
      } else if (!colMap) {
        errors.push('Não foi possível mapear as colunas (faltam "Data" ou "Valor").');
      } else {
        const dateVal = r[colMap.data];
        const valorVal = r[colMap.valor];
        const descVal = colMap.descricao !== undefined ? r[colMap.descricao] : undefined;
        const catVal = colMap.categoria !== undefined ? r[colMap.categoria] : undefined;

        const dateResult = parseDate(dateVal, dateFormat);
        const amount = parseAmount(valorVal);

        if (!dateResult.iso) errors.push(`Data inválida: "${dateVal}"`);
        if (Number.isNaN(amount)) errors.push(`Valor inválido: "${valorVal}"`);
        if (descVal !== undefined && !descVal) errors.push('Descrição vazia');
        if (catVal !== undefined && !catVal) errors.push('Categoria vazia');

        if (type === 'expense') {
          const origemVal = colMap.origem !== undefined ? r[colMap.origem] : undefined;
          if (origemVal !== undefined && !origemVal) errors.push('Origem vazia');
        } else if (type === 'income') {
          const contaVal = colMap.conta !== undefined ? r[colMap.conta] : undefined;
          if (contaVal !== undefined && !contaVal) errors.push('Conta vazia');
        }

        if (errors.length === 0 && dateResult.ambiguous) {
          ambiguous++;
          if (ambiguousSamples.length < 200) {
            ambiguousSamples.push({ row: i + 1, rawDate: dateVal, resolvedDate: dateResult.iso });
          }
        }

        if (errors.length === 0 && preview.length < 20) {
          preview.push({
            row: i + 1,
            rawDate: dateVal,
            resolvedDate: dateResult.iso!,
            ambiguous: dateResult.ambiguous,
            rawAmount: valorVal,
            resolvedAmount: amount,
          });
        }
      }

      if (errors.length) { invalid++; if (issues.length < 200) issues.push({ row: i + 1, errors, sample: r }); }
      else { valid++; }
    }

    return new Response(JSON.stringify({
      success: true,
      detectedType: type,
      totalRows: Math.max(rows.length - 1, 0),
      validRows: valid,
      invalidRows: invalid,
      ambiguousRows: ambiguous,
      dateFormat,
      header,
      issues,
      ambiguousSamples,
      preview,
    }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  } catch (error) {
    console.error('Error in analyze-csv function:', error);
    return new Response(JSON.stringify({ error: 'Erro na análise' }), { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  }
});
