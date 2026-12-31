import "server-only";
import { embed, toVector } from "./openai";
import { type Args, type Turn, object, str, tool } from "./turn";
import { reminderRow } from "@/lib/reminders";
import { addDays, isDate, relativeDay, spokenWhen, startOfDay, todayLocal, zonedInstant } from "@/lib/time";
import { KINDS, oneOf } from "@/lib/vocab";
import {
  type Company,
  type CompanySource,
  ITEMS_MAX,
  ITEM_KINDS,
  type Item,
  SOURCES,
  type WorkPerson,
  cleanName,
  companiesNamed,
  decide,
  isCalled,
  isDemand,
  isRole,
  itemTitle,
  peopleNamed,
  personLabel,
  readCompanies,
  readItems,
  readWorkPeople,
} from "@/lib/work";
import { companyOf, corrects, dayTold, isHeard, isMeetingHeld, isNewStatement, isNobody, isPersonName, itemLine, noneOpen, othersPromise, promisedLines, type Said, toDo } from "@/lib/work-said";
import { type NewItem, makePerson, placePerson, readOwnPeople, saveCompany, saveMeeting, setDone } from "@/lib/work-writes";

/**
 * Work in the conversation: the companies of the person who speaks, the people of each, meetings, and what was asked or
 * promised. Of which company something is, is decided here (`companyOf`, `decide`) and never by the model; when it cannot be
 * told, the tool answers with a question, and nothing was saved. So are who may be a new person, and the words of a demand. No log here has a title, a name or a company.
 */

const NOTHING = "Nothing was saved.";
/** What may be null, in the fewest words: these go with every message. */
const text = (description: string) => ({ type: ["string", "null"], description });
const oneOrNull = (values: readonly string[]) => ({ type: ["string", "null"], enum: [...values, null] });
const DAY = "YYYY-MM-DD.";
const COMPANY = { company: text("As said. Null when nothing tells."), company_from: oneOrNull(SOURCES) };
const kind = { type: "string", enum: ITEM_KINDS };
const summary = { type: "string" };
const due = text("YYYY-MM-DD, only when a day was said.");
const asked_by = text('Who asked: a name, or a role as said. Null with "pediram", "tenho que".');

export const workTools = () => [
  tool("company_save", "Create a company that the person works for, or change one: new_name renames it, other_name is one more name for it, ended when the work there ended.", object({
    company: { type: "string" },
    new_name: text("Null to keep."),
    other_name: text("Null when none."),
    ended: { type: ["boolean", "null"] },
  })),
  tool("work_person", 'This person is of this company, as this ("a Ana é minha gerente na …").', object({ person: { type: "string", description: "The name." }, relation: text("What they are there: gerente."), ...COMPANY })),
  tool("meeting_save", "Save a work meeting that was told, whole, with everything that came out of it.", object({
    title: { type: "string", description: "Short, in Portuguese." },
    date: { type: "string", description: DAY },
    time: text("HH:MM, when said."),
    ...COMPANY,
    people: { type: "array", items: { type: "string" }, description: "Who was there." },
    items: { type: "array", items: object({ kind, summary, asked_by, due }), description: `Up to ${ITEMS_MAX}.` },
  })),
  tool("demand_save", "Save one thing of work told with no meeting.", object({ kind, summary, date: { type: "string", description: DAY }, ...COMPANY, asked_by, due })),
  tool("work_search", "What was recorded of work. found counts all. Open: asked or promised, and not done.", object({
    query: text("Words to look for."),
    company: text("Name."),
    person: text("Name, or role as said."),
    status: { type: "string", enum: ["open", "done", "all"] },
    kind: oneOrNull([...ITEM_KINDS, "meeting"]),
    from: text(DAY),
    to: text(DAY),
    last_meeting: { type: "boolean", description: "Only the latest meeting and what came out of it." },
  })),
  tool("demand_done", "Mark what work_search found in this turn as done, or as open again.", object({ ids: { type: "array", items: { type: "string" } }, done: { type: "boolean" } })),
];

