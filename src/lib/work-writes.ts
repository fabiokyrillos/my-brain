import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { embed, entryEmbeddingText, toVector } from "@/lib/ai/openai";
import { dropSuggestionsOf } from "@/lib/data";
import { removeEntry, undoRecord } from "@/lib/entry-files";
import { rows } from "@/lib/house";
import { idFrom } from "@/lib/ids";
import { fold } from "@/lib/text";
import { cleanName, type Company, type ItemKind, NAME_MAX, WORK, type WorkPerson, cleanAliases, isDemand, itemTitle, peopleNamed, readCompanies } from "@/lib/work";
import { isNobody, isPersonName } from "@/lib/work-said";

/** What is written of work, by the page and by the conversation, always as the member; what a turn of the assistant did there, and its undo. */

type Db = SupabaseClient;
type Refused = { error: string };

export const SHARED_PERSON = "Quem está em um registro “Nosso” não pode ser de uma empresa: só você vê o que é de trabalho.";
const NOT_SAVED = "Não consegui salvar. Tente de novo.";
const NO_COMPANY = "Essa empresa não existe mais.";

// Companies and people ----------------------------------------------------------------------------------------------

/** Every person of the member, of a company or of none. */
export const readOwnPeople = (db: Db, userId: string) =>
  rows<WorkPerson>(db.from("people").select("id, name, relation, company_id").eq("owner_id", userId).order("created_at", { ascending: false }).order("id").limit(1000), "people");

/** Makes a company, or changes the one with `id`. */
export async function saveCompany(db: Db, said: { id?: string; name: string; aliases: string[]; ended_on?: string | null }): Promise<{ id: string } | Refused> {
  const name = cleanName(said.name);
  if (!name) return { error: "Escreva o nome da empresa." };
  if (said.name.replace(/\s+/g, " ").trim().length > NAME_MAX) return { error: `O nome tem no máximo ${NAME_MAX} caracteres.` };
  const row = { name, aliases: cleanAliases(said.aliases, name), ...(said.ended_on === undefined ? {} : { ended_on: said.ended_on }) };
  // The names are told apart as the assistant tells them: "nautica" is "Náutica". The database only knows of capitals.
  const same = (await readCompanies(db)).find((c) => c.id !== said.id && fold(c.name) === fold(name));
  if (same) return { error: `Você já tem uma empresa chamada ${same.name}.` };
  const table = db.from("companies");
  const { data, error } = await (said.id ? table.update(row).eq("id", said.id) : table.insert(row)).select("id").maybeSingle();
  if (error) return { error: error.code === "23505" ? `Você já tem uma empresa chamada ${name}.` : NOT_SAVED };
  return data ? { id: data.id as string } : { error: NO_COMPANY };
}

/** How many records have the company's name. Null when it could not be read. */
export async function recordsOf(db: Db, companyId: string) {
  const { count, error } = await db.from("entries").select("id", { count: "exact", head: true }).eq("company_id", companyId);
  return error ? null : (count ?? 0);
}

/** Its records and its people stay, with no company. */
export const deleteCompany = async (db: Db, id: string) => !(await db.from("companies").delete().eq("id", id)).error;

/** The first of these names that is of somebody of a company, as it is kept: a record of the two cannot name them. */
export async function namedAtWork(db: Db, userId: string, names: string[]): Promise<string | null> {
  if (names.length === 0) return null;
  const people = await readOwnPeople(db, userId);
  return people.find((p) => p.company_id && names.some((n) => fold(n) === fold(p.name)))?.name ?? null;
}

/** Whether a person is in a record of the two. Null when it could not be read. */
async function isShared(db: Db, personId: string) {
  const { data, error } = await db.from("entry_people").select("entry_id, entries!inner(visibility)").eq("person_id", personId).eq("entries.visibility", "household").limit(1);
  return error ? null : data.length > 0;
}

