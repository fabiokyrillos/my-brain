import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type OpenAI from "openai";
import { backfillEmbeddings, confirmSuggestion, dismissSuggestion, embedEntry, setEntryPeople } from "@/lib/data";
import { embed, toVector } from "@/lib/ai/openai";
import { addDays, isDate, localParts, spokenWhen, startOfDay, todayLocal, zonedInstant } from "@/lib/time";
import {
  AREA_KEYS,
  KIND_KEYS,
  MONEY_KIND_KEYS,
  PAYMENT_METHOD_KEYS,
  RECURRENCE_KEYS,
  isCardInstalment,
  isNamedPerson,
  oneOf,
  visibilityOf,
} from "@/lib/vocab";
import * as finance from "@/lib/finance";

/** What one turn of the agent did, kept for the assistant's message (`messages.data`). */
export type Turn = {
  db: SupabaseClient;
  userId: string;
  timezone: string;
  channel: "app" | "whatsapp";
  rawText: string;
  conversationId: string;
  saved: string[];
  reminders: string[];
  proposals: string[];
  found: Set<string>;
  completed: string[];
  /** The finance categories, read once per turn (the tool description lists them). */
  categories: finance.Category[];
};

const MAX_ENTRIES_PER_MESSAGE = 5;

const nullable = (schema: Record<string, unknown>) => ({ anyOf: [schema, { type: "null" }] });
const date = { type: "string", description: "Local date, YYYY-MM-DD." };
const time = nullable({ type: "string", description: "Local time, HH:MM (24h). Null when none was said." });
const visibility = {
  type: "string",
  enum: ["private", "household"],
  description: "household only when the person says it concerns the household or the couple; otherwise private.",
};
const reminderParams = {
  type: "object",
  additionalProperties: false,
  required: ["title", "notes", "date", "time", "recurrence", "visibility", "entry_id"],
  properties: {
    title: { type: "string", description: "Short title in Portuguese." },
    notes: nullable({ type: "string" }),
    date,
    time,
    recurrence: { type: "string", enum: RECURRENCE_KEYS },
    visibility,
    entry_id: nullable({ type: "string", description: "Id of an entry saved in this turn that this reminder follows from." }),
  },
};

function tool(name: string, description: string, parameters: Record<string, unknown>): OpenAI.Responses.FunctionTool {
  return { type: "function", name, description, parameters, strict: true };
}

const moneyFilters = {
  category: nullable({ type: "string", description: "A category name from the list above, exactly as the person named it. Null otherwise." }),
  method: nullable({ type: "string", enum: PAYMENT_METHOD_KEYS, description: "Payment method, only when the person named one." }),
  query: nullable({
    type: "string",
    description: "A word to find in the description (mercado, gasolina, restaurante, a shop's name) when it is not a category name.",
  }),
  include_future: { type: "boolean", description: "True only for questions about the future (instalments still to come)." },
};

/** The finance tools; their description lists the categories as they are in the table now. */
function financeTools(categories: finance.Category[]) {
  const names = (kind: string) =>
    categories.filter((c) => c.kind === kind && c.is_active).map((c) => c.name).join(", ") || "none yet";
  return [
    tool(
      "finance_totals",
      `Money totals for a period, from the database. kind expense (gastos), income (receitas) or balance (received, spent and their difference; group is ignored). Totals stop at today unless include_future. Expense categories: ${names("expense")}. Income categories: ${names("income")}.`,
      {
        type: "object",
        additionalProperties: false,
        required: ["from", "to", "group", "kind", ...Object.keys(moneyFilters)],
        properties: {
          from: { ...date, description: "First local date included (YYYY-MM-DD)." },
          to: { ...date, description: "Last local date included (YYYY-MM-DD)." },
          group: { type: "string", enum: ["total", "category", "month", "method", "description"] },
          kind: { type: "string", enum: [...MONEY_KIND_KEYS, "balance"] },
          ...moneyFilters,
        },
      },
    ),
    tool("finance_list", "The transactions behind a figure, newest first, with the same filters as finance_totals.", {
      type: "object",
      additionalProperties: false,
      required: ["from", "to", "kind", ...Object.keys(moneyFilters), "limit"],
      properties: {
        from: { ...date, description: "First local date included (YYYY-MM-DD)." },
        to: { ...date, description: "Last local date included (YYYY-MM-DD)." },
        kind: nullable({ type: "string", enum: MONEY_KIND_KEYS }),
        ...moneyFilters,
        limit: nullable({ type: "integer", description: "1 to 30, default 10." }),
      },
    }),
    tool(
      "installments",
      "Card purchases paid in instalments: paid, remaining, the amount still to pay and the last month. Open plans unless only_open is false.",
      {
        type: "object",
        additionalProperties: false,
        required: ["query", "only_open"],
        properties: {
          query: nullable({ type: "string", description: "Part of the purchase's description; null for all." }),
          only_open: { type: "boolean" },
        },
      },
    ),
  ];
}

