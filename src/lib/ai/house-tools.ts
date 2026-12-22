import "server-only";
import { fold } from "@/lib/finance";
import {
  type Chore,
  type ChoreTurn,
  type HouseMember,
  addItem,
  ageText,
  choreState,
  completeChore,
  dateText,
  dayText,
  daysLeft,
  doneText,
  everyText,
  houseToday,
  kindLabel,
  lastTime,
  readChores,
  readDates,
  readDivision,
  readList,
  readMembers,
  readTurns,
  saveChore,
  saveDate,
  turnText,
} from "@/lib/house";
import { addDays, daysBetween, isDate, relativeDay, todayLocal } from "@/lib/time";
import { DATE_KIND_KEYS, oneOf } from "@/lib/vocab";
import { type Args, type Turn, date, nullable, str, tool } from "./turn";

/** The house in the conversation: each tool wraps one function or one plain write, and answers in words. */

const NO_ARGS = { type: "object", additionalProperties: false, required: [], properties: {} };
export const NOTHING = "Nothing was saved.";

/** The house tools; their descriptions list the chores and the members as they are in the tables now. */
export function houseTools(turn: Turn) {
  const titles = turn.chores.map((c) => `"${c.title}"`).join(", ") || "none yet";
  const speaker = turn.members.find((m) => m.id === turn.userId)?.display_name ?? "the person";
  const others = turn.members.filter((m) => m.id !== turn.userId).map((m) => m.display_name).join(", ") || "nobody";
  const today = houseToday();
  return [
    tool(
      "house_chores",
      "The household's recurring chores, late ones first: interval, state, last time and by whom, how many times, whose turn it is and its basis (assigned: set on the chore; usual, turn: from the history; null: too little history).",
      NO_ARGS,
    ),
    tool("house_division", "How many chores each member did in the last days, today included. Only periods that end today.", {
      type: "object",
      additionalProperties: false,
      required: ["days"],
      properties: {
        days: {
          type: "integer",
          description: `1 to 366. "Este mês" is ${Number(today.slice(8))} and "este ano" ${daysBetween(`${today.slice(0, 4)}-01-01`, today) + 1}, counted for today; "esta semana" 7; "nos últimos 12 meses" 365; 30 when no period was said.`,
        },
      },
    }),
    tool(
      "chore_done",
      `Mark a chore as done ("reguei as plantas"). Chores: ${titles}. Speaking: ${speaker}. The other member: ${others}.`,
      {
        type: "object",
        additionalProperties: false,
        required: ["chore", "by", "date"],
        properties: {
          chore: {
            type: "string",
            description: "The title from the list above that the person means, exactly as written there. When none is it, or two could be, the person's own words.",
          },
          by: nullable({ type: "string", description: "The other member's name when they did it; null when the person speaking did." }),
          date: nullable({ ...date, description: "Local date it was done (YYYY-MM-DD), when it was not today; null for today." }),
        },
      },
    ),
    tool("chore_save", "Create a recurring chore. It is first due one interval from today.", {
      type: "object",
      additionalProperties: false,
      required: ["title", "every_days", "who"],
      properties: {
        title: { type: "string", description: "Short title in Portuguese, starting with the verb." },
        every_days: {
          type: "integer",
          description:
            'Days between one time and the next: the number the person said, or "toda semana" 7, "a cada quinze dias" 15, "todo mês" 30, "a cada três meses" 90, "a cada seis meses" 180, "todo ano" 365. No other conversion: ask how many days.',
        },
        who: nullable({
          type: "string",
          description: `The member who always does it, when the person says so: ${[speaker, ...turn.members.filter((m) => m.id !== turn.userId).map((m) => m.display_name)].join(" or ")}. Null when the two take turns or nothing was said.`,
        }),
      },
    }),
    tool("shopping", "The household's shopping list: the open items, oldest first.", NO_ARGS),
    tool("shopping_add", 'Put items on the shopping list ("acabou o leite", "precisa comprar ovos", "bota tomate na lista").', {
      type: "object",
      additionalProperties: false,
      required: ["items"],
      properties: {
        items: {
          type: "array",
          description: "1 to 20 items.",
          items: {
            type: "object",
            additionalProperties: false,
            required: ["name", "quantity"],
            properties: {
              name: { type: "string", description: "The item alone, no article or quantity." },
              quantity: nullable({ type: "string", description: 'As said ("2 caixas", "1 kg"); null when not said.' }),
            },
          },
        },
      },
    }),
    tool("shopping_done", 'Mark items of the shopping list as bought ("comprei os ovos"), or take them off it without buying.', {
      type: "object",
      additionalProperties: false,
      required: ["items", "all", "action"],
      properties: {
        items: { type: "array", items: { type: "string" }, description: "Item names; empty when all is true." },
        all: { type: "boolean", description: 'True only for the whole list ("comprei tudo", "limpa a lista").' },
        action: { type: "string", enum: ["bought", "remove"] },
      },
    }),
    tool("house_dates", "Birthdays, anniversaries and other dates, the nearest first, with the days left and, when the year is known, the age or the number of years on that day (turning).", NO_ARGS),
    tool("date_save", 'Save a date the person states ("o aniversário da minha mãe é 12 de maio"). Not for a request to be reminded.', {
      type: "object",
      additionalProperties: false,
      required: ["title", "date", "yearly", "kind", "notify_days_before", "year_known"],
      properties: {
        title: { type: "string", description: 'Short title in Portuguese ("Aniversário da mãe da Ana"), clear to both members.' },
        date: {
          ...date,
          description:
            "YYYY-MM-DD. With no year said: the current year for a yearly date (2024 for 29 February), the next occurrence for one that happens once.",
        },
        yearly: { type: "boolean", description: "True for birthdays and anniversaries; false for something that happens once." },
        kind: { type: "string", enum: DATE_KIND_KEYS },
        notify_days_before: nullable({ type: "integer", description: "0 to 60, only when said; null for 7." }),
        year_known: { type: "boolean", description: "True only when the person said the year it began (of the birth, of the wedding), which is then the year of date; false otherwise." },
      },
    }),
  ];
}