/** The rules of these tools, in the prompt. */
export const WORK_RULES = `- Work (the companies the person works for, its meetings, what was asked of them, promised or decided there) has its own tools; what goes there is not also an entry, and never of the household. Only what is clearly of work: a meeting about a trip, the school or the house is save_entry.
- Its company: the one the message names, company_from said. The one of the page or of what was just spoken of, from talk, only when the message goes on from it ("ele", "também", "nessa reunião") or corrects it. Otherwise null: never guess. When a tool answers ask, send that question with its options; then call the tool again with all that was told before it, from answer (none when they say that it is of no company).
- A meeting already held with somebody of a company is always one meeting_save, never save_entry, also with nothing told of it; each thing is one item (the five facts do not count here): request was asked of the person, commitment they promised, decision was decided. A single thing is demand_save. No day said: due is null, never asked.
- The summary of a request or commitment begins with what is to be done: "ia mesclar os relatórios" → "Mesclar os relatórios"; any other is a short sentence; both in the person's own words. In doubt a promise is the person's; what somebody else was to do is a note that says who.
- What is due makes no reminder: never call set_reminder or suggest_reminder for it. End the reply with reminder_question, as given, when there is one. An appointment still to come is an entry with its reminder, as always.
- After saving, reply with the company in bold when say_company is true, the day (when), then line or lines, each as given.
- To correct what was just saved ("não é mesclar, é juntar"): undo_last, then save it again, whole and corrected.
- Questions about work ("o que meu gerente me pediu?") are work_search: each line as given, by company, then say, whole and as given.
- "Já entreguei …" about something asked at work: work_search with those words, status open, then demand_done with the one that fits, saying which; when two fit, ask which.`;

