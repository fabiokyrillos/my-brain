"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { requireSession } from "@/lib/session";
import {
  type RegionKind,
  cityIdFor,
  copyChecklist,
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
import { linkOf } from "@/lib/us";
import { BOOKING_KIND_KEYS, oneOf } from "@/lib/vocab";

/** Each action used by a NoticeForm answers with a line for the person, or null when it was saved. */
type Notice = string | null;

const get = (f: FormData, k: string) => String(f.get(k) ?? "").trim();

/** Refreshes the page when it was saved. */
function said(result: object | { error: string }): Notice {
  if ("error" in result) return String(result.error);
  refresh();
  return null;
}

/** A new trip opens its own page, where the stops are added. */
export async function writeTrip(_: Notice, form: FormData): Promise<Notice> {
  const { supabase } = await requireSession();
  const id = get(form, "id") || undefined;
  const saved = await saveTrip(supabase, { id, title: get(form, "title"), notes: get(form, "notes") });
  if (!id && "id" in saved) redirect(`/nos?ver=viagens&viagem=${saved.id}`);
  return said(saved);
}

export async function deleteTrip(form: FormData) {
  const { supabase } = await requireSession();
  await supabase.from("trips").delete().eq("id", get(form, "id"));
  redirect("/nos?ver=viagens");
}

const cityOfForm = (form: FormData) => ({ name: get(form, "city_name"), country: get(form, "country"), state: get(form, "state") });

/** The city is one of the list, or a new one; a name that exists in that country is the city that exists. */
export async function writeStop(_: Notice, form: FormData): Promise<Notice> {
  const { supabase } = await requireSession();
  const days = { starts_on: get(form, "starts_on"), ends_on: get(form, "ends_on") };
  const problem = stopProblem(days);
  if (problem) return problem;
  const city = get(form, "city_id") ? { id: get(form, "city_id") } : await cityIdFor(supabase, cityOfForm(form));
  if ("error" in city) return city.error;
  return said(await saveStop(supabase, get(form, "trip_id"), { id: get(form, "id") || undefined, city_id: city.id, ...days, notes: get(form, "notes") }));
}

/** A new city opens its own page, where the tips are added. */
export async function writeCity(_: Notice, form: FormData): Promise<Notice> {
  const { supabase } = await requireSession();
  const id = get(form, "id") || undefined;
  const saved = await saveCity(supabase, { id, ...cityOfForm(form), notes: get(form, "notes") });
  if (!id && "id" in saved) redirect(`/nos?ver=viagens&cidade=${saved.id}`);
  return said(saved);
}

export async function writeBooking(_: Notice, form: FormData): Promise<Notice> {
  const { supabase } = await requireSession();
  const link = linkOf(get(form, "link"));
  if (get(form, "link") && !link) return "O link precisa ser um endereço da internet.";
  return said(
    await saveBooking(supabase, get(form, "trip_id"), {
      id: get(form, "id") || undefined,
      kind: oneOf(BOOKING_KIND_KEYS, form.get("kind")) ?? "other",
      title: get(form, "title"),
      starts_at: localStamp(get(form, "starts_at").slice(0, 16)),
      ends_at: localStamp(get(form, "ends_at").slice(0, 16)),
      location: get(form, "location"),
      confirmation_code: get(form, "confirmation_code"),
      link,
      notes: get(form, "notes"),
    }),
  );
}

/** A group typed counts before the one chosen. */
export async function writeItem(_: Notice, form: FormData): Promise<Notice> {
  const { supabase } = await requireSession();
  return said(await saveItem(supabase, get(form, "trip_id"), { id: get(form, "id") || undefined, title: get(form, "title"), group: get(form, "new_group") || get(form, "group") }));
}

/** Deletes a row of a trip. */
export async function deleteRow(form: FormData) {
  const { supabase } = await requireSession();
  const table = oneOf(["trip_stops", "trip_bookings", "trip_checklist_items"] as const, form.get("table"));
  if (table) await supabase.from(table).delete().eq("id", get(form, "id"));
  refresh();
}

/** One tap on the checklist. The page's data is read again, without a reload. */
export async function tick(id: string, done: boolean) {
  const { supabase, userId } = await requireSession();
  await setTick(supabase, String(id), done ? { by: userId } : null);
  refresh();
}

/** "Copiar de outra viagem": what to say about it. */
export async function copyFrom(from: string, to: string, groups: string[]): Promise<string> {
  const { supabase } = await requireSession();
  const n = await copyChecklist(supabase, String(from), String(to), groups.map(String));
  refresh();
  if (n === null) return "Não consegui copiar o checklist.";
  return n === 0 ? "Nenhum item novo: todos já estavam aqui." : n === 1 ? "Veio 1 item." : `Vieram ${n} itens.`;
}

const regionOf = (form: FormData) => ({ kind: (oneOf(["country", "state"] as const, form.get("kind")) ?? "country") as RegionKind, code: get(form, "code") });

export async function mark(_: Notice, form: FormData): Promise<Notice> {
  const { supabase } = await requireSession();
  return said(await markVisited(supabase, { ...regionOf(form), date: get(form, "date") || null }));
}

export async function removeMark(form: FormData) {
  const { supabase } = await requireSession();
  const { kind, code } = regionOf(form);
  await unmark(supabase, kind, code);
  refresh();
}
