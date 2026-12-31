"use server";

import { refresh } from "next/cache";
import { separate } from "@/lib/ai/meeting-items";
import { dropSuggestionsOf, embedEntry } from "@/lib/data";
import { TEXT_MAX, namesOf, textProblem } from "@/lib/entries";
import { removeEntry } from "@/lib/entry-files";
import { requireMember } from "@/lib/session";
import { isId } from "@/lib/text";
import { isDate, localMinute, todayLocal, zonedInstant } from "@/lib/time";
import { oneOf } from "@/lib/vocab";
import { type Draft, ITEM_KINDS, NAME_MAX, WORK, draftsOf, isDemand, personLabel, readCompanies, readWorkPeople } from "@/lib/work";
import { deleteCompany, deleteMeeting, makePerson, peopleIn, placePerson, readOwnPeople, saveCompany, saveMeetingOnce, setDone } from "@/lib/work-writes";
import { inOurWords, newPeople } from "@/lib/work-said";

/** What the pages of work write, as the member. Each action answers with a line for the person when it did not save. */

const NOT_SAVED = "Não consegui salvar. Tente de novo.";
const NO_MEETING = "Essa reunião não existe mais.";
const get = (form: FormData, name: string) => String(form.get(name) ?? "").trim();
/** An id of a field, or null for "none". */
const idIn = (form: FormData, name: string) => (isId(get(form, name)) ? get(form, name) : null);
const failed = <T extends string>(why: T) => {
  refresh();
  return why;
};

/** What was asked, or promised, is done, or open again. */
export async function markDemand(_: string | null, form: FormData): Promise<string | null> {
  const { supabase } = await requireMember();
  const id = get(form, "id");
  const saved = isId(id) && (await setDone(supabase, [id], get(form, "done") === "1"));
  refresh();
  return saved ? null : "Não consegui marcar. Tente de novo.";
}

// Meetings ----------------------------------------------------------------------------------------------------------

export type Told = { company: string | null; title: string; at: string; people: string; text: string };

/** What the assistant understood of a meeting, before it is saved; `items` null when it did not answer. */
export async function understand(told: Told): Promise<{ title: string; items: Draft[] | null } | { error: string }> {
  const { supabase, timezone } = await requireMember();
  const text = String(told.text).replace(/\r\n/g, "\n");
  const problem = textProblem(text);
  if (problem) return { error: problem };
  const [companies, people] = await Promise.all([readCompanies(supabase).catch(() => []), readWorkPeople(supabase).catch(() => [])]);
  const those = told.company ? people.filter((p) => p.company_id === told.company) : people;
  const there = String(told.people).split(",").map((p) => p.trim()).filter(Boolean);
  const answer = await separate({ text, today: todayLocal(timezone), people: [...there, ...those.slice(0, 40).map((p) => personLabel(p, companies))] });
  return answer ? { ...answer, items: inOurWords(answer.items, text, there, { companies, people, company: told.company }) } : { title: "", items: null };
}

/** Saves a meeting with what was corrected of it, once, however many times it is sent: `form` is chosen by the form. `made`: who is new, in words. */
export async function noteMeeting(form: string, told: Told, drafts: Draft[]): Promise<{ error: string } | { id: string; made: string }> {
  const { supabase: db, userId, timezone } = await requireMember();
  const raw = String(told.text).replace(/\r\n/g, "\n");
  const problem = textProblem(raw);
  if (problem) return { error: problem };
  const [date, time] = String(told.at).split("T");
  if (!isDate(date)) return { error: "Escolha a data." };
  if (!isId(String(form)) || raw.length > TEXT_MAX) return { error: NOT_SAVED };
  const company = isId(String(told.company)) ? told.company : null;
  const items = draftsOf(drafts);
  const there = String(told.people).split(",").map((n) => n.trim()).filter(Boolean).slice(0, 30);
  const ids = await peopleIn(db, userId, [...there, ...items.map((i) => i.asker).filter(Boolean)], company, true);
  if ("error" in ids) return ids;
  const id = await saveMeetingOnce(db, form, {
    title: String(told.title).trim().slice(0, 300) || null,
    at: zonedInstant(date, time, timezone).toISOString(),
    company,
    people: there.flatMap((n) => ids.of.get(n) ?? []),
    raw,
    source: "app",
    items: items.map((i) => ({ kind: i.kind, summary: i.summary, asked_by: ids.of.get(i.asker) ?? null, due_on: i.due || null })),
  });
  if (!id) return { error: "Não consegui salvar a reunião. Tente de novo." };
  refresh();
  return { id, made: ids.made.length > 0 ? newPeople(ids.made) : "" };
}

