import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

// The address lives in a function secret, not in the repository: an
// unauthenticated webhook whose address is public can be fired by anyone.
const WEBHOOK_URL = Deno.env.get("NOTIFICATION_WEBHOOK_URL") ?? "";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  if (WEBHOOK_URL === "") {
    return new Response(
      JSON.stringify({ success: false, error: "NOTIFICATION_WEBHOOK_URL is not set" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, serviceRoleKey, { db: { schema: 'casa' } });

    const now = new Date();
    const currentHourUTC = now.getUTCHours();
    // BRT = UTC-3
    const currentHourBRT = (currentHourUTC - 3 + 24) % 24;

    // Check if any user has notification_hour matching current BRT hour
    const { data: settings } = await supabase
      .from("user_settings")
      .select("user_id, notification_hour");

    // If no settings exist, default to 9h BRT
    const usersToNotify: string[] = [];
    if (!settings || settings.length === 0) {
      // No settings = use default 9h
      if (currentHourBRT === 9) {
        usersToNotify.push("__all__");
      }
    } else {
      for (const s of settings) {
        if (s.notification_hour === currentHourBRT) {
          usersToNotify.push(s.user_id);
        }
      }
    }

    if (usersToNotify.length === 0) {
      return new Response(
        JSON.stringify({ success: true, skipped: true, reason: `Hour ${currentHourBRT}h BRT, no users to notify` }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const today = now;
    const todayISO = today.toISOString().split("T")[0];
    const currentDay = today.getUTCDate();

    // 1. Shopping list items (unchecked from active lists)
    const { data: activeLists } = await supabase
      .from("shopping_lists")
      .select("id, name")
      .eq("status", "active");

    let compras: { lista: string; item: string; quantidade: string | null }[] = [];
    if (activeLists && activeLists.length > 0) {
      const listIds = activeLists.map((l: any) => l.id);
      const { data: items } = await supabase
        .from("shopping_list_items")
        .select("name, quantity, list_id")
        .in("list_id", listIds)
        .eq("is_checked", false);

      if (items) {
        const listMap = Object.fromEntries(activeLists.map((l: any) => [l.id, l.name]));
        compras = items.map((i: any) => ({
          lista: listMap[i.list_id] || "Lista",
          item: i.name,
          quantidade: i.quantity,
        }));
      }
    }

    // 2. Tasks due in 1 day or 3 days (reminders) + overdue
    const { data: allTasks } = await supabase
      .from("organization")
      .select("title, next_due_date, frequency_days")
      .order("next_due_date", { ascending: true });

    const tarefas: { tarefa: string; vencimento: string; frequencia_dias: number; urgencia: string }[] = [];
    if (allTasks) {
      for (const t of allTasks) {
        const dueDate = new Date(t.next_due_date + "T00:00:00Z");
        const diffMs = dueDate.getTime() - new Date(todayISO + "T00:00:00Z").getTime();
        const diffDays = Math.round(diffMs / (1000 * 60 * 60 * 24));

        if (diffDays < 0) {
          tarefas.push({
            tarefa: t.title,
            vencimento: t.next_due_date,
            frequencia_dias: t.frequency_days,
            urgencia: `${Math.abs(diffDays)}d atrasada`,
          });
        } else if (diffDays === 0) {
          tarefas.push({
            tarefa: t.title,
            vencimento: t.next_due_date,
            frequencia_dias: t.frequency_days,
            urgencia: "vence hoje",
          });
        } else if (diffDays === 1) {
          tarefas.push({
            tarefa: t.title,
            vencimento: t.next_due_date,
            frequencia_dias: t.frequency_days,
            urgencia: "vence amanhã",
          });
        } else if (diffDays === 3) {
          tarefas.push({
            tarefa: t.title,
            vencimento: t.next_due_date,
            frequencia_dias: t.frequency_days,
            urgencia: "vence em 3 dias",
          });
        }
      }
    }

    // 3. Recurring costs: due today or tomorrow only
    const tomorrow = (currentDay % 31) + 1;
    const { data: costs } = await supabase
      .from("recurring_costs")
      .select("expense_name, expense_category, due_day, cost_type")
      .eq("is_active", true)
      .in("due_day", [currentDay, tomorrow]);

    const pagamentos = (costs || []).map((c: any) => ({
      nome: c.expense_name,
      categoria: c.expense_category,
      dia_vencimento: c.due_day,
      tipo: c.cost_type,
      urgencia: c.due_day === currentDay ? "vence hoje" : "vence amanhã",
    }));

    // 4. Retrospective events in pot
    const { data: retroEvents } = await supabase
      .from("retrospective_events")
      .select("title, marker")
      .eq("is_in_pot", true)
      .limit(10);

    const outros_alertas = (retroEvents || []).map((e: any) => ({
      tipo: "retrospectiva_pendente",
      titulo: e.title,
      marcador: e.marker,
    }));

    // Build payload
    const hasNotifications =
      compras.length > 0 ||
      tarefas.length > 0 ||
      pagamentos.length > 0 ||
      outros_alertas.length > 0;

    const payload = {
      date: todayISO,
      tem_pendencias: hasNotifications,
      resumo: hasNotifications
        ? `${compras.length} itens p/ comprar, ${tarefas.length} tarefas pendentes, ${pagamentos.length} pagamentos próximos`
        : "Nenhuma pendência para hoje. Tudo em dia! ✅",
      compras,
      tarefas,
      pagamentos,
      outros_alertas,
    };

    // Send to webhook
    const webhookRes = await fetch(WEBHOOK_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const webhookStatus = webhookRes.status;
    let webhookBody: string;
    try {
      webhookBody = await webhookRes.text();
    } catch {
      webhookBody = "";
    }

    return new Response(
      JSON.stringify({
        success: webhookStatus >= 200 && webhookStatus < 300,
        webhook_status: webhookStatus,
        webhook_response: webhookBody,
        payload,
      }),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (error: unknown) {
    console.error("Notification error:", error);
    const msg = error instanceof Error ? error.message : "Unknown error";
    return new Response(JSON.stringify({ success: false, error: msg }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