/** Says of which company a person is, and as what; null for none. Who is in a shared record is refused. */
export async function placePerson(db: Db, id: string, to: { company_id: string | null; relation: string | null; name?: string }): Promise<string | null> {
  const relation = to.relation?.replace(/\s+/g, " ").trim().slice(0, NAME_MAX) || null;
  if (to.company_id) {
    const shared = await isShared(db, id);
    if (shared !== false) return shared ? SHARED_PERSON : NOT_SAVED;
  }
  const row = { company_id: to.company_id, relation, ...(to.name ? { name: to.name } : {}), ...(to.company_id ? { visibility: "private" } : {}) };
  const { data, error } = await db.from("people").update(row).eq("id", id).select("id");
  if (error) return error.code === "23505" ? "Você já tem alguém com esse nome." : NOT_SAVED;
  return data.length === 0 ? "Essa pessoa não existe mais." : null;
}

/** A new person of the member alone. Null when it could not be made. */
export async function makePerson(db: Db, userId: string, said: { name: string; relation?: string | null; company_id?: string | null }): Promise<WorkPerson | null> {
  const name = cleanName(said.name);
  if (!name) return null;
  const { data } = await db
    .from("people")
    .insert({ owner_id: userId, visibility: "private", name, relation: said.relation ?? null, company_id: said.company_id ?? null })
    .select("id, name, relation, company_id")
    .maybeSingle();
  return data as WorkPerson | null;
}

/** The ids of the people of a form, by the names as they were typed: each is known, or is made, of no company, since the form does not say of which. Nobody is made when one of them is in doubt. What is no name ("pediram") is refused, or with `leave` left out. `made`: the new ones. */
export async function peopleIn(db: Db, userId: string, names: string[], company: string | null, leave = false): Promise<{ of: Map<string, string>; made: string[] } | Refused> {
  const of = new Map<string, string>();
  const made: string[] = [];
  if (names.length === 0) return { of, made };
  const [companies, people] = await Promise.all([readCompanies(db), readOwnPeople(db, userId)]);
  const unknown: string[] = [];
  for (const name of new Set(names)) {
    const whole = people.filter((p) => fold(p.name) === fold(name));
    const found = whole.length > 0 ? whole : isNobody(name) ? [] : peopleNamed(people, companies, name, company);
    if (found.length > 1) return { error: `Há mais de uma pessoa que pode ser “${name}”. Escreva o nome completo.` };
    if (found.length === 1) of.set(name, found[0].id);
    else if (isPersonName(name, companies)) unknown.push(name);
    else if (!leave) return { error: `Ainda não sei quem é “${name}”. Escreva o nome.` };
  }
  for (const name of unknown) {
    const twin = unknown.find((n) => of.has(n) && fold(n) === fold(name));
    const id = twin ? of.get(twin) : (await makePerson(db, userId, { name }))?.id;
    if (!id) return { error: NOT_SAVED };
    if (!twin) made.push(name);
    of.set(name, id);
  }
  return { of, made };
}

// Meetings and demands ----------------------------------------------------------------------------------------------

export type NewItem = { kind: ItemKind; summary: string; asked_by: string | null; due_on: string | null };
export type NewMeeting = { title: string | null; at: string; company: string | null; people: string[]; raw: string; source: "app" | "whatsapp"; items: NewItem[] };
export type Saved = { id: string; kind: string; summary: string | null };

/** Only a demand can be due; what nobody asked has nobody who did. */
const asItem = (item: NewItem) => ({ ...item, due_on: isDemand(item.kind) ? item.due_on : null, summary: item.summary.trim().slice(0, 300) });

/** Saves a meeting with its items, all or nothing. The meeting is the first of what comes back; null when nothing was saved. */
export async function saveMeeting(db: Db, m: NewMeeting): Promise<Saved[] | null> {
  const { data, error } = await db.rpc("save_meeting", { p_title: m.title, p_at: m.at, p_company: m.company, p_people: m.people, p_raw: m.raw, p_source: m.source, p_items: m.items.map(asItem) });
  if (error) {
    console.error("save_meeting failed", error.code);
    return null;
  }
  const saved = data as Saved[];
  await embedAll(db, saved.map((s, i) => ({ id: s.id, summary: s.summary, raw_text: i === 0 ? m.raw : (s.summary ?? "") })));
  return saved;
}