/** Every tool the model is given for one turn. */
export function tools(categories: finance.Category[]) {
  return [...TOOLS, ...financeTools(categories)];
}

const TOOLS: OpenAI.Responses.FunctionTool[] = [
  tool(
    "save_entry",
    "Save something the person states: what happened, was decided, was asked of them, or that they want to keep. Not for a request to be reminded: that is set_reminder alone, unless the message also states something that happened or was decided. One call per unrelated fact (at most five per message). The original text is attached by the server.",
    {
      type: "object",
      additionalProperties: false,
      required: ["summary", "kind", "area", "date", "time", "visibility", "people"],
      properties: {
        summary: { type: "string", description: "One short sentence in Portuguese, third person free." },
        kind: { type: "string", enum: KIND_KEYS },
        area: nullable({ type: "string", enum: AREA_KEYS }),
        date: { ...date, description: "Local date when it happened (YYYY-MM-DD), resolved against today." },
        time,
        visibility,
        people: {
          type: "array",
          items: { type: "string" },
          description:
            "Proper names of the individuals involved, as said. Never a group or a role (o time, a equipe, o cliente, o dentista, meu chefe, minha esposa).",
        },
      },
    },
  ),
  tool(
    "search_entries",
    "Search what the person recorded. With no query it lists by date within the filters. Returns the rows and their count; each row's when is ready to show.",
    {
      type: "object",
      additionalProperties: false,
      required: ["query", "from", "to", "area", "kind", "person", "limit"],
      properties: {
        query: nullable({ type: "string", description: "Words to look for, in Portuguese. Null to list by date." }),
        from: nullable({ ...date, description: "First local date included." }),
        to: nullable({ ...date, description: "Last local date included." }),
        area: nullable({ type: "string", enum: AREA_KEYS }),
        kind: nullable({ type: "string", enum: KIND_KEYS }),
        person: nullable({ type: "string", description: "Name of a person the entries must involve." }),
        limit: nullable({ type: "integer", description: "1 to 50, default 12." }),
      },
    },
  ),
  tool(
    "set_reminder",
    "Create a reminder the person explicitly asked for. Created at once. When the whole message is the request to be reminded, this is the only call: save no entry.",
    reminderParams,
  ),
  tool(
    "suggest_reminder",
    "Propose a reminder implied by a note with a future date, when the person did not ask for one. The person confirms or dismisses it.",
    reminderParams,
  ),
  tool("list_reminders", "List open reminders by due date.", {
    type: "object",
    additionalProperties: false,
    required: ["until"],
    properties: { until: nullable({ ...date, description: "Last local date included; null for all open reminders." }) },
  }),
  tool("complete_reminder", "Mark a reminder done (a recurring one moves to its next date). Use an id from list_reminders.", {
    type: "object",
    additionalProperties: false,
    required: ["id"],
    properties: { id: { type: "string" } },
  }),
  tool(
    "undo_last",
    "Remove what your most recent saving message in this conversation created (its entries and reminders). Only when the person asks to undo (\"desfazer\", \"apaga isso\", \"não era isso\").",
    { type: "object", additionalProperties: false, required: [], properties: {} },
  ),
  tool(
    "resolve_suggestion",
    "The person answered yes or no to the latest reminder you suggested in this conversation: create it (accept true) or dismiss it (accept false).",
    {
      type: "object",
      additionalProperties: false,
      required: ["accept"],
      properties: { accept: { type: "boolean" } },
    },
  ),
];