export const WHATSAPP_LINES = 10;

/** A list for the model; on WhatsApp what goes past ten lines is set apart, to be offered. */
export function listed<T>(turn: Turn, rows: T[]) {
  if (turn.channel !== "whatsapp" || rows.length <= WHATSAPP_LINES) return { count: rows.length, rows };
  return {
    count: rows.length,
    rows: rows.slice(0, WHATSAPP_LINES),
    rest: rows.slice(WHATSAPP_LINES),
    note: "Send only rows and offer the rest; send rest when the person asks for it.",
  };
}

/**
 * Lines under the name of their group, as the list `key`; a group with an empty name has no line of its own. On WhatsApp
 * ten lines at most, names included, and the rest apart.
 */
export function groupedLines(turn: Turn, key: string, groups: { name: string; lines: string[] }[]) {
  const all = groups.flatMap((g) => [...(g.name ? [{ group: g.name, head: true, text: `${g.name}:` }] : []), ...g.lines.map((text) => ({ group: g.name, head: false, text }))]);
  const written = (list: typeof all) => list.map((l) => l.text);
  if (turn.channel !== "whatsapp" || all.length <= WHATSAPP_LINES) return { [key]: written(all) };
  const cut = all[WHATSAPP_LINES - 1].head ? WHATSAPP_LINES - 1 : WHATSAPP_LINES; // no group's name alone at the end
  const rest = all.slice(cut);
  return {
    [key]: written(all.slice(0, cut)),
    rest: [...(rest[0].head || !rest[0].group ? [] : [`${rest[0].group}:`]), ...written(rest)],
    note: `Send only the lines of ${key} and offer the rest; send rest, ten lines at a time, when the person asks for it.`,
  };
}

const choreRow = (c: Chore, turn?: ChoreTurn) => ({
  title: c.title,
  interval: everyText(c.every_days),
  state: choreState(c.days_until),
  next_due: dayText(c.next_due_on),
  last_time: lastTime(c) ?? "nunca",
  times_done: c.times_done,
  turn: turnText(turn),
  turn_basis: turn?.basis ?? null,
});

async function houseChores(turn: Turn) {
  const [chores, turns] = await Promise.all([readChores(turn.db), readTurns(turn.db)]);
  return listed(turn, chores.map((c) => choreRow(c, turns.get(c.chore_id))));
}