/** The embeddings of several records in one call; without them a search still goes by the words, and a later turn fills them in. */
async function embedAll(db: Db, records: { id: string; summary: string | null; raw_text: string }[]) {
  const vectors = await embed(records.map((r) => (r.summary === r.raw_text ? r.raw_text : entryEmbeddingText(r.summary, r.raw_text))));
  if (vectors) await Promise.all(records.map((r, i) => db.from("entries").update({ embedding: toVector(vectors[i]) }).eq("id", r.id)));
}

/**
 * A meeting written in the form, once: `form` is chosen by the form, and is kept with it. When the answer was lost and it
 * is sent again as it was, it is the same meeting; sent again with something changed, it takes the place of that one.
 */
export async function saveMeetingOnce(db: Db, form: string, m: NewMeeting): Promise<string | null> {
  const said = idFrom(JSON.stringify(m));
  const { data: before, error } = await db.from("entries").select("id, data").eq("kind", "meeting").eq("data->>form", form).limit(1).maybeSingle();
  if (error) return null;
  if (before && (before.data as { said?: string }).said === said) return before.id as string;
  if (before && !(await deleteMeeting(db, before.id as string, true))) return null;
  const saved = await saveMeeting(db, m);
  if (!saved) return null;
  const { error: unmarked } = await db.from("entries").update({ data: { form, said } }).eq("id", saved[0].id);
  // Without its mark it could be saved twice: it goes, and the person sends it again.
  if (unmarked) {
    await deleteMeeting(db, saved[0].id, true);
    return null;
  }
  return saved[0].id;
}

/** Deletes a meeting, and with `all` what came out of it: each record as any other is deleted, with its files. */
export async function deleteMeeting(db: Db, id: string, all: boolean): Promise<boolean> {
  const { data, error } = all ? await db.from("entries").select("id").eq("meeting_id", id) : { data: [], error: null };
  if (error) return false;
  for (const item of data) if (!(await removeEntry(db, item.id as string))) return false;
  return removeEntry(db, id);
}

/** Marks demands as done, or as still to do: all or none. */
export async function setDone(db: Db, ids: string[], done: boolean) {
  const { error } = await db.rpc("set_work_done", { p_ids: ids, p_done: done });
  if (error) console.error("set_work_done failed", error.code);
  return !error;
}

// What a turn of the assistant did here, kept in `messages.data.us`, and its undo -----------------------------------

type CompanyRow = Omit<Company, "id">;
export type WorkDone =
  /** `before`: what it said until then; null when it was made. */
  | { did: "company"; id: string; before: CompanyRow | null }
  | { did: "work_person"; id: string; before: { company_id: string | null; relation: string | null } | null }
  | { did: "meeting"; id: string; items: string[] }
  | { did: "demand_done"; id: string }
  /** Put back among the open ones; it had been done at `at`. */
  | { did: "demand_open"; id: string; at: string };

export const isWorkDone = (d: { did: string }): d is WorkDone => ["company", "work_person", "meeting", "demand_done", "demand_open"].includes(d.did);

const isUsed = async (reads: PromiseLike<{ count: number | null; error: unknown }>[]) => (await Promise.all(reads)).some(({ count, error }) => error || (count ?? 0) > 0);