/** What names a meeting, when it was and who was there. What came out of it goes to the same company. */
export async function updateMeeting(_: string | null, form: FormData): Promise<string | null> {
  const { supabase: db, userId, timezone } = await requireMember();
  const id = get(form, "id");
  if (!isId(id)) return NO_MEETING;
  const { data: was, error: unread } = await db.from("entries").select("summary, raw_text, company_id, occurred_at").eq("id", id).eq("kind", "meeting").maybeSingle();
  if (unread) return NOT_SAVED;
  if (!was) return NO_MEETING;
  const [date, time] = get(form, "occurred_at").split("T");
  if (!isDate(date)) return "Escolha a data.";
  const at = zonedInstant(date, time, timezone).toISOString();
  const company_id = idIn(form, "company_id");
  const names = namesOf(form).slice(0, 30);
  const ids = await peopleIn(db, userId, names, company_id);
  if ("error" in ids) return ids.error;
  const summary = get(form, "summary").slice(0, 300) || null;
  // The field holds no seconds: left as it was, it writes nothing.
  const moved = localMinute(at, timezone) !== localMinute(was.occurred_at as string, timezone);
  const { error } = await db.from("entries").update({ summary, company_id, ...(moved ? { occurred_at: at } : {}) }).eq("id", id);
  if (error) return NOT_SAVED;
  if (company_id !== was.company_id) {
    const { error: left } = await db.from("entries").update({ company_id }).eq("meeting_id", id);
    if (left) return failed("A reunião mudou de empresa, mas não o que saiu dela. Tente de novo.");
  }
  await db.from("entry_people").delete().eq("entry_id", id);
  const there = [...new Set(names.map((n) => ids.of.get(n)!))];
  if (there.length > 0) await db.from("entry_people").insert(there.map((person_id) => ({ entry_id: id, person_id })));
  if (summary !== was.summary) await embedEntry(db, id, summary, was.raw_text as string);
  refresh();
  return null;
}

/** Deletes a meeting, alone or with all that came out of it (`all`), and leads to the page. */
export async function removeMeeting(all: boolean, _: string | null, form: FormData): Promise<string | object> {
  const { supabase: db } = await requireMember();
  const id = get(form, "id");
  const { data: items } = all && isId(id) ? await db.from("entries").select("id").eq("meeting_id", id) : { data: [] };
  if (!isId(id) || !(await deleteMeeting(db, id, all))) return failed("Não consegui excluir tudo. Veja o que ficou e tente de novo.");
  await dropSuggestionsOf(db, (items ?? []).map((i) => i.id as string));
  refresh();
  return { go: WORK, done: { text: all ? "Reunião excluída, com o que saiu dela." : "Reunião excluída. O que saiu dela ficou.", removed: true } };
}

/** What a form says of one thing that came out of a meeting. */
async function itemIn(form: FormData, company: string | null) {
  const { supabase: db, userId } = await requireMember();
  const [kind, summary] = [oneOf(ITEM_KINDS, form.get("kind")) ?? "note", get(form, "summary").replace(/\s+/g, " ").slice(0, 300)];
  if (!summary) return { error: "Escreva o que foi." };
  const [asker, due] = isDemand(kind) ? [get(form, "asker").slice(0, NAME_MAX), get(form, "due_on")] : ["", ""];
  const ids = await peopleIn(db, userId, asker ? [asker] : [], company);
  if ("error" in ids) return ids;
  return { db, row: { kind, summary, asked_by: ids.of.get(asker) ?? null, due_on: isDate(due) ? due : null, ...(isDemand(kind) ? {} : { done_at: null }) } };
}

/** One more thing of a meeting. */
export async function addItem(_: string | null, form: FormData): Promise<string | { id: string }> {
  const { supabase } = await requireMember();
  const { data: meeting } = await supabase.from("entries").select("id, company_id, occurred_at").eq("id", idIn(form, "meeting")).eq("kind", "meeting").maybeSingle();
  if (!meeting) return NO_MEETING;
  const said = await itemIn(form, meeting.company_id as string | null);
  if ("error" in said) return said.error;
  const { data } = await said.db
    .from("entries")
    .insert({ ...said.row, raw_text: said.row.summary, area: "work", source: "app", occurred_at: meeting.occurred_at, company_id: meeting.company_id, meeting_id: meeting.id })
    .select("id")
    .maybeSingle();
  if (!data) return NOT_SAVED;
  if (said.row.asked_by) await said.db.from("entry_people").insert({ entry_id: data.id, person_id: said.row.asked_by });
  await embedEntry(said.db, data.id as string, null, said.row.summary);
  refresh();
  return { id: data.id as string };
}