/** The member's companies, their other names and who is in each, for the prompt; null when there are none. */
export async function readWorkNames(turn: Pick<Turn, "db">): Promise<string | null> {
  const [companies, people] = await Promise.all([readCompanies(turn.db), readWorkPeople(turn.db)]);
  if (companies.length === 0) return null;
  const plain = (s: string) => s.replace(/[\s\p{C}]+/gu, " ").replace(/["[\]]/g, "").trim();
  const known = people.slice(0, 40);
  return companies
    .map((c) => {
      const those = known.filter((p) => p.company_id === c.id).map((p) => (p.relation ? `${plain(p.name)} (${plain(p.relation)})` : plain(p.name)));
      return `"${plain(c.name)}"${c.aliases.length ? `, also ${c.aliases.map((a) => `"${plain(a)}"`).join(", ")}` : ""}${c.ended_on ? ", ended" : ""}${those.length ? `: ${those.join(", ")}` : ""}`;
    })
    .join("; ");
}

// Of which company, and who -----------------------------------------------------------------------------------------

type Known = { companies: Company[]; people: WorkPerson[] };
const readKnown = async (turn: Turn): Promise<Known> => {
  const [companies, people] = await Promise.all([readCompanies(turn.db), readOwnPeople(turn.db, turn.userId)]);
  return { companies, people };
};

type Before = { role: string; content: string; data: { asking?: boolean; undone?: boolean; entries?: string[]; us?: { did: string }[] } | null };
/** `whole`: this message after all that it answers or puts right; `surely`: a tool had asked; `kept`: what it puts right is still saved. */
type Talk = Said & { whole: string; surely: boolean; kept: boolean };
/** What this message is read with. `summary`: what is about to be saved, which may have nothing to do with what was asked. */
async function readTalk(turn: Turn, { companies }: Known, summary: string): Promise<Talk> {
  const { data } = await turn.db.from("messages").select("role, content, data").eq("conversation_id", turn.conversationId).in("role", ["user", "assistant"]).order("created_at", { ascending: false }).limit(12);
  const [, ...all] = (data ?? []) as Before[];
  const text = turn.rawText;
  const [last] = all;
  const savedOf = (m?: Before) => Boolean(m?.data?.entries?.length || m?.data?.us?.length);
  const puts = corrects(text) || last?.data?.undone === true;
  const before: string[] = [];
  let [answers, surely, fixes] = [false, false, false];
  for (let at = 0; at + 1 < all.length && all[at].role === "assistant" && all[at + 1].role === "user"; at += 2) {
    const { data: did, content } = all[at];
    // The model may have asked by itself, with no tool that said so.
    const maybe = at === 0 && /\?\s*$/.test(content) && (!savedOf(all[at]) || /empresa/i.test(content) || companies.some((c) => isHeard(c, content)));
    if (did?.asking || maybe) {
      if (at === 0) [answers, surely] = [true, did?.asking === true];
    } else if (at === 0 && puts) fixes = true;
    else break;
    before.unshift(all[at + 1].content);
  }
  const words = turn.about?.match(/^Trabalho, (.+)$/)?.[1];
  const rest = { text, lately: all.slice(0, 2).map((m) => m.content).join("\n"), page: (words && companies.find((c) => isCalled(c, words))) || null };
  if (!corrects(text) && isNewStatement(text, before.join("\n"), summary)) return { ...rest, before: "", answers: false, surely: false, fixes: false, kept: false, whole: text };
  return { ...rest, before: before.join("\n"), answers, surely, fixes, kept: fixes && savedOf(last) && !last?.data?.undone, whole: [...before, text].join("\n") };
}

type Question = { ask: string; options?: string[]; note: string };
const isQuestion = (x: object): x is Question => "ask" in x;
/** What the tool answers when it cannot tell: the next message is then read with this one. */
function question(turn: Turn, ask: string, options?: string[]): Question {
  turn.asking = true;
  return { ask, ...(options ? { options } : {}), note: `${NOTHING} Ask this${options ? ", with the options numbered, one per line" : ""}.` };
}

/** The company that was named. An unknown one is a question, never a new company. */
function namedCompany(turn: Turn, { companies }: Known, a: Args): Question | { given: { company: Company; from: CompanySource } | null; from: CompanySource | null } {
  const from = oneOf(SOURCES, a.company_from);
  const said = str(a.company, 120);
  if (!said || from === "none") return { given: null, from };
  const found = companiesNamed(companies, said);
  if (found.length > 1) return question(turn, `De qual empresa é?`, found.map((c) => c.name));
  if (found.length === 0) return companies.length === 0 ? question(turn, `Ainda não conheço a empresa ${said}. Crio essa empresa?`) : question(turn, `Não conheço a empresa ${said}. É uma destas, ou crio uma nova?`, companies.filter((c) => !c.ended_on).map((c) => c.name));
  return { given: { company: found[0], from: from ?? "said" }, from: from ?? "said" };
}

type Who = { person: WorkPerson } | { create: string };
/** Who was meant: somebody known, or a new person, whose company was not said. Null for what is no name ("pediram", "o pessoal"), or a role that is of nobody: it is left out, and nothing is asked. */
function whoIs(turn: Turn, { companies, people }: Known, said: string, company: string | null): Question | Who | null {
  if (isNobody(said)) return null;
  const found = peopleNamed(people, companies, said, company);
  if (found.length > 1) return question(turn, `Quem é ${isRole(said) ? said : `“${said}”`}?`, found.slice(0, 9).map((p) => personLabel(p, companies)));
  if (found.length === 1) return { person: found[0] };
  return isPersonName(said, companies) ? { create: properName(said) } : null;
}
/** "tomás" as the transcript of a voice has it → "Tomás"; the little word before it is no part of the name. */
const properName = (said: string) =>
  said
    .trim()
    .replace(/^(o|a|os|as)\s+/i, "")
    .split(/\s+/)
    .map((w) => (/^(de|da|do|das|dos|e)$/i.test(w) ? w.toLowerCase() : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(" ");

type Settled = { company: Company | null; sayCompany: boolean; people: Map<string, Who>; raw: string; whole: string };
type Refused = { error: string };
/** The company and every person of what is about to be saved, or the question to ask before anything is. */
async function settle(turn: Turn, known: Known, a: Args, names: string[], summary: string): Promise<Question | Refused | Settled> {
  const said = await readTalk(turn, known, summary);
  if (said.kept) return { error: `This corrects what was just saved: call undo_last first, then this again with all of it, corrected. If it cannot be undone, say so. ${NOTHING}` };
  const named = namedCompany(turn, known, a);
  if (isQuestion(named)) return named;
  const { given, from } = companyOf(known.companies, known.people, { company: named.given?.company ?? null, from: named.from }, said);
  const sure = given && given.from !== "talk" ? given.company.id : null;
  const people = new Map<string, Who>();
  for (const name of new Set(names)) {
    const who = whoIs(turn, known, name, sure);
    if (!who) continue;
    if (isQuestion(who)) return who;
    people.set(name, who);
  }
  const decided = decide(known.companies, given, from, [...people.values()].flatMap((w) => ("person" in w ? w.person : [])));
  if ("ask" in decided) return question(turn, "De qual empresa é?", decided.ask.map((c) => c.name));
  const goes = said.surely || said.fixes || (said.answers && (from === "answer" || from === "none"));
  return { company: decided.company, sayCompany: decided.company !== null && known.companies.length > 1, people, raw: goes ? said.whole : said.text, whole: said.whole };
}

/** The ids of the people, with the new ones made: one for each name. Null when one could not be. */
async function makeMissing(turn: Turn, people: Map<string, Who>): Promise<Map<string, string> | null> {
  const ids = new Map<string, string>();
  const made = new Map<string, string>();
  for (const [said, who] of people) {
    if ("person" in who) ids.set(said, who.person.id);
    else {
      const id = made.get(who.create) ?? (await makePerson(turn.db, turn.userId, { name: who.create }))?.id;
      if (!id) return null;
      if (!made.has(who.create)) turn.us.push({ did: "work_person", id, before: null });
      made.set(who.create, id);
      ids.set(said, id);
    }
  }
  turn.newPeople.push(...made.keys());
  return ids;
}

/** Whether what `save_entry` was given is a meeting of work, which would lose its company there. Said once in a turn: the model may know better. */
export async function isMeetingOfWork(turn: Turn, a: Args, day: string) {
  if (turn.meetingRefused || !Array.isArray(a.people) || !isMeetingHeld(turn.rawText, a.kind, day, todayLocal(turn.timezone))) return false;
  const { companies, people } = await readKnown(turn);
  turn.meetingRefused = a.people.some((n) => typeof n === "string" && peopleNamed(people, companies, n, null).some((p) => p.company_id));
  return turn.meetingRefused;
}

// Companies and people ----------------------------------------------------------------------------------------------

async function companySave(turn: Turn, a: Args) {
  const said = cleanName(str(a.company, 200) ?? "");
  if (!said) return { error: `Ask the name of the company. ${NOTHING}` };
  const companies = await readCompanies(turn.db);
  const [newName, otherName] = [str(a.new_name, 200), str(a.other_name, 200)];
  const changes = Boolean(newName || otherName || typeof a.ended === "boolean");
  const found = changes ? companiesNamed(companies, said) : companies.filter((c) => isCalled(c, said));
  if (changes && found.length > 1) return question(turn, "Qual empresa?", found.map((c) => c.name));
  const [c] = found;
  if (c && !changes) return { already_there: c.name, note: `${NOTHING} Say that it is already there.` };
  const saved = await saveCompany(turn.db, {
    id: c?.id,
    name: newName ?? c?.name ?? properName(said),
    aliases: [...(c?.aliases ?? []), ...(otherName ? [otherName] : [])],
    ...(a.ended === true ? { ended_on: c?.ended_on ?? todayLocal(turn.timezone) } : a.ended === false ? { ended_on: null } : {}),
  });
  if ("error" in saved) return { ...saved, note: NOTHING };
  turn.us.push({ did: "company", id: saved.id, before: c ? { name: c.name, aliases: c.aliases, ended_on: c.ended_on } : null });
  return { [c ? "changed" : "created"]: newName ?? c?.name ?? properName(said), ...(otherName ? { also_called: otherName } : {}), ...(a.ended === true ? { ended: true } : {}) };
}

async function workPerson(turn: Turn, a: Args) {
  const said = str(a.person, 120);
  if (!said || isRole(said)) return question(turn, "Qual o nome?");
  const known = await readKnown(turn);
  const named = namedCompany(turn, known, a);
  if (isQuestion(named)) return named;
  const { given, from } = companyOf(known.companies, known.people, { company: named.given?.company ?? null, from: named.from }, await readTalk(turn, known, said));
  const who = whoIs(turn, known, said, given?.company.id ?? null);
  if (!who) return question(turn, "Qual o nome?");
  if (isQuestion(who)) return who;
  const person = "person" in who ? who.person : null;
  // The one that was said is where they are from now on, whatever they were of before.
  const decided = decide(known.companies, given && given.from !== "talk" ? { ...given, from: "answer" } : given, from, person ? [person] : []);
  if ("ask" in decided) return question(turn, "De qual empresa é?", decided.ask.map((c) => c.name));
  if (!decided.company) return question(turn, "De qual empresa é?");
  const to = { company_id: decided.company.id, relation: str(a.relation, 80) ?? person?.relation ?? null };
  if (person) {
    const problem = await placePerson(turn.db, person.id, to);
    if (problem) return { error: problem, note: `${NOTHING} Say exactly that.` };
    turn.us.push({ did: "work_person", id: person.id, before: { company_id: person.company_id, relation: person.relation } });
  } else {
    const made = await makePerson(turn.db, turn.userId, { name: (who as { create: string }).create, ...to });
    if (!made) return { error: `Could not save. ${NOTHING}` };
    turn.us.push({ did: "work_person", id: made.id, before: null });
  }
  const name = person?.name ?? (who as { create: string }).create;
  if (!person) turn.newPeople.push(name);
  return { saved: personLabel({ id: "", name, ...to }, known.companies), note: "Say it back in one line." };
}

// Meetings and demands ----------------------------------------------------------------------------------------------

type ToldItem = Omit<NewItem, "asked_by"> & { asker: string | null };
/** An item as the model gave it, a demand from what is to be done on; null for one that is none. */
function itemOf(v: unknown): ToldItem | null {
  const a = (v ?? {}) as Args;
  const [which, summary] = [oneOf(ITEM_KINDS, a.kind), str(a.summary, 300)];
  return which && summary ? { kind: which, summary: isDemand(which) ? toDo(summary) : summary, asker: str(a.asked_by, 120), due_on: isDemand(which) && isDate(a.due) ? a.due : null } : null;
}

/** What was said to be somebody else's promise is a note. */
function whose(item: ToldItem, whole: string, there: string[], known: Known): ToldItem {
  const note = item.kind === "commitment" ? othersPromise(item.summary, whole, there, [...there, ...known.people.map((p) => p.name), ...(item.asker && isPersonName(item.asker, known.companies) ? [properName(item.asker)] : [])]) : null;
  return note ? { kind: "note", summary: note, asker: null, due_on: null } : item;
}

/** A day as the model gives it back. */
const dayWords = (d: string, timezone: string) => {
  const { date: said, relative } = spokenWhen(zonedInstant(d, "12:00", timezone), timezone, false);
  return `${said} (${relative})`;
};

/** The one question of a message: a reminder for the first of its things that is still to come, by the card of every suggestion. */
async function proposeReminder(turn: Turn, items: { id: string; summary: string; due_on: string | null }[]) {
  if (turn.workReminder) return {};
  const today = todayLocal(turn.timezone);
  const [first] = items.filter((i) => i.due_on && i.due_on > today).sort((x, y) => x.due_on!.localeCompare(y.due_on!));
  if (!first) return {};
  const made = reminderRow(turn, { title: first.summary.slice(0, 200), date: first.due_on });
  if ("error" in made) return {};
  const { data } = await turn.db.from("pending_actions").insert({ owner_id: turn.userId, conversation_id: turn.conversationId, kind: "reminder", payload: { ...made.row, entry_id: first.id } }).select("id").maybeSingle();
  if (!data) return {};
  turn.workReminder = true;
  turn.proposals.push(data.id as string);
  return { reminder_question: `Quer um lembrete para “${first.summary}”, ${dayWords(first.due_on!, turn.timezone)}?` };
}

/** One thing in the words of the answer: "Marina pediu: revisar os custos, até sexta-feira…". */
const lineOf = (i: { kind: string; summary: string; asker: string | null; due_on: string | null }, timezone: string) => itemLine(i) + (i.due_on ? `, até ${dayWords(i.due_on, timezone)}` : "");
/** A person's name as it is kept, for the answer. */
const nameIn = (people: Map<string, Who>, said: string | null) => {
  const who = said ? people.get(said) : undefined;
  return who ? ("person" in who ? who.person.name : who.create) : null;
};

async function meetingSave(turn: Turn, a: Args) {
  const items = (Array.isArray(a.items) ? a.items : []).map(itemOf);
  if (items.length > ITEMS_MAX) return { error: `Up to ${ITEMS_MAX} items: join the ones that go together. ${NOTHING}` };
  if (items.some((i) => !i)) return { error: `Each item has a kind and a summary. ${NOTHING}` };
  const given = items as ToldItem[];
  const attended = (Array.isArray(a.people) ? a.people : []).map((p) => str(p, 120)).filter((p): p is string => p !== null).slice(0, 30);
  const known = await readKnown(turn);
  const settled = await settle(turn, known, a, [...attended, ...given.flatMap((i) => (isDemand(i.kind) && i.asker) || [])], given.map((i) => i.summary).join(" ") || (str(a.title, 200) ?? ""));
  if (isQuestion(settled) || "error" in settled) return settled;
  const { company, people, raw, whole, sayCompany } = settled;
  const there = attended.flatMap((p) => nameIn(people, p) ?? []);
  const told = given.map((i) => whose(i, whole, there, known));
  const ids = await makeMissing(turn, people);
  if (!ids) return { error: "Could not save." };
  const today = todayLocal(turn.timezone);
  const day = isDate(a.date) ? dayTold(a.date, whole, today) : today;
  const at = zonedInstant(day, str(a.time, 5), turn.timezone).toISOString();
  const saved = await saveMeeting(turn.db, {
    title: str(a.title, 200),
    at,
    company: company?.id ?? null,
    people: attended.flatMap((p) => ids.get(p) ?? []),
    raw,
    source: turn.channel,
    items: told.map((i) => ({ kind: i.kind, summary: i.summary, due_on: i.due_on, asked_by: (i.asker && ids.get(i.asker)) || null })),
  });
  if (!saved) return { error: `Could not save. ${NOTHING}` };
  const [meeting, ...rows] = saved;
  turn.us.push({ did: "meeting", id: meeting.id, items: rows.map((r) => r.id) });
  turn.asking = false;
  return {
    saved: true,
    title: meeting.summary,
    when: spokenWhen(at, turn.timezone, false),
    company: company?.name ?? null,
    say_company: sayCompany,
    lines: told.map((i) => lineOf({ ...i, asker: nameIn(people, i.asker) }, turn.timezone)),
    ...(await proposeReminder(turn, told.map((i, n) => ({ id: rows[n].id, summary: i.summary, due_on: i.due_on })))),
  };
}

async function demandSave(turn: Turn, a: Args) {
  const given = itemOf(a);
  if (!given) return { error: `Ask what it is. ${NOTHING}` };
  if (turn.saved.length >= 5) return { error: "At most five of them in a message; what came out of a meeting is one meeting_save." };
  const known = await readKnown(turn);
  const settled = await settle(turn, known, a, given.asker ? [given.asker] : [], given.summary);
  if (isQuestion(settled) || "error" in settled) return settled;
  const { company, people, raw, whole, sayCompany } = settled;
  const said = nameIn(people, given.asker);
  const item = whose(given, whole, said ? [said] : [], known);
  const ids = await makeMissing(turn, people);
  if (!ids) return { error: "Could not save." };
  const asker = (given.asker && ids.get(given.asker)) || null;
  const today = todayLocal(turn.timezone);
  const day = isDate(a.date) ? dayTold(a.date, whole, today) : today;
  const { data } = await turn.db
    .from("entries")
    .insert({ owner_id: turn.userId, visibility: "private", source: turn.channel, area: "work", kind: item.kind, summary: item.summary, raw_text: raw, occurred_at: zonedInstant(day, null, turn.timezone).toISOString(), company_id: company?.id ?? null, asked_by: isDemand(item.kind) ? asker : null, due_on: item.due_on })
    .select("id")
    .maybeSingle();
  if (!data) return { error: "Could not save." };
  const id = data.id as string;
  turn.saved.push(id);
  turn.asking = false;
  if (asker) await turn.db.from("entry_people").insert({ entry_id: id, person_id: asker });
  const vectors = await embed([`${item.summary}\n\n${raw}`]);
  if (vectors) await turn.db.from("entries").update({ embedding: toVector(vectors[0]) }).eq("id", id);
  return { saved: true, company: company?.name ?? null, say_company: sayCompany, line: lineOf({ ...item, asker: said }, turn.timezone), ...(day === today ? {} : { when: dayWords(day, turn.timezone) }), ...(await proposeReminder(turn, [{ id, summary: item.summary, due_on: item.due_on }])) };
}

// Questions, and what is done ---------------------------------------------------------------------------------------

const rowOf = (turn: Turn, i: Item) => ({
  id: i.id,
  ...(i.kind === "meeting" ? { kind: KINDS.meeting, summary: itemTitle(i) } : { line: lineOf({ ...i, summary: itemTitle(i) }, turn.timezone) }),
  company: i.company ?? "sem empresa",
  ...(i.due_on && !i.done_at && i.due_on < todayLocal(turn.timezone) ? { late: true } : {}),
  ...(i.done_at ? { done: relativeDay(spokenDay(i.done_at, turn.timezone), todayLocal(turn.timezone)) } : {}),
  ...(i.meeting ? { meeting: i.meeting } : {}),
  ...(i.kind === "meeting" ? { when: spokenWhen(i.occurred_at, turn.timezone, false), told: i.raw_text.slice(0, 1200) } : {}),
});
const spokenDay = (at: string, timeZone: string) => new Intl.DateTimeFormat("en-CA", { timeZone }).format(new Date(at));

/** What the person promised to somebody and has not done: in the meetings that they were in, or that something they asked for came out of. */
async function promisedTo(turn: Turn, person: WorkPerson, asked: { company?: string; from: string | null; to: string | null }) {
  const [theirs, promises] = await Promise.all([readItems(turn.db, { person: person.id, limit: 200 }), readItems(turn.db, { ...asked, kind: "commitment", status: "open", limit: 200 })]);
  const meetings = new Set(theirs.flatMap((i) => (i.kind === "meeting" ? i.id : (i.meeting_id ?? []))));
  return promises.filter((p) => p.asked_by === person.id || (p.meeting_id && meetings.has(p.meeting_id)));
}

/** "O que a Marina me pediu?": what she asked for first, or that nothing of it is open, and then, apart, what was promised. */
function askedAndPromised(turn: Turn, person: WorkPerson, items: Item[], found: number, promised: Item[]) {
  const rows = items.filter((i) => !promised.some((p) => p.id === i.id));
  const lines = promisedLines(promised, (d) => dayWords(d, turn.timezone), todayLocal(turn.timezone), turn.timezone);
  promised.forEach((p) => turn.found.add(p.id));
  const say = [...(rows.some((i) => i.kind === "request" && !i.done_at) ? [] : [noneOpen(person.name, turn.rawText)]), ...lines];
  return {
    found: found - (items.length - rows.length),
    rows: rows.map((i) => rowOf(turn, i)),
    ...(say.length > 0 ? { say: say.join("\n"), note: `The reply is ${rows.length > 0 ? "the rows and then say" : "say"}, word for word, with nothing of it left out.` } : {}),
    ...(found > items.length ? { more: `Only the first ${rows.length} rows are here: say so, with found as the count.` } : {}),
  };
}

async function workSearch(turn: Turn, a: Args) {
  const known = await readKnown(turn);
  if (known.companies.length === 0 && known.people.length === 0 && !str(a.query)) {
    const any = await readItems(turn.db, { limit: 1 });
    if (any.length === 0) return { found: 0, rows: [], note: "The person recorded nothing of work: say so." };
  }
  let company: Company | null = null;
  const saidCompany = str(a.company, 120);
  if (saidCompany) {
    const found = companiesNamed(known.companies, saidCompany);
    if (found.length > 1) return question(turn, "De qual empresa?", found.map((c) => c.name));
    if (found.length === 0) return { found: 0, rows: [], note: `No company is called ${saidCompany}: say so${known.companies.length ? `, and that there are ${known.companies.map((c) => c.name).join(", ")}` : ""}.` };
    company = found[0];
  }
  let person: WorkPerson | null = null;
  const saidPerson = str(a.person, 120);
  // "O que me pediram?" is of nobody in particular.
  if (saidPerson && !isNobody(saidPerson)) {
    const found = peopleNamed(known.people, known.companies, saidPerson, company?.id ?? null);
    if (found.length > 1) return question(turn, `Quem é ${isRole(saidPerson) ? saidPerson : `“${saidPerson}”`}?`, found.slice(0, 9).map((p) => personLabel(p, known.companies)));
    if (found.length === 0) return isRole(saidPerson) ? question(turn, "Ainda não sei quem é. Qual o nome?") : { found: 0, rows: [], note: `Nobody called ${saidPerson} was recorded: say so.` };
    [person] = found;
  }
  const status = oneOf(["open", "done", "all"] as const, a.status) ?? "all";
  const which = oneOf([...ITEM_KINDS, "meeting"] as const, a.kind);
  let meeting: string | null = null;
  if (a.last_meeting === true) {
    const [last] = await readItems(turn.db, { company: company?.id, person: person?.id, kind: "meeting", limit: 1 });
    if (!last) return { found: 0, rows: [], note: "No meeting was recorded: say so." };
    meeting = last.id;
  }
  const query = meeting ? null : str(a.query, 300);
  const vectors = query ? await embed([query]) : null;
  const limit = query ? 12 : 30;
  const during = {
    from: isDate(a.from) ? startOfDay(a.from, turn.timezone).toISOString() : null,
    to: isDate(a.to) ? startOfDay(addDays(a.to, 1), turn.timezone).toISOString() : null,
  };
  const read = await readItems(turn.db, {
    ...during,
    company: company?.id,
    person: meeting ? null : person?.id,
    status,
    kind: meeting ? null : which,
    meeting,
    query,
    embedding: vectors ? toVector(vectors[0]) : null,
    limit: meeting ? 200 : limit,
  });
  // Of the last meeting: itself, always, and what was asked for of it.
  const items = meeting ? read.filter((i) => i.id === meeting || !which || which === "meeting" || i.kind === which) : read;
  const found = meeting ? items.filter((i) => i.id !== meeting).length : (items[0]?.found ?? 0);
  items.forEach((i) => turn.found.add(i.id));
  if (person && !query && !meeting && status !== "done" && (which === null || isDemand(which))) return askedAndPromised(turn, person, items, found, await promisedTo(turn, person, { ...during, company: company?.id }));
  return {
    found,
    rows: items.map((i) => rowOf(turn, i)),
    ...(found > items.length ? { note: `Only the first ${items.length} are here: say so, with found as the count.` } : {}),
    ...(items.length === 0 ? { note: "Nothing was found: say so." } : {}),
    ...(query && status === "open" && items.length > 1 ? { which: "The closest comes first; not all of them have to do with the words. When more than one fits what the person says, ask which." } : {}),
  };
}

async function demandDone(turn: Turn, a: Args) {
  const ids = (Array.isArray(a.ids) ? a.ids : []).map((id) => str(id, 64)).filter((id): id is string => id !== null && turn.found.has(id));
  if (ids.length === 0) return { error: `Use the ids that work_search gives in this turn. ${NOTHING}` };
  const done = a.done !== false;
  const { data } = await turn.db.from("entries").select("id, summary, raw_text, kind, done_at, companies!entries_company(name)").in("id", ids);
  const rows = (data ?? []) as unknown as { id: string; summary: string | null; raw_text: string; kind: string; done_at: string | null; companies: { name: string } | null }[];
  const change = rows.filter((r) => isDemand(r.kind) && Boolean(r.done_at) !== done);
  if (change.length === 0) return { error: `${done ? "It is already done, or cannot be done" : "It is already open"}: say so. ${NOTHING}` };
  if (!(await setDone(turn.db, change.map((r) => r.id), done))) return { error: `Could not save. ${NOTHING}` };
  for (const r of change) turn.us.push(done ? { did: "demand_done", id: r.id } : { did: "demand_open", id: r.id, at: r.done_at! });
  return { [done ? "done" : "open_again"]: change.map((r) => [itemTitle(r), r.companies?.name].filter(Boolean).join(", ")) };
}

export const WORK_HANDLERS: Record<string, (turn: Turn, args: Args) => Promise<unknown>> = {
  company_save: companySave,
  work_person: workPerson,
  meeting_save: meetingSave,
  demand_save: demandSave,
  work_search: workSearch,
  demand_done: demandDone,
};