async function houseDivision(turn: Turn, a: Args) {
  const days = typeof a.days === "number" && Number.isInteger(a.days) ? a.days : 30;
  if (days < 1 || days > 366) return { error: "days goes from 1 to 366. Say that the count reaches one year back at most." };
  const shares = await readDivision(turn.db, days);
  return {
    period: days === 1 ? "hoje" : `últimos ${days} dias, contando hoje`,
    members: shares.filter((s) => s.member_id).map((s) => ({ name: s.display_name, done: doneText(s.done) })),
    without_author: shares.filter((s) => !s.member_id).map((s) => doneText(s.done))[0] ?? null,
    note: "These count chores, not effort. Say each count as given; no sum, difference, share or comparison.",
  };
}

/** A member by the name said: the display name, or its first word. */
export function memberNamed(members: HouseMember[], name: string) {
  const wanted = fold(name);
  const found = members.filter((m) => fold(m.display_name) === wanted || fold(m.display_name).split(" ")[0] === wanted);
  return found.length === 1 ? found[0] : null;
}

async function choreDone(turn: Turn, a: Args) {
  const [chores, members] = await Promise.all([readChores(turn.db), readMembers(turn.db)]);
  const said = str(a.chore, 120) ?? "";
  // By title only: a part of a title is offered as a question, never taken as the answer.
  const same = chores.filter((c) => fold(c.title) === fold(said));
  if (same.length !== 1) {
    const near = same.length > 1 ? same : chores.filter((c) => said && fold(c.title).includes(fold(said)));
    return near.length > 0
      ? { error: `Ask which chore it is. ${NOTHING}`, could_be: near.map((c) => c.title) }
      : { error: `No chore is named "${said}". Say so and name the chores that exist. ${NOTHING}`, chores: chores.map((c) => c.title) };
  }
  const byName = str(a.by, 80);
  const by = byName ? memberNamed(members, byName) : members.find((m) => m.id === turn.userId);
  if (!by) return { error: `No member is named "${byName}". ${NOTHING}`, members: members.map((m) => m.display_name) };

  // The person's today is the household's today, wherever they are.
  const today = houseToday();
  const on = isDate(a.date) && a.date !== todayLocal(turn.timezone) ? a.date : null;
  if (on && on > today) return { error: `A chore cannot be done in the future. ${NOTHING}` };
  const done = await completeChore(turn.db, same[0].chore_id, turn.channel, by.id, on);
  if (!done) return { error: `Could not record it. ${NOTHING}` };
  turn.house.completions.push(done.completion_id);

  const relative = relativeDay(done.done_on, today);
  const now = (await readChores(turn.db)).find((c) => c.chore_id === same[0].chore_id);
  return {
    done: true,
    title: done.title,
    by: by.display_name,
    day: relative === "hoje" || relative === "ontem" ? relative : dayText(done.done_on),
    next_due: dayText(done.next_due_on),
    ...(now ? { next_state: choreState(now.days_until) } : {}),
  };
}

async function choreSave(turn: Turn, a: Args) {
  const everyDays = typeof a.every_days === "number" ? a.every_days : NaN;
  const who = str(a.who, 80);
  const members = who ? await readMembers(turn.db) : [];
  const owner = who ? memberNamed(members, who) : null;
  if (who && !owner) return { error: `No member is named "${who}". ${NOTHING}`, members: members.map((m) => m.display_name) };
  const nextDueOn = Number.isInteger(everyDays) && everyDays <= 730 ? addDays(houseToday(), everyDays) : houseToday();
  const saved = await saveChore(turn.db, { title: str(a.title, 120) ?? "", everyDays, nextDueOn, isActive: true, assignedTo: owner?.id ?? null });
  if ("error" in saved) return { error: `${saved.error} ${NOTHING}` };
  turn.house.chores.push(saved.id);
  const chore = (await readChores(turn.db)).find((c) => c.chore_id === saved.id);
  return { created: true, ...(chore ? choreRow(chore, (await readTurns(turn.db)).get(saved.id)) : {}) };
}

