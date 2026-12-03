import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import {
  parseDate,
  parseAmount,
  parseCSV,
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
    const userId = claimsData.claims.sub;

    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey, { db: { schema: 'casa' } });

    const { incomeCSV, expenseCSV, clearBeforeImport, dateFormat: rawDateFormat, allowDuplicates } = await req.json();
    const dateFormat: DateFormatPreference = rawDateFormat === 'MM/DD' ? 'MM/DD' : 'DD/MM';
    const skipDuplicates = !allowDuplicates;

    // Fetch household_id and display_name for the user
    const { data: membership } = await supabase
      .from('household_members')
      .select('household_id')
      .eq('user_id', userId)
      .eq('status', 'active')
      .limit(1)
      .maybeSingle();

    const householdId = membership?.household_id || null;

    const { data: profile } = await supabase
      .from('profiles')
      .select('display_name')
      .eq('user_id', userId)
      .limit(1)
      .maybeSingle();

    const createdByName = profile?.display_name || null;

    let importedIncomes = 0, importedExpenses = 0, skippedIncomes = 0, skippedExpenses = 0, failedIncomes = 0, failedExpenses = 0;
    let duplicateIncomes = 0, duplicateExpenses = 0;

    if (clearBeforeImport) {
      console.log('clearBeforeImport: deleting user data...');
      if (householdId) {
        await supabase.from('incomes').delete().eq('household_id', householdId);
        await supabase.from('expenses').delete().eq('household_id', householdId);
      } else {
        await supabase.from('incomes').delete().eq('user_id', userId);
        await supabase.from('expenses').delete().eq('user_id', userId);
      }
    }

    const normKey = (date: string, amount: number, description: string) =>
      `${date}|${amount.toFixed(2)}|${(description || '').trim().toLowerCase()}`;

    async function fetchExistingKeys(table: 'incomes' | 'expenses', dates: string[]): Promise<Set<string>> {
      const keys = new Set<string>();
      if (dates.length === 0) return keys;
      const minDate = dates.reduce((a, b) => (a < b ? a : b));
      const maxDate = dates.reduce((a, b) => (a > b ? a : b));
      const pageSize = 1000;
      let from = 0;
      while (true) {
        let q = supabase.from(table).select('date, amount, description').gte('date', minDate).lte('date', maxDate).range(from, from + pageSize - 1);
        q = householdId ? q.eq('household_id', householdId) : q.eq('user_id', userId);
        const { data, error } = await q;
        if (error) { console.error(`Error fetching existing ${table}:`, error); break; }
        if (!data || data.length === 0) break;
        for (const r of data) keys.add(normKey(r.date as string, Number(r.amount), (r.description as string) || ''));
        if (data.length < pageSize) break;
        from += pageSize;
      }
      return keys;
    }

    if (incomeCSV) {
      const rows = parseCSV(incomeCSV);
      if (rows.length < 2) { skippedIncomes = 0; } else {
        const header = rows[0];
        const colMap = buildColumnMap(header);
        const valid: Array<Record<string, unknown>> = [];
        for (let i = 1; i < rows.length; i++) {
          const row = rows[i];
          if (!colMap) { skippedIncomes++; continue; }
          const parsedDate = parseDate(row[colMap.data], dateFormat).iso;
          if (!parsedDate) { skippedIncomes++; continue; }
          const amount = parseAmount(row[colMap.valor]);
          if (Number.isNaN(amount)) { skippedIncomes++; continue; }
          valid.push({
            date: parsedDate,
            account: colMap.conta !== undefined ? (row[colMap.conta] || '') : '',
            provider: colMap.fornecedor !== undefined ? (row[colMap.fornecedor] || '') : '',
            description: colMap.descricao !== undefined ? (row[colMap.descricao] || '') : '',
            category: colMap.categoria !== undefined ? (row[colMap.categoria] || 'Outros') : 'Outros',
            amount,
            user_id: userId,
            household_id: householdId,
            created_by_name: createdByName,
          });
        }
        let toInsert = valid;
        if (skipDuplicates) {
          const existing = await fetchExistingKeys('incomes', valid.map((r) => r.date as string));
          const seenInBatch = new Set<string>();
          toInsert = [];
          for (const r of valid) {
            const key = normKey(r.date as string, r.amount as number, (r.description as string) || '');
            if (existing.has(key) || seenInBatch.has(key)) { duplicateIncomes++; continue; }
            seenInBatch.add(key);
            toInsert.push(r);
          }
        }
        const chunkSize = 300;
        for (let start = 0; start < toInsert.length; start += chunkSize) {
          const chunk = toInsert.slice(start, start + chunkSize);
          try {
            const { error } = await supabase.from('incomes').insert(chunk);
            if (error) {
              console.error('Batch insert error incomes, retrying row-by-row:', error);
              for (const row of chunk) {
                const { error: rowErr } = await supabase.from('incomes').insert(row);
                if (rowErr) { failedIncomes++; console.error('Row insert error incomes:', rowErr, row); }
                else { importedIncomes++; }
              }
            } else { importedIncomes += chunk.length; }
          } catch (_e) { failedIncomes += chunk.length; }
        }
      }
    }

    if (expenseCSV) {
      const rows = parseCSV(expenseCSV);
      if (rows.length < 2) { skippedExpenses = 0; } else {
        const header = rows[0];
        const colMap = buildColumnMap(header);
        const valid: Array<Record<string, unknown>> = [];
        for (let i = 1; i < rows.length; i++) {
          const row = rows[i];
          if (!colMap) { skippedExpenses++; continue; }
          const parsedDate = parseDate(row[colMap.data], dateFormat).iso;
          if (!parsedDate) { skippedExpenses++; continue; }
          const amount = parseAmount(row[colMap.valor]);
          if (Number.isNaN(amount)) { skippedExpenses++; continue; }
          const rawType = colMap.tipo !== undefined ? (row[colMap.tipo] || 'Despesa') : 'Despesa';
          const normalizedType = ['Despesa', 'Aporte'].includes(rawType) ? rawType : 'Despesa';
          valid.push({
            date: parsedDate,
            description: colMap.descricao !== undefined ? (row[colMap.descricao] || '') : '',
            category: colMap.categoria !== undefined ? (row[colMap.categoria] || 'Outros') : 'Outros',
            origin: colMap.origem !== undefined ? (row[colMap.origem] || '') : '',
            amount,
            type: normalizedType,
            user_id: userId,
            household_id: householdId,
            created_by_name: createdByName,
          });
        }
        let toInsert = valid;
        if (skipDuplicates) {
          const existing = await fetchExistingKeys('expenses', valid.map((r) => r.date as string));
          const seenInBatch = new Set<string>();
          toInsert = [];
          for (const r of valid) {
            const key = normKey(r.date as string, r.amount as number, (r.description as string) || '');
            if (existing.has(key) || seenInBatch.has(key)) { duplicateExpenses++; continue; }
            seenInBatch.add(key);
            toInsert.push(r);
          }
        }
        const chunkSize = 300;
        for (let start = 0; start < toInsert.length; start += chunkSize) {
          const chunk = toInsert.slice(start, start + chunkSize);
          try {
            const { error } = await supabase.from('expenses').insert(chunk);
            if (error) {
              console.error('Batch insert error expenses, retrying row-by-row:', error);
              for (const row of chunk) {
                const { error: rowErr } = await supabase.from('expenses').insert(row);
                if (rowErr) { failedExpenses++; console.error('Row insert error expenses:', rowErr, row); }
                else { importedExpenses++; }
              }
            } else { importedExpenses += chunk.length; }
          } catch (_e) { failedExpenses += chunk.length; }
        }
      }
    }

    return new Response(JSON.stringify({
      success: true,
      imported: { incomes: importedIncomes, expenses: importedExpenses },
      duplicates: { incomes: duplicateIncomes, expenses: duplicateExpenses },
      details: {
        incomes: { imported: importedIncomes, skipped: skippedIncomes, failed: failedIncomes, duplicates: duplicateIncomes },
        expenses: { imported: importedExpenses, skipped: skippedExpenses, failed: failedExpenses, duplicates: duplicateExpenses },
      }
    }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

  } catch (error) {
    console.error('Error in import-csv function:', error);
    return new Response(JSON.stringify({ error: 'Erro na importação' }), { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  }
});
