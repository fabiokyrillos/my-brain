"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { deleteTripWithFiles } from "@/lib/covers";
import { whileSaying } from "@/lib/house";
import { CHANGED_SINCE } from "@/lib/put-off";
import { requireSession } from "@/lib/session";
import { isId } from "@/lib/text";
import {
  cityIdFor,
  copyChecklist,
  editMark,
  localStamp,
  markVisited,
  saveBooking,
  saveCity,
  saveItem,
  saveStop,
  saveTrip,
  setTick,
  stopProblem,
  unmark,
} from "@/lib/trips";
import type { RegionKind } from "@/lib/regions";
import { linkOf } from "@/lib/us";
import { BOOKING_KIND_KEYS, oneOf } from "@/lib/vocab";
import { type Kept, keeping } from "./saving";

/** Each action used by a NoticeForm answers with a line for the person, or null when it was saved. */
type Notice = string | null;

const get = (f: FormData, k: string) => String(f.get(k) ?? "").trim();

/** What an action answers after a save, with its way back (`keeping`), or a line about why it did not save. */
type Answer = Notice | Omit<Kept, "saved">;
const answerOf = (kept: Kept | { error: string }): Answer => ("error" in kept ? kept.error : { done: kept.done, go: kept.go });

/** A new trip opens on its "Roteiro", where the stops are added. */
export async function writeTrip(_: Notice, form: FormData): Promise<Answer> {
  const { supabase } = await requireSession();
  const id = get(form, "id") || undefined;
  return answerOf(
    await keeping(supabase, "trip", id, () => saveTrip(supabase, { id, title: get(form, "title"), notes: get(form, "notes") }), (saved) =>
      id ? { text: "Salvo." } : { text: "Viagem criada.", go: `/nos?ver=viagens&viagem=${saved.id}&aba=roteiro`, gone: "/nos?ver=viagens" },
    ),
  );
}

export async function deleteTrip(_: Notice, form: FormData): Promise<Notice> {
  const { supabase } = await requireSession();
  const id = get(form, "id");
  if (!isId(id) || (await deleteTripWithFiles(supabase, id)) === "failed") return "Não consegui excluir a viagem. Tente de novo.";
  refresh();
  redirect("/nos?ver=viagens");
}

const cityOfForm = (form: FormData) => ({ name: get(form, "city_name"), country: get(form, "country"), state: get(form, "state") });

/** The city is one of the list, or a new one; a name that exists in that country is the city that exists. */
export async function writeStop(_: Notice, form: FormData): Promise<Answer> {
  const { supabase } = await requireSession();
  const days = { starts_on: get(form, "starts_on"), ends_on: get(form, "ends_on") };
  const problem = stopProblem(days);
  if (problem) return problem;
  const city = get(form, "city_id") ? { id: get(form, "city_id"), created: false } : await cityIdFor(supabase, cityOfForm(form));
  if ("error" in city) return city.error;
  const id = get(form, "id") || undefined;
  return answerOf(
    await keeping(supabase, "stop", id, () => saveStop(supabase, get(form, "trip_id"), { id, city_id: city.id, ...days, notes: get(form, "notes") }), () => ({
      text: "Salvo.",
      with: city.created ? { city: city.id } : undefined,
    })),
  );
}

/** A new city opens its own page, where the tips are added. */
export async function writeCity(_: Notice, form: FormData): Promise<Answer> {
  const { supabase } = await requireSession();
  const id = get(form, "id") || undefined;
  return answerOf(
    await keeping(supabase, "city", id, () => saveCity(supabase, { id, ...cityOfForm(form), notes: get(form, "notes") }), (saved) =>
      id ? { text: "Salvo." } : { text: "Cidade criada.", go: `/nos?ver=viagens&cidade=${saved.id}`, gone: "/nos?ver=viagens&lista=cidades" },
    ),
  );
}

export async function writeBooking(_: Notice, form: FormData): Promise<Answer> {
  const { supabase } = await requireSession();
  const link = linkOf(get(form, "link"));
  if (get(form, "link") && !link) return "O link precisa ser um endereço da internet.";
  const id = get(form, "id") || undefined;
  const save = () =>
    saveBooking(supabase, get(form, "trip_id"), {
      id,
      kind: oneOf(BOOKING_KIND_KEYS, form.get("kind")) ?? "other",
      title: get(form, "title"),
      starts_at: localStamp(get(form, "starts_at").slice(0, 16)),
      ends_at: localStamp(get(form, "ends_at").slice(0, 16)),
      location: get(form, "location"),
      confirmation_code: get(form, "confirmation_code"),
      link,
      notes: get(form, "notes"),
    });
  return answerOf(await keeping(supabase, "booking", id, save));
}

