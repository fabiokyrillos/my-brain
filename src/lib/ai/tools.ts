import "server-only";
import type OpenAI from "openai";
import { backfillEmbeddings, confirmSuggestion, dismissSuggestion, dropSuggestionsOf, embedEntry, setEntryPeople } from "@/lib/data";
import { embed, toVector } from "@/lib/ai/openai";
import { countWords } from "@/lib/tidy";
import { addDays, dueWords, isDate, localParts, spokenWhen, startOfDay, todayLocal, zonedInstant } from "@/lib/time";
import {
  AREA_KEYS,
  BANKS,
  ENTRY_KINDS,
  KIND_KEYS,
  MONEY_KIND_KEYS,
  ORDER_KEYS,
  PAYMENT_METHOD_KEYS,
  RECURRENCE_KEYS,
  isBill,
  isCardInstalment,
  isNamedPerson,
  oneOf,
  visibilityOf,
} from "@/lib/vocab";
import { accountGiven, readAccount, readVerdict } from "@/lib/account";
import { attentionRows, attentionSaid, readAttention } from "@/lib/attention";
import { undoRecord } from "@/lib/entry-files";
import { WARN, detailWords, fullDay, readExpiries, rowWords, saidDay, savedWords } from "@/lib/expiries";
import { HAS_FILES } from "@/lib/files";
import * as finance from "@/lib/finance";
import { HOUSE_KEYS, type HouseIds, type HouseKey, type Removed, addItem, houseToday, undoHouse } from "@/lib/house";
import { categoryUsual, limitWords, limitsOverview, usualGiven } from "@/lib/limits";
import { holdPhotos } from "@/lib/inbox";
import { askedParams, countedMonths, orderParams } from "@/lib/money-views";
import { differenceWords, priceWords, recurringChanges } from "@/lib/recurring";
import { reminderRow } from "@/lib/reminders";
import { NONE, NO_SUBCATEGORY, type Subcategory, matchSubcategory } from "@/lib/subcategories";
import { type UsDone, undoUs } from "@/lib/us";
import { type ReviewRow, WHOLE, blocksOf, readYear, readYearReview, wordsOf } from "@/lib/year-review";
import { BOARD_HANDLERS, boardTools } from "./board-tools";
import { WORK_HANDLERS, isMeetingOfWork, workTools } from "./work-tools";
import { HOUSE_HANDLERS, houseTools } from "./house-tools";
import { TIP_HANDLERS, tipTools } from "./tip-tools";
import { TRIP_HANDLERS, tripTools } from "./trip-tools";
import { US_HANDLERS, usTools } from "./us-tools";
import { filesOn } from "./sent-files";
import { type Args, type Turn, date, nullable, type object, str, tool } from "./turn";

const MAX_ENTRIES_PER_MESSAGE = 5;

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

/** `set_reminder` also says why: what was only stated never becomes a reminder by the way of what was asked for. */
const setReminderParams = {
  ...reminderParams,
  required: [...reminderParams.required, "because"],
  properties: {
    ...reminderParams.properties,
    because: {
      type: "string",
      enum: ["asked", "appointment"],
      description: "asked: the person asked to be reminded. appointment: they stated something they will go to or do on a day still to come, and you have just saved it with save_entry; then entry_id is that entry.",
    },
  },
};

const moneyFilters = {
  category: nullable({ type: "string", description: "A category name from the list above, exactly as the person named it. Null otherwise." }),
  subcategory: nullable({ type: "string", description: "The name of a subcategory of the category given; empty for none. Null for any subcategory." }),
  method: nullable({ type: "string", enum: PAYMENT_METHOD_KEYS, description: "Payment method, only when the person named one." }),
  query: nullable({
    type: "string",
    description: "A word to find in the description (mercado, gasolina, restaurante, a shop's name) when it is not a category name.",
  }),
  counterparty: nullable({
    type: "string",
    description: "income only: the payer's whole name, as in the labels of the group counterparty; an empty text for the incomes with no payer. Null for any payer.",
  }),
  include_future: { type: "boolean", description: "True only for questions about the future (instalments still to come)." },
};

/**
 * The household's habits for choosing an expense category. A line whose category is not in the table is left out.
 * Category names are the household's own (pt-BR).
 */
const HABITS: [string, string][] = [
  ["Alimentação", "supermarket, bakery, butcher, groceries"],
  ["Entretenimento", "restaurant, bar, snack, delivery, cinema, tickets, leisure and anything miscellaneous"],
  ["Casa", "home bills, internet, phone, streaming and other subscriptions for the home, home goods"],
  ["Transporte", "fuel, parking, tolls, ride apps"],
  ["Farmácia", "pharmacy"],
  ["Saúde", "doctor, dentist, gym, health plan"],
  ["Compras", "clothes, electronics, online stores, gifts"],
  ["Viagens", "flights, hotels, miles, and everyday spending during a trip"],
];

function habits(categories: finance.Category[]) {
  return HABITS.map(([name, what]) => [finance.matchCategory(categories, name, "expense")?.name, what] as const)
    .filter(([name]) => name)
    .map(([name, what]) => `${what}: ${name}`)
    .join("; ");
}

/** What the incomes with no payer are called in a reply. */
const NO_PAYER = "sem pagador informado";