type Args = Record<string, unknown>;
const str = (v: unknown, max = 500) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null);

/** Each date goes back to the model ready to show, never as YYYY-MM-DD (see `spokenWhen`). */
const when = (iso: string, timezone: string) => spokenWhen(iso, timezone, false);
const due = (iso: string, timezone: string) => spokenWhen(iso, timezone);

async function saveEntry(turn: Turn, a: Args) {
  if (turn.saved.length >= MAX_ENTRIES_PER_MESSAGE) {
    return { error: "At most five entries per message." };
  }
  const summary = str(a.summary, 300);
  const day = isDate(a.date) ? a.date : localParts(new Date(), turn.timezone).date;
  const vis = visibilityOf(a.visibility);
  const { data, error } = await turn.db
    .from("entries")
    .insert({
      owner_id: turn.userId,
      visibility: vis,
      occurred_at: zonedInstant(day, str(a.time), turn.timezone).toISOString(),
      source: turn.channel,
      kind: oneOf(KIND_KEYS, a.kind) ?? "note",
      area: oneOf(AREA_KEYS, a.area),
      raw_text: turn.rawText, // the person's message exactly as typed; never from the model
      summary,
    })
    .select("id, occurred_at")
    .single();
  if (error || !data) return { error: "Could not save." };

  turn.saved.push(data.id);
  const names = Array.isArray(a.people)
    ? a.people.filter((n): n is string => typeof n === "string" && isNamedPerson(n))
    : [];
  await setEntryPeople(turn.db, turn.userId, data.id, names, vis);
  await embedEntry(turn.db, data.id, summary, turn.rawText);
  return { saved: true, id: data.id, when: when(data.occurred_at, turn.timezone) };
}

async function searchEntries(turn: Turn, a: Args) {
  const query = str(a.query, 300);
  let person: string | null = null;
  const personName = str(a.person, 80);
  if (personName) {
    const { data } = await turn.db
      .from("people")
      .select("id, owner_id")
      .ilike("name", personName.replace(/[\\%_]/g, (c) => `\\${c}`));
    const match = data?.find((p) => p.owner_id === turn.userId) ?? data?.[0];
    if (!match) return { count: 0, rows: [], note: `No person named ${personName} was recorded.` };
    person = match.id;
  }

  const vectors = query ? await embed([query]) : null;
  const limit = typeof a.limit === "number" ? Math.min(Math.max(Math.trunc(a.limit), 1), 50) : 12;
  const { data, error } = await turn.db.rpc("search_entries", {
    p_query: query,
    p_embedding: vectors ? toVector(vectors[0]) : null,
    p_from: isDate(a.from) ? startOfDay(a.from, turn.timezone).toISOString() : null,
    p_to: isDate(a.to) ? startOfDay(addDays(a.to, 1), turn.timezone).toISOString() : null,
    p_area: oneOf(AREA_KEYS, a.area),
    p_kind: oneOf(KIND_KEYS, a.kind),
    p_person_id: person,
    p_limit: limit,
  });
  if (error) return { error: "Search failed." };

  const rows = (data ?? []) as Array<Record<string, string>>;
  rows.forEach((r) => turn.found.add(r.id));
  return {
    count: rows.length,
    limit,
    rows: rows.map((r) => ({
      id: r.id,
      when: when(r.occurred_at, turn.timezone),
      kind: r.kind,
      area: r.area,
      summary: r.summary,
      original: r.raw_text.slice(0, 800),
      visibility: r.visibility,
      recorded_by: r.owner_id === turn.userId ? "me" : "spouse",
    })),
  };
}