/** Undoes one thing. What was undone, in words, or null when it was already gone, or something else is of it by now. */
export async function undoWork(db: Db, d: WorkDone): Promise<string | null> {
  const head = { count: "exact", head: true } as const;
  if (d.did === "company" || d.did === "work_person") {
    const [table, made, changed] = d.did === "company" ? (["companies", "Empresa apagada", "Empresa como era"] as const) : (["people", "Pessoa apagada", "Pessoa como era"] as const);
    if (d.before) {
      const { data } = await db.from(table).update(d.before).eq("id", d.id).select("name").maybeSingle();
      return data && `${changed}: ${data.name}`;
    }
    const uses = d.did === "company"
      ? [db.from("entries").select("id", head).eq("company_id", d.id), db.from("people").select("id", head).eq("company_id", d.id)]
      : [db.from("entries").select("id", head).eq("asked_by", d.id), db.from("entry_people").select("entry_id", head).eq("person_id", d.id), db.from("reminders").select("id", head).eq("person_id", d.id)];
    if (await isUsed(uses)) return null;
    const { data } = await db.from(table).delete().eq("id", d.id).select("name").maybeSingle();
    return data && `${made}: ${data.name}`;
  }
  const { data: entry } = await db.from("entries").select("summary, raw_text").eq("id", d.id).maybeSingle();
  if (!entry) return null;
  const title = itemTitle(entry);
  if (d.did === "meeting") {
    // What has a file by now stays, as undoing never deletes one.
    const { data: items } = await db.from("entries").select("id").in("id", d.items);
    const gone = await Promise.all((items ?? []).map((item) => undoRecord(db, item.id as string)));
    await dropSuggestionsOf(db, d.items);
    const whole = gone.every((g) => g === "undone") && (await undoRecord(db, d.id)) === "undone";
    return whole ? `Reunião apagada com o que saiu dela: ${title}` : gone.includes("undone") ? `O que tem arquivo ficou. O resto da reunião saiu: ${title}` : null;
  }
  if (d.did === "demand_done") return (await setDone(db, [d.id], false)) ? `De volta às abertas: ${title}` : null;
  const { data } = await db.from("entries").update({ done_at: d.at }).eq("id", d.id).is("done_at", null).select("id");
  return data?.length ? `Feita de novo: ${title}` : null;
}

/** The chip of each thing done, like `noteChips`. */
export async function workChips(db: Db, done: WorkDone[]) {
  const read = async <T extends { id: string }>(table: string, columns: string, kinds: WorkDone["did"][]) => {
    const ids = done.filter((d) => kinds.includes(d.did)).map((d) => d.id);
    return new Map((ids.length ? await rows<T>(db.from(table).select(columns).in("id", ids), table) : []).map((r) => [r.id, r]));
  };
  const [companies, people, entries] = await Promise.all([
    read<Company>("companies", "id, name, aliases, ended_on", ["company"]),
    read<WorkPerson & { companies: { name: string } | null }>("people", "id, name, relation, company_id, companies(name)", ["work_person"]),
    read<{ id: string; summary: string | null; raw_text: string; done_at: string | null }>("entries", "id, summary, raw_text, done_at", ["meeting", "demand_done", "demand_open"]),
  ]);
  return (d: WorkDone): { text: string; href: string } | { undone: string } => {
    if (d.did === "company") {
      const c = companies.get(d.id);
      if (!c) return { undone: "Empresa desfeita." };
      if (d.before && c.name === d.before.name && c.ended_on === d.before.ended_on && c.aliases.join("\n") === d.before.aliases.join("\n")) return { undone: `Empresa como era: ${c.name}` };
      return { text: `Empresa: ${c.name}`, href: `${WORK}/empresas` };
    }
    if (d.did === "work_person") {
      const p = people.get(d.id);
      if (!p) return { undone: "Pessoa desfeita." };
      if (d.before && p.company_id === d.before.company_id && p.relation === d.before.relation) return { undone: `Pessoa como era: ${p.name}` };
      return { text: [p.name, p.relation, p.companies?.name].filter(Boolean).join(", "), href: `${WORK}/empresas` };
    }
    const e = entries.get(d.id);
    if (!e) return { undone: d.did === "meeting" ? "Reunião desfeita." : "Essa demanda não existe mais." };
    if (d.did === "meeting") return { text: `Reunião: ${itemTitle(e)}`, href: `${WORK}?id=${d.id}` };
    const isDone = d.did === "demand_done";
    if (Boolean(e.done_at) !== isDone) return { undone: `${isDone ? "De volta às abertas" : "Feita de novo"}: ${itemTitle(e)}` };
    return { text: `${isDone ? "Feita" : "De volta às abertas"}: ${itemTitle(e)}`, href: `/registros?id=${d.id}` };
  };
}