/** The finance tools; their description lists the categories as they are in the table now. */
function financeTools(categories: finance.Category[]) {
  const names = (kind: string) =>
    categories.filter((c) => c.kind === kind && c.is_active).map((c) => c.name).join(", ") || "none yet";
  return [
    tool(
      "add_transaction",
      `Save spending or income the person states ("gastei 50 no mercado no pix"). Saved at once; the person can undo. An expense needs payment_method: when the person did not say it, ask first and call this after the answer; never guess. Expense categories: ${names("expense")}. Income categories: ${names("income")}. Choosing an expense category: ${habits(categories) || "by the names above"}. For a shop you do not know, you may first call finance_list with the shop as query to see how similar purchases were categorised.`,
      {
        type: "object",
        additionalProperties: false,
        required: ["kind", "date", "description", "amount", "category", "payment_method", "installments", "amount_is_total", "bank", "counterparty"],
        properties: {
          kind: { type: "string", enum: MONEY_KIND_KEYS },
          date: { ...date, description: "Local date (YYYY-MM-DD), resolved against now; today when the person gave none." },
          description: { type: "string", description: "Short, in the person's words: the shop or the thing (mercado, luz, tênis)." },
          amount: { type: "number", description: "The number the person said, as said. Never divided or multiplied." },
          category: { type: "string", description: "A category name from the lists above, of this kind." },
          payment_method: nullable({
            type: "string",
            enum: PAYMENT_METHOD_KEYS,
            description: "crédito, cartão: credit_card; pix: pix; dinheiro, espécie: cash; boleto, débito, débito automático: boleto_debit. Null only when not said.",
          }),
          installments: nullable({ type: "integer", description: "Number of instalments, card expenses only (\"em 6 vezes\"); null otherwise." }),
          amount_is_total: nullable({
            type: "boolean",
            description: "With installments: true when amount is the whole purchase (\"600 em 6 vezes\"), false when it is each instalment (\"6 vezes de 100\"). Null without installments.",
          }),
          bank: nullable({ type: "string", enum: [...BANKS], description: "The card's bank, only when said." }),
          counterparty: nullable({ type: "string", description: "Income only: who paid, when said." }),
        },
      },
    ),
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
          group: { type: "string", enum: ["total", "category", "subcategory", "month", "method", "description", "counterparty"], description: `subcategory: what the category given was spent on. counterparty: income only: who paid; the empty label ("${NO_PAYER}") is the incomes with no payer.` },
          kind: { type: "string", enum: [...MONEY_KIND_KEYS, "balance"] },
          ...moneyFilters,
        },
      },
    ),
    tool("finance_list", "The transactions behind a figure, in the order asked for, with the same filters as finance_totals.", {
      type: "object",
      additionalProperties: false,
      required: ["from", "to", "kind", ...Object.keys(moneyFilters), "order", "limit"],
      properties: {
        from: { ...date, description: "First local date included (YYYY-MM-DD)." },
        to: { ...date, description: "Last local date included (YYYY-MM-DD)." },
        kind: nullable({ type: "string", enum: MONEY_KIND_KEYS }),
        ...moneyFilters,
        order: nullable({ type: "string", enum: ORDER_KEYS, description: "newest or oldest by date, largest or smallest by amount. Null is newest." }),
        limit: nullable({ type: "integer", description: "1 to 30, default 10." }),
      },
    }),
    tool("year_review", "A year looked back on, up to today: what was spent and received, the dearest and the lightest month, the dearest day, the five categories, descriptions, purchases, payers and trips that stand out, and the whole year before.", {
      type: "object",
      additionalProperties: false,
      required: ["year"],
      properties: { year: nullable({ type: "integer", description: "The year, YYYY. Null is the current one." }) },
    }),
    tool("limits_overview", "The monthly limits (tetos) of the categories that have one, against a month: what was spent, what is still to come, what is left or by how much it was passed. The most used first. A limit has no history: a past month is read against that of today.", {
      type: "object",
      additionalProperties: false,
      required: ["month"],
      properties: { month: nullable({ type: "string", description: "The month, YYYY-MM. Null is the current one." }) },
    }),
    tool("month_usual", "Each expense category of a month against what is usual for it (the median of its last settled months): what was spent, what is still to come in the month, what is usual, and by how much it is over or under that. The most over first. For the current month, also what was spent until today and in the same days of the month before and of a year before.", {
      type: "object",
      additionalProperties: false,
      required: ["month"],
      properties: { month: nullable({ type: "string", description: "The month, YYYY-MM. Null is the current one." }) },
    }),
    tool("account_month", "What leaves the bank account in a month, which is not what was bought in it: the card invoices due in the month, what was paid with no card, what came in and what is left. For the current month and one still to come, also a forecast of what is already known. For what is paid of invoices, or what is left in the account; what was bought or spent is finance_totals.", {
      type: "object",
      additionalProperties: false,
      required: ["month"],
      properties: { month: nullable({ type: "string", description: "The month in which it is paid, YYYY-MM. Null is the current one." }) },
    }),
    tool("recurring_changes", "The subscriptions and monthly costs whose steady price went up or down in the current month or the two before it: from what to what, and since when.", {
      type: "object",
      additionalProperties: false,
      required: [],
      properties: {},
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
export function tools(turn: Turn) {
  return [...(turn.photos ? TOOLS.map(takesPhotos) : TOOLS), ...financeTools(turn.categories), ...houseTools(turn), ...usTools(turn), ...tripTools(turn), ...tipTools(turn), ...boardTools(), ...workTools()];
}

/** On WhatsApp, `save_entry` also says whether the photos sent are of the entry. */
function takesPhotos(t: OpenAI.Responses.FunctionTool): OpenAI.Responses.FunctionTool {
  if (t.name !== "save_entry") return t;
  const { required, properties, ...rest } = t.parameters as ReturnType<typeof object>;
  const photos = {
    type: "boolean",
    description: "True: the photo of this message, or, when it has none, the ones that are waiting, are of this entry. Of the ones waiting, only when the person says so; when the entry is about anything else, false: they stay waiting.",
  };
  return { ...t, parameters: { ...rest, required: [...required, "photos"], properties: { ...properties, photos } } };
}

const TOOLS: OpenAI.Responses.FunctionTool[] = [
  tool(
    "save_entry",
    "Save something the person states: what happened, was decided, was asked of them, or that they want to keep. Not for a request to be reminded: that is set_reminder alone, unless the message also states something that happened or was decided. One call per unrelated fact (at most five per message). The original text is attached by the server.",
    {
      type: "object",
      additionalProperties: false,
      required: ["summary", "kind", "area", "date", "time", "visibility", "people", "expires_on", "warn_days"],
      properties: {
        summary: { type: "string", description: "One short sentence in Portuguese, third person free." },
        kind: { type: "string", enum: ENTRY_KINDS },
        area: nullable({ type: "string", enum: AREA_KEYS }),
        date: { ...date, description: "Local date when it happened, or when it will, for an appointment (YYYY-MM-DD), resolved against today." },
        time,
        visibility,
        people: {
          type: "array",
          items: { type: "string" },
          description:
            "Proper names of the individuals involved, as said. Never a group or a role (o time, a equipe, o cliente, o dentista, meu chefe, minha esposa).",
        },
        expires_on: nullable({
          type: "string",
          description:
            "The day until which a document, an insurance, a warranty or the like is good, only when the person said it, and only as much as they said: YYYY-MM-DD; MM-DD for a day with no year; YYYY-MM or MM for a month with no day. The server works out the rest. Of what has already expired, the whole date. Never for a bill, an instalment or an appointment.",
        }),
        warn_days: nullable({ type: "integer", description: `With expires_on: how many days before it to say so (0 to 365), only when the person said; null is ${WARN}.` }),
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
  tool("tidy_count", "How many things in the transactions ask to be put in order: descriptions written in more than one way, or in more than one category, possible duplicates, incomes with no payer, expenses with no subcategory.", {
    type: "object",
    additionalProperties: false,
    required: [],
    properties: {},
  }),
  tool("expiries", "What expires (documents, insurance, warranties): each with its day, how far it is, whose it is, its files and its purchase. The first to expire first.", {
    type: "object",
    additionalProperties: false,
    required: ["all"],
    properties: { all: { type: "boolean", description: "True for everything that expires, and for when a certain one does; false for only what has expired or is inside its warning." } },
  }),
  tool(
    "set_reminder",
    "Create a reminder at once: one the person asked for (because asked; when the whole message is that request, this is the only call: save no entry), or that of an appointment with its day (because appointment: a doctor's appointment, a meeting, an exam), after save_entry, one for each. The person can undo it: never ask first.",
    setReminderParams,
  ),
  tool(
    "suggest_reminder",
    "Propose a reminder for what only implies a date (\"tenho que voltar em seis meses\", \"preciso renovar o seguro em março\"). The person confirms or dismisses it. Not for an appointment with its day: that is set_reminder.",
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
    "Remove what your most recent saving message in this conversation did (its entries, reminders, transactions, instalment purchases, chores marked done, chores and dates created, items added, bought or removed, moments, visits, places put on or taken off \"Quero ir\", trips, stops, bookings, checklist items added, ticked or cleared, countries and states marked or unmarked, tips created or marked, notes of the board added, ticked or put back, companies, people, meetings and demands of work, photos put on a visit). Only when the person asks to undo (\"desfazer\", \"apaga isso\", \"não era isso\") or corrects what you just saved.",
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

/** Each date goes back to the model ready to show, never as YYYY-MM-DD (see `spokenWhen`). */
const when = (iso: string, timezone: string) => spokenWhen(iso, timezone, false);
const due = (iso: string, timezone: string) => spokenWhen(iso, timezone);

async function saveEntry(turn: Turn, a: Args) {
  if (turn.saved.length >= MAX_ENTRIES_PER_MESSAGE) {
    return { error: "At most five entries per message." };
  }
  const summary = str(a.summary, 300);
  const expiry = expirySaid(turn, a, summary);
  if ("error" in expiry) return expiry;
  const day = isDate(a.date) ? a.date : localParts(new Date(), turn.timezone).date;
  if (await isMeetingOfWork(turn, a, day)) return { error: "Nothing was saved: this is a meeting with somebody of a company, so call meeting_save. Only if it is clearly not of work, call save_entry again." };
  const vis = visibilityOf(a.visibility);
  const { data, error } = await turn.db
    .from("entries")
    .insert({
      owner_id: turn.userId,
      visibility: vis,
      occurred_at: zonedInstant(day, str(a.time), turn.timezone).toISOString(),
      source: turn.channel,
      kind: oneOf(ENTRY_KINDS, a.kind) ?? "note",
      area: oneOf(AREA_KEYS, a.area),
      raw_text: turn.rawText, // the person's message exactly as typed; never from the model
      summary,
      ...expiry,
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
  const saved = { saved: true, id: data.id, when: when(data.occurred_at, turn.timezone), ...(await filesOn(turn, data.id, a.photos === true)) };
  if (!("expires_on" in expiry)) return a.expires_on ? { ...saved, note: "A card bill is not kept as something that expires: say nothing of an expiry." } : saved;
  turn.expiring.push(data.id);
  // It is saved whatever happens here.
  const [told] = await readExpiries(turn.db, { of: [data.id] }).catch(() => []);
  return { ...saved, expires: told ? savedWords(told) : fullDay(expiry.expires_on) };
}

/** What the person said of when it expires, as the columns take it; nothing when they said none. */
function expirySaid(turn: Turn, a: Args, summary: string | null): { error: string } | { expires_on: string; warn_days: number } | Record<string, never> {
  const said = str(a.expires_on, 40);
  // A card's bill is no document: it is paid whole, and nothing reminds of it.
  if (!said || isCardInstalment(summary ?? "")) return {};
  const expires_on = saidDay(said, todayLocal(turn.timezone));
  if (!expires_on) return { error: `"${said}" is no day. Give expires_on as YYYY-MM-DD, MM-DD, YYYY-MM or MM; when what the person said is not clear, ask. Nothing was saved.` };
  const warn_days = a.warn_days ?? WARN;
  if (typeof warn_days !== "number" || !Number.isInteger(warn_days) || warn_days < 0 || warn_days > 365) return { error: "warn_days goes from 0 to 365: say so and ask. Nothing was saved." };
  return { expires_on, warn_days };
}

async function whatExpires(turn: Turn, a: Args) {
  const all = a.all !== false;
  const rows = await readExpiries(turn.db, { all });
  rows.forEach((x) => turn.found.add(x.entry_id));
  turn.expiries = true;
  return {
    count: rows.length,
    rows: rows.map((x) => ({
      id: x.entry_id,
      title: x.title,
      state: x.state,
      days_left: x.days_left,
      expires: rowWords(x),
      date: fullDay(x.expires_on),
      details: detailWords(x, houseToday()),
      ...(x.purchase ? { purchase: x.purchase } : {}),
    })),
    ...(rows.length === 0 ? { note: all ? "Nothing that was kept has an expiry: say so." : "Nothing has expired or is inside its warning: say so." } : {}),
  };
}

/** Whether a reminder that nobody asked for would be of something that expires, which "Hoje" already tells of. */
const ofExpiry = (turn: Turn, entryId: string | null) => (entryId ? turn.expiring.includes(entryId) : turn.saved.length > 0 && turn.expiring.length === turn.saved.length);
const NO_REMINDER = "It expires, and Hoje and Casa, Datas tell of it from its warning on: no reminder is created. Say only that the entry was saved, with its expiry.";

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
  // Only how many files each has: nothing of a file reaches the model.
  const { data: withFiles } = rows.length ? await turn.db.from("entries").select("id, attachments(count)").in("id", rows.map((r) => r.id)) : { data: [] };
  const files = new Map((withFiles ?? []).map((e) => [e.id as string, (e.attachments as unknown as { count: number }[])[0]?.count ?? 0]));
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
      files: files.get(r.id) ?? 0,
    })),
  };
}

/** What the model asked for, by the rules of every reminder, and the entry of this turn that it came from. */
function reminderOf(turn: Turn, a: Args) {
  const made = reminderRow(turn, { title: str(a.title, 200), notes: str(a.notes, 1000), date: a.date, time: str(a.time), visibility: a.visibility, recurrence: a.recurrence });
  if ("error" in made) return made;
  const entryId = typeof a.entry_id === "string" && turn.saved.includes(a.entry_id) ? a.entry_id : null;
  return { row: { ...made.row, entry_id: entryId } };
}

/** What keeps an appointment that was only stated from getting a reminder: one for each entry of this turn, still to come. */
async function appointmentProblem(turn: Turn, row: { title: string; notes: string | null; due_at: string; entry_id: string | null }, hour: string | null) {
  if (isBill(`${row.title} ${row.notes ?? ""}`)) return "A payment is not an appointment: no reminder is created. Say only that the entry was saved.";
  if (ofExpiry(turn, row.entry_id)) return NO_REMINDER;
  if (!row.entry_id) return "Save the appointment with save_entry first, then call this again with that entry's id.";
  const passed = Date.parse(row.due_at) <= Date.now();
  if (passed && !hour && localParts(row.due_at, turn.timezone).date === todayLocal(turn.timezone)) {
    return 'It is today and no hour was said: no reminder is created. Say in the reply that the entry was saved and, in these words, "é hoje, então não criei lembrete".';
  }
  if (passed) return "That moment has passed: no reminder is created. Say only that the entry was saved.";
  const { data } = await turn.db.from("reminders").select("id").eq("entry_id", row.entry_id).limit(1);
  return data?.length ? "This entry already has its reminder: nothing more was created." : null;
}

async function setReminder(turn: Turn, a: Args) {
  const appointment = a.because === "appointment";
  // With one entry saved there is no doubt which it is.
  const r = reminderOf(turn, appointment && !turn.saved.includes(String(a.entry_id)) && turn.saved.length === 1 ? { ...a, entry_id: turn.saved[0] } : a);
  if ("error" in r) return r;
  const problem = appointment ? await appointmentProblem(turn, r.row, str(a.time)) : null;
  if (problem) return { error: problem };
  const { data, error } = await turn.db.from("reminders").insert(r.row).select("id, due_at").single();
  if (error || !data) return { error: "Could not create the reminder." };
  turn.reminders.push(data.id);
  const at = localParts(data.due_at, turn.timezone);
  return { created: true, id: data.id, due: due(data.due_at, turn.timezone), due_text: dueWords(at.date, at.time, todayLocal(turn.timezone)) };
}

async function suggestReminder(turn: Turn, a: Args) {
  const r = reminderOf(turn, a);
  if ("error" in r) return r;
  if (ofExpiry(turn, r.row.entry_id)) return { error: NO_REMINDER };
  const { data, error } = await turn.db
    .from("pending_actions")
    .insert({ owner_id: turn.userId, conversation_id: turn.conversationId, kind: "reminder", payload: r.row })
    .select("id")
    .single();
  if (error || !data) return { error: "Could not propose the reminder." };
  turn.proposals.push(data.id);
  const shownAs = turn.channel === "app" ? "a card with Confirmar / Agora não" : "nothing: ask in your reply, with the date";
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

type Saved = {
  id: string;
  data:
    | ({ entries?: string[]; reminders?: string[]; transactions?: string[]; plans?: string[]; removed?: Removed[]; us?: UsDone[]; undone?: boolean } & Partial<HouseIds>)
    | null;
};
const created = (d: Saved["data"]) =>
  (["entries", "reminders", "transactions", "plans", "removed", "us", ...HOUSE_KEYS] as const).reduce((n, k) => n + (d?.[k]?.length ?? 0), 0);

/** How undo_last names each house list to the model. */
const HOUSE_UNDONE: Record<HouseKey, string> = {
  completions: "chores_no_longer_done",
  chores: "chores_created",
  items: "items_added",
  bought: "items_back_on_the_list",
  dates: "dates_created",
};

/** Undoes what a message did in the house, newest first, so a chore gets back the due date it had. */
async function undoHouseOf(turn: Turn, data: Saved["data"]) {
  const undone: Record<string, string[]> = {};
  const notes: string[] = [];
  for (const key of HOUSE_KEYS) {
    for (const id of [...(data?.[key] ?? [])].reverse()) {
      const result = await undoHouse(turn.db, key, id);
      if (result && "error" in result) notes.push(result.error);
      else if (result) (undone[HOUSE_UNDONE[key]] ??= []).push(result.title);
    }
  }
  for (const item of data?.removed ?? []) {
    if (await addItem(turn.db, item.name, item.quantity, turn.channel)) (undone[HOUSE_UNDONE.bought] ??= []).push(item.name);
  }
  return { undone, notes };
}

/** Deletes the records that a message saved; one that has files by now stays, as undoing never deletes a file. */
async function undoEntries(turn: Turn, ids: string[]) {
  const { data } = ids.length ? await turn.db.from("entries").select("id, summary").in("id", ids) : { data: [] };
  const gone: (string | null)[] = [];
  const notes: string[] = [];
  let kept = 0;
  for (const e of data ?? []) {
    const done = await undoRecord(turn.db, e.id);
    if (done === "undone") gone.push(e.summary);
    else if (done === "failed") notes.push(`The entry "${e.summary ?? ""}" could not be removed now.`);
    else {
      kept++;
      notes.push(`The entry "${e.summary ?? ""}" was not removed, because it has files. Say exactly: "${HAS_FILES}"`);
    }
  }
  return { gone, notes, kept };
}

async function undoLast(turn: Turn) {
  const { data } = await turn.db
    .from("messages")
    .select("id, data")
    .eq("conversation_id", turn.conversationId)
    .eq("role", "assistant")
    .order("created_at", { ascending: false })
    .limit(30);
  const last = ((data ?? []) as Saved[]).find((m) => created(m.data) > 0);
  if (!last || last.data?.undone) return { undone: false, note: "Nothing saved in this conversation is left to undo." };

  const entryIds = last.data?.entries ?? [];
  const reminderIds = last.data?.reminders ?? [];
  const transactionIds = last.data?.transactions ?? [];
  const planIds = last.data?.plans ?? [];
  const [entries, reminders, transactions, plans] = await Promise.all([
    undoEntries(turn, entryIds),
    reminderIds.length ? turn.db.from("reminders").delete().in("id", reminderIds).select("title") : { data: [] },
    transactionIds.length ? turn.db.from("transactions").delete().in("id", transactionIds).select("description") : { data: [] },
    planIds.length ? turn.db.from("installment_plans").select("id, description").in("id", planIds) : { data: [] },
  ]);
  for (const p of plans.data ?? []) await turn.db.rpc("delete_installment_plan", { p_plan_id: p.id });
  for (const id of reminderIds) {
    await turn.db
      .from("pending_actions")
      .update({ status: "undone", resolved_at: new Date().toISOString() })
      .eq("status", "confirmed")
      .eq("result->>reminder_id", id);
  }
  await dropSuggestionsOf(turn.db, entryIds);
  const house = await undoHouseOf(turn, last.data);
  // Newest first, so a place goes after the last of the visits that brought it.
  const us: string[] = [];
  for (const done of [...(last.data?.us ?? [])].reverse()) {
    if (done.did === "visit") turn.photos?.held.push(...(await holdPhotos(turn.db, done.id)));
    const what = await undoUs(turn.db, done);
    if (what) us.push(what);
  }
  // While a record that stays is all that the message saved, asking again gets the same answer.
  if (entries.kept === 0 || created(last.data) > entries.kept) await turn.db.from("messages").update({ data: { ...last.data, undone: true } }).eq("id", last.id);
  const removed = {
    entries: entries.gone,
    reminders: (reminders.data ?? []).map((r) => r.title),
    transactions: (transactions.data ?? []).map((t) => t.description),
    instalment_purchases: (plans.data ?? []).map((p) => p.description),
    ...house.undone,
    moments_places_trips_tips_board_and_work: us,
  };
  const said = [...entries.notes, ...house.notes];
  const notes = said.length ? { notes: said } : {};
  if (Object.values(removed).every((v) => v.length === 0)) return { undone: false, ...(entries.kept ? {} : { note: "It was already removed." }), ...notes };
  return { undone: true, ...removed, ...notes };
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

/** Said with any figure of a month after the last one whose records are complete. */
const partial = (turn: Turn) => `The records are complete only until the end of ${finance.monthLabel(turn.completeUntil.slice(0, 7))}: figures of any later month are partial. Repeat this in one short line.`;

/** Every amount goes back to the model ready to show, next to the number (product rule: the model does no arithmetic). */
const money = (value: number) => ({ amount: value, amount_text: finance.formatMoney(value) });
const day = (d: string, timezone: string) => when(zonedInstant(d, "12:00", timezone).toISOString(), timezone);

/** The filters shared by the finance tools, checked; a category is matched by name, never guessed. */
async function moneyFiltersOf(turn: Turn, a: Args) {
  if (!isDate(a.from) || !isDate(a.to)) return { error: "A period needs from and to as YYYY-MM-DD." } as const;
  const payer = typeof a.counterparty !== "string" ? null : a.counterparty.trim() === NO_PAYER ? "" : a.counterparty.trim();
  if (payer !== null && a.kind && a.kind !== "income") return { error: "Who paid is known only of incomes: call again with kind income." } as const;
  const kind = payer === null ? oneOf(MONEY_KIND_KEYS, a.kind) : "income";
  const asked = str(a.category, 80);
  let category: finance.Category | null = null;
  if (asked) {
    const match = finance.matchCategory(turn.categories, asked, kind);
    if (!match) {
      const names = turn.categories.filter((c) => !kind || c.kind === kind).map((c) => c.name);
      return {
        error: `No category is named "${asked}". Say so, name the categories that exist, and offer to search the descriptions for the word instead.`,
        categories: [...new Set(names)],
      } as const;
    }
    category = match;
  }
  let subcategory: Subcategory | null = null;
  if (typeof a.subcategory === "string") {
    if (!category) return { error: "A subcategory is of a category: call again with its category, or with subcategory null." } as const;
    const named = str(a.subcategory, 80);
    subcategory = !named || named === NO_SUBCATEGORY ? NONE : matchSubcategory(category.subcategories, named);
    if (!subcategory) {
      return {
        error: `"${category.name}" has no subcategory named "${named}", so there is no figure. These are the ones it has: call again with the one clearly meant, or say so and name them; never guess.`,
        subcategories: category.subcategories.map((s) => s.name),
      } as const;
    }
  }
  let payerName: string | null = null;
  if (payer) {
    const names = await finance.payerNames(turn.db);
    payerName = names.find((name) => finance.samePayer(name, payer)) ?? null;
    if (!payerName) {
      return {
        error: `No payer is named "${payer}", so there is no figure. These are the payers: call again with the whole name of the one that is clearly meant, or ask the person which one; never guess.`,
        payers: names,
      } as const;
    }
  }
  const filters: finance.Filters = {
    from: a.from,
    to: a.to,
    kind,
    category: category?.name ?? null,
    subcategory: subcategory?.name ?? null,
    method: oneOf(PAYMENT_METHOD_KEYS, a.method),
    query: str(a.query, 80),
    payer: payerName ?? payer,
    includeFuture: a.include_future === true,
  };
  const notes: string[] = [];
  if (finance.isPartial(a.to, turn.completeUntil)) {
    notes.push(partial(turn));
  }
  if (!filters.includeFuture && a.to > todayLocal(turn.timezone)) notes.push("Totals stop at today.");
  // A search also looks at who paid, which only an income has.
  if (filters.query) notes.push(a.kind === "expense" ? `Searched the descriptions for "${filters.query}": say so in the reply.` : `Searched for "${filters.query}" na descrição ou em quem pagou: say so in the reply, with those words.`);
  if (payer !== null) notes.push(payer ? `Only the incomes "de ${payerName}": say so in the reply.` : `Only the incomes "${NO_PAYER}": say so in the reply.`);
  return {
    filters,
    category,
    subcategory,
    shared: {
      period: { from: day(a.from, turn.timezone), to: day(a.to, turn.timezone) },
      ...(category ? { category: category.name } : {}),
      ...(subcategory ? { subcategory: subcategory.name || NO_SUBCATEGORY } : {}),
      ...(filters.method ? { method: finance.methodLabel(filters.method) } : {}),
      ...(payer !== null ? { counterparty: payerName ?? NO_PAYER } : {}),
      ...(notes.length ? { notes } : {}),
    },
  } as const;
}

/** "hoje", "ontem", or the date written out. */
function dayInWords(d: string, timezone: string) {
  const w = day(d, timezone);
  return ["hoje", "ontem", "amanhã"].includes(w.relative) ? w.relative : w.date;
}

async function addTransaction(turn: Turn, a: Args) {
  const kind = oneOf(MONEY_KIND_KEYS, a.kind);
  const description = str(a.description, 300);
  const amount = typeof a.amount === "number" && Number.isFinite(a.amount) ? Math.round(a.amount * 100) / 100 : null;
  if (!kind || !description || amount === null || amount <= 0 || amount >= 1e9) {
    return { error: "A transaction needs kind, a description and a positive amount. Nothing was saved." };
  }
  const method = oneOf(PAYMENT_METHOD_KEYS, a.payment_method);
  if (kind === "expense" && !method) {
    return { error: "No payment method. Ask \"Foi no cartão, PIX, espécie ou boleto/débito?\" and save after the answer. Nothing was saved." };
  }
  const category = finance.matchCategory(turn.categories, str(a.category, 80) ?? "", kind);
  if (!category) {
    return {
      error: `No ${kind} category is named "${str(a.category, 80) ?? ""}". Choose one from the list; never invent one. Nothing was saved.`,
      categories: turn.categories.filter((c) => c.kind === kind && c.is_active).map((c) => c.name),
    };
  }
  const installments = typeof a.installments === "number" && Number.isInteger(a.installments) && a.installments > 1 ? a.installments : null;
  if (installments && (kind !== "expense" || method !== "credit_card")) {
    return { error: "Instalments only on the card. Ask whether it was on the card. Nothing was saved." };
  }
  if (installments && installments > 48) return { error: "At most 48 instalments. Nothing was saved." };
  if (installments && typeof a.amount_is_total !== "boolean") {
    return { error: "Say whether the amount is the whole purchase or each instalment; if the person did not make it clear, ask. Nothing was saved." };
  }
  const date = isDate(a.date) ? a.date : todayLocal(turn.timezone);
  const bank = kind === "expense" && method === "credit_card" ? oneOf(BANKS, a.bank) : null;

  let rows: finance.Added[];
  try {
    rows = await finance.addTransaction(turn.db, {
      kind,
      date,
      description,
      amount,
      categoryId: category.id,
      method,
      installments,
      amountIsTotal: a.amount_is_total === true,
      source: turn.channel,
      bank,
      counterparty: kind === "income" ? str(a.counterparty, 120) : null,
    });
  } catch (error) {
    console.error("add_transaction failed", error instanceof Error ? error.message : error);
    return { error: "Could not save. Nothing was saved." };
  }
  if (rows.length === 0) return { error: "Could not save. Nothing was saved." };

  const methodText = [method ? finance.methodLabel(method) : null, bank].filter(Boolean).join(" ");
  const when = dayInWords(date, turn.timezone);
  const base = { saved: true, kind, description, category: category.name, ...(methodText ? { payment_method: methodText } : {}), date: day(date, turn.timezone) };

  if (rows.length === 1) {
    turn.transactions.push(rows[0].transaction_id);
    const amountText = finance.formatMoney(rows[0].row_amount);
    return { ...base, amount_text: amountText, saved_line: [description, amountText, category.name, methodText, when].filter(Boolean).join(", ") };
  }

  turn.plans.push(rows[0].plan_id as string);
  const each = rows[1].row_amount;
  const first = rows[0].row_amount;
  const total = finance.formatMoney(finance.sum(rows.map((r) => r.row_amount)));
  const lastMonth = finance.monthLabel(rows[rows.length - 1].on_date.slice(0, 7));
  const parts = `${rows.length} vezes de ${finance.formatMoney(each)}${first !== each ? ` (a primeira de ${finance.formatMoney(first)})` : ""}`;
  return {
    ...base,
    installments: {
      count: rows.length,
      amount_text: finance.formatMoney(each),
      ...(first !== each ? { first_amount_text: finance.formatMoney(first) } : {}),
      total_text: total,
      last_month: lastMonth,
    },
    saved_line: [description, `${total} em ${parts}, até ${lastMonth}`, category.name, methodText, when].join(", "),
  };
}

/** The rows of `year_review` for a year, in the words of "Análise". */
async function yearReview(turn: Turn, a: Args) {
  const today = houseToday();
  const year = typeof a.year === "number" ? a.year : Number(today.slice(0, 4));
  if (readYear(String(year), today) !== year) return { error: `There is nothing to look back on in ${year}: it has not begun, or it is no year that was meant.` };
  const blocks = blocksOf(await readYearReview(turn.db, year));
  turn.years.push(year);
  if (!blocks) return { year, note: "No transaction in that year: say so." };
  const line = (r: ReviewRow) => {
    const { name, made } = wordsOf(r);
    return { name, made_of: made, items: r.items, ...money(r.amount) };
  };
  const notes = [
    ...(year === Number(today.slice(0, 4)) ? ["The year is under way: everything is counted until today."] : []),
    ...(finance.isPartial(finance.yearRange(year).to, turn.completeUntil) ? [partial(turn)] : []),
  ];
  return {
    year,
    totals: blocks.figures.map(line),
    whole_year_before: blocks.before ? { year: year - 1, ...line(blocks.before) } : null,
    months: blocks.months.map(line),
    where_it_went: blocks.categories.map(line),
    where_they_bought_most: blocks.places.map(line),
    largest_purchases: { rows: blocks.purchases.map(line), note: WHOLE },
    who_paid: blocks.payers.map(line),
    trips: blocks.began ? { all: line(blocks.began), rows: blocks.trips.map(line) } : null,
    ...(notes.length ? { notes } : {}),
  };
}

async function limits(turn: Turn, a: Args) {
  const today = houseToday();
  const month = str(a.month, 7) ?? today.slice(0, 7);
  if (!/^\d{4}-\d{2}$/.test(month) || !finance.isDay(`${month}-01`)) return { error: "A month is written YYYY-MM." };
  const period = finance.monthRange(month);
  const state = finance.periodState(period, today);
  const rows = await limitsOverview(turn.db, month);
  turn.totalled.push({ month, asked: {} });
  const notes = [
    ...(rows.length === 0 ? ["No category has a limit: say so."] : []),
    ...(rows.length > 0 && finance.isPartial(period.to, turn.completeUntil) ? [partial(turn)] : []),
  ];
  return {
    month: finance.monthLabel(month),
    count: rows.length,
    passed: rows.filter((l) => l.over).length,
    rows: rows.map((l) => ({
      category: l.category,
      limit: money(l.monthly_limit),
      spent: money(l.spent),
      items: l.items,
      ...(l.to_come !== 0 ? { still_to_come: money(l.to_come) } : {}),
      ...(l.over ? { passed_by: money(Math.abs(l.left_amount)) } : { left: money(l.left_amount) }),
      said: limitWords(l, state).under,
    })),
    ...(notes.length ? { notes } : {}),
  };
}

/** The categories of a month beside what is usual for them, and the days of the current one beside the same of two others, as "Resumo" has them. */
async function monthUsual(turn: Turn, a: Args) {
  const today = houseToday();
  const month = str(a.month, 7) ?? today.slice(0, 7);
  if (!/^\d{4}-\d{2}$/.test(month) || !finance.isDay(`${month}-01`)) return { error: "A month is written YYYY-MM." };
  const period = finance.monthRange(month);
  const state = finance.periodState(period, today);
  const [usual, toDate] = await Promise.all([categoryUsual(turn.db, month), state === "current" ? finance.readMonthToDate(turn.db, month).catch((error) => (console.error(error), null)) : null]);
  turn.totalled.push({ month, asked: {} });
  const given = usualGiven(usual, state);
  const compared = toDate ? finance.sameDays(toDate, turn.completeUntil).flatMap((o) => (o.before ? [{ days: o.words, spent: money(o.before.expense) }] : [])) : [];
  const notes = [
    ...(given.usual_is_made_of_months === 0 ? ["There is nothing usual to compare that month with, for lack of complete months: say so, and compare nothing."] : given.over === 0 ? ["No category is over what is usual: say so."] : []),
    ...(state === "current" ? ["The month is under way: what is under usual may still be spent. Do not call it a saving."] : []),
    ...(state === "ahead" ? ["The month has not begun: it only has what is already launched."] : []),
    ...(state === "past" && finance.isPartial(period.to, turn.completeUntil) ? [partial(turn)] : []),
  ];
  return {
    month: finance.monthLabel(month),
    ...given,
    ...(toDate ? { until_today: { spent: money(toDate.spent), same_days: compared.length > 0 ? compared : "none that can be compared" } } : {}),
    ...(notes.length ? { notes } : {}),
  };
}

/** What leaves the account in a month: `accountGiven` says what of it. */
async function accountMonth(turn: Turn, a: Args) {
  const month = str(a.month, 7) ?? houseToday().slice(0, 7);
  if (!/^\d{4}-\d{2}$/.test(month) || !finance.isDay(`${month}-01`)) return { error: "A month is written YYYY-MM." };
  // Without the verdict, or what asks for attention, the account is still there, as in "Resumo".
  const alone = <T>(read: Promise<T>) => read.catch((error) => (console.error(error), null));
  const [account, verdict, attention] = await Promise.all([readAccount(turn.db, month), alone(readVerdict(turn.db, month)), alone(readAttention(turn.db, month))]);
  turn.totalled.push({ month, asked: {} });
  return accountGiven(account, month, verdict, attention && attentionSaid(attentionRows(attention, account.missing)));
}

/** Only how many: the member settles each one in the app. */
async function tidyCount(turn: Turn) {
  const { data, error } = await turn.db.rpc("finance_tidy_count");
  if (error) throw new Error(`finance_tidy_count failed: ${error.message}`);
  turn.tidy = true;
  return { count: data as number, text: countWords(data as number) };
}

async function priceChanges(turn: Turn) {
  const rows = await recurringChanges(turn.db);
  turn.prices = true;
  return {
    count: rows.length,
    rows: rows.map((c) => ({
      name: c.name,
      went: c.went,
      before: money(c.before_amount),
      now: money(c.amount),
      since: day(c.changed_on, turn.timezone),
      said: priceWords(c),
      by: differenceWords(c),
    })),
    ...(rows.length === 0 ? { notes: ["No monthly cost changed its price in the last months: say so."] } : {}),
  };
}

const GROUP_ROWS = 15;

/** The months of a period until today, those with nothing too; when they are more than an answer has room for, only from the first that has something. */
function everyMonthOf(rows: finance.TotalRow[], { from, to, includeFuture }: finance.Filters, today: string) {
  if (rows.length === 0 || !from || !to) return rows;
  const until = includeFuture || to < today ? to : today;
  const whole = finance.monthsOf({ from, to: until });
  return (whole.length > GROUP_ROWS ? countedMonths(rows, until).months : whole).map((label) => rows.find((r) => r.label === label) ?? { label, total: 0, items: 0 });
}

type Checked = Extract<Awaited<ReturnType<typeof moneyFiltersOf>>, { filters: finance.Filters }>;
/** What was read, for the way to it: the month that the period is exactly, or null, and the filters. */
const readFor = (a: Args, { filters, category, subcategory }: Checked, kind = filters.kind) => ({
  month: finance.monthOf({ from: a.from as string, to: a.to as string }),
  asked: askedParams({ kind, category, subcategory, payer: filters.payer, method: filters.method, query: filters.query }),
});

async function financeTotals(turn: Turn, a: Args) {
  const checked = await moneyFiltersOf(turn, a);
  if ("error" in checked) return checked;
  const { filters, category, shared } = checked;
  turn.totalled.push(readFor(a, checked, a.kind === "balance" ? null : (filters.kind ?? "expense")));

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
  const group = oneOf(["category", "subcategory", "month", "method", "description", "counterparty"] as const, a.group);
  if (group === "counterparty" && kind !== "income") return { error: "Who paid is known only of incomes: call again with kind income." };
  if (group === "subcategory" && !category) return { error: "A subcategory is of a category: call again with its category." };
  const overall = await finance.total(turn.db, { ...filters, kind });
  const result = { ...shared, kind, total: { ...money(overall.total), items: overall.items } };
  if (!group) return result;

  const found = await finance.totals(turn.db, { ...filters, kind }, group);
  // Of one payer, the month in which nothing came is part of the answer.
  const rows = group === "month" && filters.payer != null ? everyMonthOf(found, filters, todayLocal(turn.timezone)) : found;
  return {
    ...result,
    group,
    groups: rows.length,
    rows: rows.slice(0, GROUP_ROWS).map((r) => ({
      label: group === "month" ? finance.monthLabel(r.label) : group === "method" ? finance.methodLabel(r.label) : r.label || (group === "subcategory" ? NO_SUBCATEGORY : NO_PAYER),
      ...money(r.total),
      ...(r.items === 0 ? { amount_text: "nada recebido" } : {}),
      items: r.items,
    })),
    ...(rows.length > GROUP_ROWS ? { rows_left_out: rows.length - GROUP_ROWS } : {}),
  };
}

async function financeList(turn: Turn, a: Args) {
  const checked = await moneyFiltersOf(turn, a);
  if ("error" in checked) return checked;
  const limit = typeof a.limit === "number" ? Math.min(Math.max(Math.trunc(a.limit), 1), 30) : 10;
  const order = oneOf(ORDER_KEYS, a.order) ?? "newest";
  const read = readFor(a, checked);
  // A list by an order of its own is what "Lançamentos" shows; the newest ones are only what is behind a figure.
  if (order !== "newest") turn.totalled.push({ ...read, asked: { ...read.asked, ...orderParams(order) } });
  const rows = await finance.list(turn.db, checked.filters, limit, order);
  return {
    ...checked.shared,
    count: rows.length,
    limit,
    order,
    rows: rows.map((r) => ({
      when: day(r.occurred_on, turn.timezone),
      kind: r.kind,
      description: r.description,
      ...money(r.amount),
      category: r.category,
      ...(r.subcategory ? { subcategory: r.subcategory } : {}),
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
  add_transaction: addTransaction,
  finance_totals: financeTotals,
  year_review: yearReview,
  limits_overview: limits,
  month_usual: monthUsual,
  account_month: accountMonth,
  recurring_changes: priceChanges,
  tidy_count: tidyCount,
  finance_list: financeList,
  installments,
  ...HOUSE_HANDLERS,
  ...US_HANDLERS,
  ...TRIP_HANDLERS,
  ...TIP_HANDLERS,
  ...BOARD_HANDLERS,
  ...WORK_HANDLERS,
  save_entry: saveEntry,
  search_entries: searchEntries,
  expiries: whatExpires,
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

