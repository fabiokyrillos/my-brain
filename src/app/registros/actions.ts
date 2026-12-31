"use server";

import type { SupabaseClient } from "@supabase/supabase-js";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { requireSession } from "@/lib/session";
import { embedEntry, setEntryPeople } from "@/lib/data";
import { aboutOf, namesOf, textProblem, typedText } from "@/lib/entries";
import { NO_DAY, expiryIn, readPurchase } from "@/lib/expiries";
import { finishFile, removeEntry, removeFile, startFile, undoRecord } from "@/lib/entry-files";
import { isId } from "@/lib/text";
import { isDate, localMinute } from "@/lib/time";
import { NAME_MAX, isDemand, isOfWork } from "@/lib/work";
import { namedAtWork, peopleIn } from "@/lib/work-writes";

const NOT_SAVED = "Não consegui salvar o registro. Tente de novo.";

/**
 * What a form says of work: nothing for a record that is not of it, or that is of the two; and only what was asked, or
 * promised, has who asked and a day. A shared record that names a person of a company is refused: only the member sees that.
 */
async function workIn(db: SupabaseClient, userId: string, form: FormData, about: { area: string | null; kind: string; visibility: string }): Promise<{ error: string } | { company_id: string | null; asked_by: string | null; due_on: string | null }> {
  if (about.visibility === "household") {
    const name = await namedAtWork(db, userId, namesOf(form));
    if (name) return { error: `${name} é de uma empresa, e só você vê o que é de trabalho. Tire o nome ou deixe o registro “Só meu”.` };
  }
  if (!isOfWork(about)) return { company_id: null, asked_by: null, due_on: null };
  const [company, asker, due] = ["company_id", "asker", "due_on"].map((name) => String(form.get(name) ?? "").trim());
  const company_id = isId(company) ? company : null;
  if (!isDemand(about.kind)) return { company_id, asked_by: null, due_on: null };
  const people = await peopleIn(db, userId, asker ? [asker.slice(0, NAME_MAX)] : [], company_id);
  if ("error" in people) return people;
  return { company_id, asked_by: people.of.get(asker.slice(0, NAME_MAX)) ?? null, due_on: isDate(due) ? due : null };
}
/** Who asked is one of its people. */
const addAsker = async (db: SupabaseClient, entry_id: string, person_id: string | null) => {
  if (person_id) await db.from("entry_people").upsert({ entry_id, person_id });
};

/**
 * A record written by hand: what the form says, and nothing made of it. Answers a line for the person when it was not
 * saved. `id`: chosen by the form, once, so that however many times it is sent there is one record.
 */
export async function createEntry(id: string, formData: FormData): Promise<string | null> {
  const { supabase, userId, timezone } = await requireSession();
  const raw_text = typedText(formData);
  const problem = textProblem(raw_text);
  if (problem) return problem;
  if (!isId(String(id))) return NOT_SAVED;
  const expiry = expiryIn(formData);
  if (!expiry) return NO_DAY;

  // One deleted while the form was open leaves the record, of no purchase, as it does with one that was saved.
  const of = String(formData.get("transaction_id") ?? "");
  const purchase = isId(of) ? await readPurchase(supabase, of).catch(() => undefined) : null;
  if (purchase === undefined) return NOT_SAVED;

  const { occurred_at, ...about } = aboutOf(formData, timezone);
  const work = await workIn(supabase, userId, formData, about);
  if ("error" in work) return work.error;
  const row = { ...about, ...expiry, ...work, transaction_id: purchase?.id ?? null, id, owner_id: userId, source: "app", raw_text, occurred_at: occurred_at ?? new Date().toISOString() };
  let { error } = await supabase.from("entries").insert(row);
  // It was saved before, and the answer was lost on its way: what the form says now takes the place of that one.
  if (error?.code === "23505" && (await undoRecord(supabase, id)) === "undone") ({ error } = await supabase.from("entries").insert(row));
  if (error) return NOT_SAVED;

  await setEntryPeople(supabase, userId, id, namesOf(formData), about.visibility);
  await addAsker(supabase, id, work.asked_by);
  await embedEntry(supabase, id, about.summary, raw_text);
  // Or the browser's "back" would show the list, and Hoje, without it.
  refresh();
  return null;
}