/** Changes one, or moves it to another meeting, whose company it takes, or to none. */
export async function updateItem(_: string | null, form: FormData): Promise<string | null> {
  const { supabase: db } = await requireMember();
  const id = get(form, "id");
  const to = idIn(form, "meeting");
  const [{ data: was, error }, { data: meeting }] = await Promise.all([
    db.from("entries").select("summary, raw_text, company_id, meeting_id, asked_by").eq("id", id).neq("kind", "meeting").maybeSingle(),
    to ? db.from("entries").select("company_id").eq("id", to).eq("kind", "meeting").maybeSingle() : { data: null },
  ]);
  if (error) return NOT_SAVED;
  if (!was) return "Isso não existe mais.";
  if (to && !meeting) return NO_MEETING;
  const company_id = to && to !== was.meeting_id ? (meeting!.company_id as string | null) : (was.company_id as string | null);
  const said = await itemIn(form, company_id);
  if ("error" in said) return said.error;
  const { error: kept } = await db.from("entries").update({ ...said.row, company_id, meeting_id: to }).eq("id", id);
  if (kept) return NOT_SAVED;
  if (said.row.asked_by !== was.asked_by) {
    if (was.asked_by) await db.from("entry_people").delete().eq("entry_id", id).eq("person_id", was.asked_by);
    if (said.row.asked_by) await db.from("entry_people").upsert({ entry_id: id, person_id: said.row.asked_by });
  }
  if (said.row.summary !== was.summary) await embedEntry(db, id, said.row.summary, was.raw_text as string);
  refresh();
  return null;
}

export async function removeItem(_: string | null, form: FormData): Promise<string | null> {
  const { supabase: db } = await requireMember();
  const id = get(form, "id");
  const gone = await removeEntry(db, id);
  if (gone) await dropSuggestionsOf(db, [id]);
  refresh();
  return gone ? null : "Não consegui excluir. Tente de novo.";
}

// Companies and people ----------------------------------------------------------------------------------------------

/** Makes a company, or changes the one with `id`. */
export async function keepCompany(_: string | null, form: FormData): Promise<string | { id: string }> {
  const { supabase } = await requireMember();
  const saved = await saveCompany(supabase, { id: idIn(form, "id") ?? undefined, name: get(form, "name"), aliases: get(form, "aliases").split(",") });
  refresh();
  return "error" in saved ? saved.error : saved;
}

/** "Não trabalho mais aqui", and back: `ended` is the day, or nothing. */
export async function endCompany(_: string | null, form: FormData): Promise<string | null> {
  const { supabase: db, timezone } = await requireMember();
  const said = get(form, "ended");
  const { data } = await db.from("companies").update({ ended_on: said === "hoje" ? todayLocal(timezone) : isDate(said) ? said : null }).eq("id", get(form, "id")).select("id");
  refresh();
  return data?.length ? null : NOT_SAVED;
}

export async function removeCompany(_: string | null, form: FormData): Promise<string | null> {
  const { supabase } = await requireMember();
  const gone = isId(get(form, "id")) && (await deleteCompany(supabase, get(form, "id")));
  refresh();
  return gone ? null : "Não consegui excluir a empresa. Tente de novo.";
}

/** Somebody of a company: a new person, or one that the member has already, who is of none. */
export async function addPerson(_: string | null, form: FormData): Promise<string | null> {
  const { supabase: db, userId } = await requireMember();
  const [name, relation, company_id] = [get(form, "name").replace(/\s+/g, " ").slice(0, NAME_MAX), get(form, "relation") || null, idIn(form, "company_id")];
  if (!name) return "Escreva o nome.";
  const known = (await readOwnPeople(db, userId)).find((p) => p.name.localeCompare(name, "pt-BR", { sensitivity: "accent" }) === 0);
  let problem: string | null;
  if (known?.company_id && known.company_id !== company_id) problem = `Você já tem ${known.name} em outra empresa. Escreva o nome completo.`;
  else if (known) problem = await placePerson(db, known.id, { company_id, relation });
  else problem = (await makePerson(db, userId, { name, relation, company_id })) ? null : NOT_SAVED;
  refresh();
  return problem;
}

export async function updatePerson(_: string | null, form: FormData): Promise<string | null> {
  const { supabase } = await requireMember();
  const name = get(form, "name").replace(/\s+/g, " ").slice(0, NAME_MAX);
  if (form.has("name") && !name) return "Escreva o nome.";
  const problem = isId(get(form, "id")) ? await placePerson(supabase, get(form, "id"), { company_id: idIn(form, "company_id"), relation: get(form, "relation") || null, ...(name ? { name } : {}) }) : NOT_SAVED;
  refresh();
  return problem;
}