/** A group typed counts before the one chosen. */
export async function writeItem(_: Notice, form: FormData): Promise<Answer> {
  const { supabase } = await requireSession();
  const id = get(form, "id") || undefined;
  return answerOf(await keeping(supabase, "item", id, () => saveItem(supabase, get(form, "trip_id"), { id, title: get(form, "title"), group: get(form, "new_group") || get(form, "group") })));
}

/** One line of the field at the top of the checklist: what was saved of it, or why it was not. */
export async function addItem(trip: string, title: string, group: string): Promise<{ id: string; title: string; category: string | null } | { error: string }> {
  const { supabase } = await requireSession();
  const saved = await saveItem(supabase, String(trip), { title: String(title), group: String(group) });
  if ("error" in saved) return { error: saved.error };
  refresh();
  return { id: saved.id, title: saved.title ?? String(title), category: saved.category ?? null };
}

/** Takes back an item just written, while nobody has ticked it or changed it since. */
export async function undoItem(item: { id: string; title: string; category: string | null }): Promise<Notice> {
  const { supabase } = await requireSession();
  const row = { title: String(item.title), category: item.category === null ? null : String(item.category), is_done: false };
  const { data, error } = await whileSaying(supabase.from("trip_checklist_items").delete().eq("id", String(item.id)), row).select("id");
  refresh();
  return error ? "Não consegui desfazer. Tente de novo." : data.length === 0 ? CHANGED_SINCE : null;
}

/** Deletes a row of a trip. */
export async function deleteRow(from: "trip_stops" | "trip_bookings" | "trip_checklist_items", _: Notice, form: FormData): Promise<Notice> {
  const { supabase } = await requireSession();
  const table = oneOf(["trip_stops", "trip_bookings", "trip_checklist_items"] as const, from);
  const failed = !table || (await supabase.from(table).delete().eq("id", get(form, "id"))).error;
  refresh();
  return failed ? "Não consegui excluir. Tente de novo." : null;
}

/** One tap on the checklist: whether the item now stands so. The page's data is read again, without a reload. */
export async function tick(id: string, done: boolean): Promise<boolean> {
  const { supabase, userId } = await requireSession();
  const saved = await setTick(supabase, String(id), done ? { by: userId } : null);
  refresh();
  if (saved !== null) return true;
  // Nothing changed: it was so already, by the other person's tap, or it could not be saved.
  const { data } = await supabase.from("trip_checklist_items").select("is_done").eq("id", String(id)).maybeSingle();
  return data?.is_done === done;
}

/** "Copiar de outra viagem": what to say about it. */
export async function copyFrom(from: string, to: string, groups: string[]): Promise<string> {
  const { supabase } = await requireSession();
  const n = await copyChecklist(supabase, String(from), String(to), groups.map(String));
  refresh();
  if (n === null) return "Não consegui copiar o checklist.";
  return n === 0 ? "Nenhum item novo: todos já estavam aqui." : n === 1 ? "Veio 1 item." : `Vieram ${n} itens.`;
}

/** What the dialog of a country or a state sends. */
const markOf = (form: FormData) => ({
  kind: (oneOf(["country", "state"] as const, form.get("kind")) ?? "country") as RegionKind,
  code: get(form, "code"),
  date: get(form, "date") || null,
  notes: get(form, "notes"),
});

export async function mark(_: Notice, form: FormData): Promise<Answer> {
  const { supabase } = await requireSession();
  const kept = await keeping(supabase, "mark", undefined, () => markVisited(supabase, markOf(form)));
  // When the other person marked it first, the page must show that too.
  if ("error" in kept) refresh();
  return answerOf(kept);
}

export async function changeMark(_: Notice, form: FormData): Promise<Answer> {
  const { supabase } = await requireSession();
  const m = markOf(form);
  const { data } = await supabase.from("visited_marks").select("id").eq("kind", m.kind).eq("code", m.code).maybeSingle();
  return answerOf(await keeping(supabase, "mark", data?.id as string | undefined, () => editMark(supabase, m)));
}

/** "Tirar a marca": the form carries the code as `id`. */
export async function removeMark(kind: RegionKind, _: Notice, form: FormData): Promise<Notice> {
  const { supabase } = await requireSession();
  const gone = await unmark(supabase, kind === "state" ? "state" : "country", get(form, "id"));
  refresh();
  return gone ? null : "Não consegui tirar a marca. Tente de novo.";
}