/** Edits what the person may change on an entry; raw_text is never touched. */
export async function updateEntry(_: string | null, formData: FormData): Promise<string | null> {
  const { supabase, userId, timezone } = await requireSession();
  const id = String(formData.get("id") ?? "");
  const { data: entry, error: unread } = await supabase.from("entries").select("id, kind, summary, raw_text, occurred_at, company_id, asked_by, asker:people!entries_asked_by(name)").eq("id", id).maybeSingle();
  if (unread) return NOT_SAVED;
  if (!entry) return "Esse registro não existe mais.";
  const expiry = expiryIn(formData);
  if (!expiry) return NO_DAY;

  const { occurred_at, ...said } = aboutOf(formData, timezone);
  // A meeting stays one, and nothing else becomes one by a form.
  const about = { ...said, kind: entry.kind === "meeting" || said.kind === "meeting" ? (entry.kind as typeof said.kind) : said.kind };
  const { summary, visibility } = about;
  const work = await workIn(supabase, userId, formData, about);
  if ("error" in work) return work.error;
  // The field holds no seconds: left as it was, it writes nothing.
  const moved = occurred_at && localMinute(occurred_at, timezone) !== localMinute(entry.occurred_at, timezone);
  const { error } = await supabase
    .from("entries")
    .update({ ...about, ...expiry, ...work, ...(isOfWork(about) ? {} : { meeting_id: null }), ...(isDemand(about.kind) ? {} : { done_at: null }), ...(moved ? { occurred_at } : {}) })
    .eq("id", id);
  if (error) return NOT_SAVED;

  // What came out of a meeting is of the company of it.
  if (entry.kind === "meeting" && work.company_id !== entry.company_id) await supabase.from("entries").update({ company_id: work.company_id }).eq("meeting_id", id);
  const before = work.asked_by !== entry.asked_by ? (entry.asker as unknown as { name: string } | null)?.name : null;
  await setEntryPeople(
    supabase,
    userId,
    id,
    namesOf(formData).filter((n) => n !== before),
    visibility,
  );
  await addAsker(supabase, id, work.asked_by);
  if (summary !== entry.summary) await embedEntry(supabase, id, summary, entry.raw_text);
  refresh();
  return null;
}

/** Deletes a record with its files, and goes back to the list as it was: `list` is its query. */
export async function deleteEntry(list: string, _: string | null, formData: FormData): Promise<string | null> {
  const { supabase } = await requireSession();
  if (!(await removeEntry(supabase, String(formData.get("id") ?? "")))) return "Não consegui excluir o registro. Tente de novo.";
  // Or the browser's "back" would show Hoje as it was, with the record in it.
  refresh();
  redirect(`/registros${list ? `?${new URLSearchParams(String(list))}` : ""}`);
}

// The files of a record. The browser sends each one straight to Storage, between these two.

/** Where to send a file of the record, or why it is not kept. */
export async function startAttachment(entryId: string, file: { name: string; type: string; size: number }) {
  const { supabase } = await requireSession();
  return startFile(supabase, String(entryId), { name: String(file.name), type: String(file.type), size: Number(file.size) });
}

/** The file was sent: it goes on the record. A line for the person when it could not. */
export async function finishAttachment(entryId: string, path: string, name: string): Promise<string | null> {
  const { supabase } = await requireSession();
  return finishFile(supabase, String(entryId), String(path), String(name));
}

export async function removeAttachment(_: string | null, formData: FormData): Promise<string | null> {
  const { supabase } = await requireSession();
  const removed = await removeFile(supabase, String(formData.get("id") ?? ""));
  refresh();
  return removed ? null : "Não consegui excluir o anexo. Tente de novo.";
}