const itemText = (i: { name: string; quantity: string | null }) => (i.quantity ? `${i.name} (${i.quantity})` : i.name);

async function shopping(turn: Turn) {
  return listed(turn, (await readList(turn.db)).map(itemText));
}

async function shoppingAdd(turn: Turn, a: Args) {
  const items = (Array.isArray(a.items) ? (a.items as Args[]) : []).filter((i) => str(i?.name, 120));
  if (items.length === 0) return { error: `No item. ${NOTHING}` };
  if (items.length > 20) return { error: `At most 20 items at a time. ${NOTHING}` };
  const result = { added: [] as string[], already_listed: [] as string[], failed: [] as string[] };
  for (const item of items) {
    const name = str(item.name, 120) as string;
    const row = await addItem(turn.db, name, str(item.quantity, 60), turn.channel);
    if (!row) result.failed.push(name);
    else if (row.already_listed) result.already_listed.push(itemText(row));
    else {
      result.added.push(itemText(row));
      turn.house.items.push(row.item_id);
    }
  }
  return result;
}

async function shoppingDone(turn: Turn, a: Args) {
  const action = oneOf(["bought", "remove"] as const, a.action);
  const open = await readList(turn.db);
  const names = (Array.isArray(a.items) ? a.items : []).map((n) => str(n, 120)).filter((n): n is string => Boolean(n));
  if (!action || (a.all !== true && names.length === 0)) return { error: `Say which items and the action. ${NOTHING}` };

  const wanted = new Set(names.map(fold));
  const matched = a.all === true ? open : open.filter((i) => wanted.has(fold(i.name)));
  const notFound = a.all === true ? [] : names.filter((n) => !open.some((i) => fold(i.name) === fold(n)));
  const ids = matched.map((i) => i.id);
  const table = turn.db.from("shopping_items");
  const { data, error } = ids.length
    ? await (action === "bought"
        ? table.update({ bought_at: new Date().toISOString(), bought_by: turn.userId }).in("id", ids).is("bought_at", null)
        : table.delete().in("id", ids).is("bought_at", null)
      ).select("id, name, quantity")
    : { data: [], error: null };
  if (error) return { error: `Could not change the list. ${NOTHING}` };

  const changed = data ?? [];
  if (action === "bought") turn.house.bought.push(...changed.map((i) => i.id as string));
  else turn.removed.push(...changed.map((i) => ({ name: i.name as string, quantity: i.quantity as string | null })));
  return {
    [action === "bought" ? "bought" : "removed"]: changed.map((i) => i.name),
    ...(notFound.length ? { not_found: notFound, open_items: open.filter((i) => !ids.includes(i.id)).map((i) => i.name) } : {}),
  };
}

async function houseDates(turn: Turn) {
  const dates = await readDates(turn.db);
  return listed(
    turn,
    dates.map((d) => ({ title: d.title, day: dateText(d), left: daysLeft(d.days_until), turning: ageText(d), kind: kindLabel(d.kind), yearly: d.is_yearly })),
  );
}

async function dateSave(turn: Turn, a: Args) {
  const saved = await saveDate(turn.db, {
    title: str(a.title, 120) ?? "",
    date: str(a.date, 10) ?? "",
    isYearly: a.yearly !== false,
    kind: oneOf(DATE_KIND_KEYS, a.kind) ?? "other",
    notifyDays: typeof a.notify_days_before === "number" ? a.notify_days_before : 7,
    yearKnown: a.year_known === true,
  });
  if ("error" in saved) return { error: `${saved.error} ${NOTHING}` };
  turn.house.dates.push(saved.id);
  const d = (await readDates(turn.db)).find((x) => x.date_id === saved.id);
  return { saved: true, ...(d ? { title: d.title, day: dateText(d), left: daysLeft(d.days_until), turning: ageText(d), yearly: d.is_yearly } : {}) };
}

export const HOUSE_HANDLERS: Record<string, (turn: Turn, args: Args) => Promise<unknown>> = {
  house_chores: houseChores,
  house_division: houseDivision,
  chore_done: choreDone,
  chore_save: choreSave,
  shopping,
  shopping_add: shoppingAdd,
  shopping_done: shoppingDone,
  house_dates: houseDates,
  date_save: dateSave,
};