function reminderRow(turn: Turn, a: Args) {
  const title = str(a.title, 200);
  if (!title || !isDate(a.date)) return { error: "A reminder needs a title and a date." } as const;
  if (isCardInstalment(`${title} ${str(a.notes) ?? ""}`)) {
    return { error: "Reminders to pay a card instalment are never created." } as const;
  }
  const entryId = typeof a.entry_id === "string" && turn.saved.includes(a.entry_id) ? a.entry_id : null;
  return {
    row: {
      owner_id: turn.userId,
      visibility: visibilityOf(a.visibility),
      title,
      notes: str(a.notes, 1000),
      due_at: zonedInstant(a.date, str(a.time) ?? "09:00", turn.timezone).toISOString(),
      recurrence: oneOf(RECURRENCE_KEYS, a.recurrence) ?? "none",
      entry_id: entryId,
    },
  } as const;
}

async function setReminder(turn: Turn, a: Args) {
  const r = reminderRow(turn, a);
  if ("error" in r) return r;
  const { data, error } = await turn.db.from("reminders").insert(r.row).select("id, due_at").single();
  if (error || !data) return { error: "Could not create the reminder." };
  turn.reminders.push(data.id);
  return { created: true, id: data.id, due: due(data.due_at, turn.timezone) };
}

async function suggestReminder(turn: Turn, a: Args) {
  const r = reminderRow(turn, a);
  if ("error" in r) return r;
  const { data, error } = await turn.db
    .from("pending_actions")
    .insert({ owner_id: turn.userId, conversation_id: turn.conversationId, kind: "reminder", payload: r.row })
    .select("id")
    .single();
  if (error || !data) return { error: "Could not propose the reminder." };
  turn.proposals.push(data.id);
  const shownAs = turn.channel === "app" ? "a card with Criar / Dispensar" : "nothing: ask in your reply, with the date";
  return { proposed: true, id: data.id, due: due(r.row.due_at, turn.timezone), shown_as: shownAs };
}

async function listReminders(turn: Turn, a: Args) {
  let q = turn.db
    .from("reminders")
    .select("id, title, notes, due_at, recurrence, visibility")
    .is("done_at", null)
    .order("due_at")
    .limit(30);
  if (isDate(a.until)) q = q.lt("due_at", startOfDay(addDays(a.until, 1), turn.timezone).toISOString());
  const { data, error } = await q;
  if (error) return { error: "Could not read reminders." };
  const now = Date.now();
  return {
    count: data.length,
    rows: data.map((r) => ({
      id: r.id,
      title: r.title,
      notes: r.notes,
      due: due(r.due_at, turn.timezone),
      overdue: Date.parse(r.due_at) < now,
      recurrence: r.recurrence,
      visibility: r.visibility,
    })),
  };
}

async function completeReminder(turn: Turn, a: Args) {
  const id = str(a.id, 64);
  if (!id) return { error: "No id." };
  const { data, error } = await turn.db.rpc("complete_reminder", { p_id: id });
  if (error || !data) return { error: "Reminder not found." };
  turn.completed.push(id);
  const r = data as { title: string; done_at: string | null; due_at: string };
  return r.done_at ? { done: true, title: r.title } : { moved: true, title: r.title, next: due(r.due_at, turn.timezone) };
}

type Saved = { id: string; data: { entries?: string[]; reminders?: string[]; undone?: boolean } | null };

async function undoLast(turn: Turn) {
  const { data } = await turn.db
    .from("messages")
    .select("id, data")
    .eq("conversation_id", turn.conversationId)
    .eq("role", "assistant")
    .order("created_at", { ascending: false })
    .limit(30);
  const last = ((data ?? []) as Saved[]).find((m) => (m.data?.entries?.length ?? 0) + (m.data?.reminders?.length ?? 0) > 0);
  if (!last || last.data?.undone) return { undone: false, note: "Nothing saved in this conversation is left to undo." };

  const entryIds = last.data?.entries ?? [];
  const reminderIds = last.data?.reminders ?? [];
  const [entries, reminders] = await Promise.all([
    entryIds.length ? turn.db.from("entries").delete().in("id", entryIds).select("summary") : { data: [] },
    reminderIds.length ? turn.db.from("reminders").delete().in("id", reminderIds).select("title") : { data: [] },
  ]);
  for (const id of reminderIds) {
    await turn.db
      .from("pending_actions")
      .update({ status: "undone", resolved_at: new Date().toISOString() })
      .eq("status", "confirmed")
      .eq("result->>reminder_id", id);
  }
  await turn.db.from("messages").update({ data: { ...last.data, undone: true } }).eq("id", last.id);
  const removed = { entries: (entries.data ?? []).map((e) => e.summary), reminders: (reminders.data ?? []).map((r) => r.title) };
  if (removed.entries.length + removed.reminders.length === 0) return { undone: false, note: "It was already removed." };
  return { undone: true, ...removed };
}

async function resolveSuggestion(turn: Turn, a: Args) {
  const { data: open } = await turn.db
    .from("pending_actions")
    .select("id, payload")
    .eq("conversation_id", turn.conversationId)
    .eq("kind", "reminder")
    .eq("status", "proposed")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!open) return { error: "No open suggestion in this conversation." };
  if (a.accept !== true) {
    await dismissSuggestion(turn.db, open.id);
    return { dismissed: true, title: (open.payload as { title?: string }).title };
  }
  const reminder = await confirmSuggestion(turn.db, turn.userId, open.id);
  if (!reminder) return { error: "Could not create the reminder." };
  turn.reminders.push(reminder.id);
  return { created: true, id: reminder.id, title: reminder.title, due: due(reminder.due_at, turn.timezone) };
}

/** Every amount goes back to the model ready to show, next to the number (product rule: the model does no arithmetic). */
const money = (value: number) => ({ amount: value, amount_text: finance.formatMoney(value) });
const day = (d: string, timezone: string) => when(zonedInstant(d, "12:00", timezone).toISOString(), timezone);

/** The filters shared by the finance tools, checked; a category is matched by name, never guessed. */
function moneyFiltersOf(turn: Turn, a: Args) {
  if (!isDate(a.from) || !isDate(a.to)) return { error: "A period needs from and to as YYYY-MM-DD." } as const;
  const kind = oneOf(MONEY_KIND_KEYS, a.kind);
  const asked = str(a.category, 80);
  let category: string | null = null;
  if (asked) {
    const match = finance.matchCategory(turn.categories, asked, kind);
    if (!match) {
      const names = turn.categories.filter((c) => !kind || c.kind === kind).map((c) => c.name);
      return {
        error: `No category is named "${asked}". Say so, name the categories that exist, and offer to search the descriptions for the word instead.`,
        categories: [...new Set(names)],
      } as const;
    }
    category = match.name;
  }
  const filters: finance.Filters = {
    from: a.from,
    to: a.to,
    kind,
    category,
    method: oneOf(PAYMENT_METHOD_KEYS, a.method),
    query: str(a.query, 80),
    includeFuture: a.include_future === true,
  };
  const notes: string[] = [];
  if (finance.isPartial(a.to)) {
    notes.push("The records are complete only up to 30 June 2026: figures from July 2026 on are partial. Repeat this in one short line.");
  }
  if (!filters.includeFuture && a.to > todayLocal(turn.timezone)) notes.push("Totals stop at today.");
  if (filters.query) notes.push(`Searched the descriptions for "${filters.query}": say so in the reply.`);
  return {
    filters,
    shared: {
      period: { from: day(a.from, turn.timezone), to: day(a.to, turn.timezone) },
      ...(category ? { category } : {}),
      ...(filters.method ? { method: finance.methodLabel(filters.method) } : {}),
      ...(notes.length ? { notes } : {}),
    },
  } as const;
}

const GROUP_ROWS = 15;

async function financeTotals(turn: Turn, a: Args) {
  const checked = moneyFiltersOf(turn, a);
  if ("error" in checked) return checked;
  const { filters, shared } = checked;

  if (a.kind === "balance") {
    const [received, spent] = await Promise.all([
      finance.total(turn.db, { ...filters, kind: "income" }),
      finance.total(turn.db, { ...filters, kind: "expense" }),
    ]);
    return {
      ...shared,
      received: money(received.total),
      spent: money(spent.total),
      difference: money(finance.difference(received.total, spent.total)),
    };
  }

  const kind = filters.kind ?? "expense";
  const group = oneOf(["category", "month", "method", "description"] as const, a.group);
  const overall = await finance.total(turn.db, { ...filters, kind });
  const result = { ...shared, kind, total: { ...money(overall.total), items: overall.items } };
  if (!group) return result;

  const rows = await finance.totals(turn.db, { ...filters, kind }, group);
  return {
    ...result,
    group,
    groups: rows.length,
    rows: rows.slice(0, GROUP_ROWS).map((r) => ({
      label: group === "month" ? finance.monthLabel(r.label) : group === "method" ? finance.methodLabel(r.label) : r.label,
      ...money(r.total),
      items: r.items,
    })),
    ...(rows.length > GROUP_ROWS ? { rows_left_out: rows.length - GROUP_ROWS } : {}),
  };
}

async function financeList(turn: Turn, a: Args) {
  const checked = moneyFiltersOf(turn, a);
  if ("error" in checked) return checked;
  const limit = typeof a.limit === "number" ? Math.min(Math.max(Math.trunc(a.limit), 1), 30) : 10;
  const rows = await finance.list(turn.db, checked.filters, limit);
  return {
    ...checked.shared,
    count: rows.length,
    limit,
    rows: rows.map((r) => ({
      when: day(r.occurred_on, turn.timezone),
      kind: r.kind,
      description: r.description,
      ...money(r.amount),
      category: r.category,
      method: finance.methodLabel(r.payment_method),
      ...(r.installment ? { installment: r.installment } : {}),
    })),
  };
}

async function installments(turn: Turn, a: Args) {
  const rows = await finance.plans(turn.db, str(a.query, 80), a.only_open !== false);
  return {
    count: rows.length,
    rows: rows.slice(0, 20).map((p) => ({
      description: p.description,
      installment: money(p.installment_amount),
      paid: p.paid,
      ...(p.total_is_known ? { installments: p.installments } : { installments_at_least: p.installments }),
      remaining: p.remaining,
      remaining_amount: money(p.remaining_amount),
      next: p.next_on ? day(p.next_on, turn.timezone) : null,
      last_month: finance.monthLabel(p.last_on.slice(0, 7)),
    })),
    ...(rows.length > 20 ? { rows_left_out: rows.length - 20 } : {}),
  };
}

const HANDLERS: Record<string, (turn: Turn, args: Args) => Promise<unknown>> = {
  finance_totals: financeTotals,
  finance_list: financeList,
  installments,
  save_entry: saveEntry,
  search_entries: searchEntries,
  set_reminder: setReminder,
  suggest_reminder: suggestReminder,
  list_reminders: listReminders,
  complete_reminder: completeReminder,
  undo_last: undoLast,
  resolve_suggestion: resolveSuggestion,
};

/** Runs one tool call; the result goes back to the model as data. */
export async function runTool(turn: Turn, name: string, rawArgs: string): Promise<unknown> {
  const handler = HANDLERS[name];
  if (!handler) return { error: `Unknown tool ${name}.` };
  let args: Args;
  try {
    args = JSON.parse(rawArgs) as Args;
  } catch {
    return { error: "Arguments were not valid JSON." };
  }
  try {
    return await handler(turn, args);
  } catch (error) {
    console.error(`tool ${name} failed`, error);
    return { error: "The tool failed." };
  }
}

/** After any save in a turn: embed a few older entries that still have none. */
export async function afterTurn(turn: Turn) {
  if (turn.saved.length > 0) await backfillEmbeddings(turn.db, turn.userId, turn.saved);
}

