"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { requireSession } from "@/lib/session";
import { PLACE_KIND_KEYS, oneOf } from "@/lib/vocab";
import {
  type VisitFields,
  dayWords,
  drawMoment,
  linkOf,
  parseRating,
  recordVisit,
  saveMoment,
  savePlace,
  setInJar,
  updateVisit,
} from "@/lib/us";

/** Each action used by a NoticeForm answers with a line for the person, or null when it was saved. */
type Notice = string | null;

const get = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const split = (v: string) => v.split(",");

export type Draw = { title?: string; text: string | null; foot?: string } | null;

export async function draw(_: Draw, form: FormData): Promise<Draw> {
  const { supabase } = await requireSession();
  const year = Number(get(form, "year"));
  if (!Number.isInteger(year)) return null;
  const m = await drawMoment(supabase, year);
  if (!m) return { text: `O potinho de ${year} está vazio.` };
  return { title: m.title, text: m.body, foot: `${dayWords(m.happened_on)} · ${m.marked_by_name}` };
}

/** Creates a moment, or edits the one whose id the form carries; opens its year when it is not the one on screen. */
export async function writeMoment(_: Notice, form: FormData): Promise<Notice> {
  const { supabase } = await requireSession();
  const date = get(form, "date");
  const saved = await saveMoment(supabase, {
    id: get(form, "id") || undefined,
    title: get(form, "title"),
    body: get(form, "body"),
    date,
    markedBy: get(form, "marked_by") || null,
  });
  if ("error" in saved) return saved.error;
  if (date.slice(0, 4) !== get(form, "year")) redirect(`/nos?ano=${date.slice(0, 4)}`);
  refresh();
  return null;
}

/** "No potinho": sets or clears the day the paper note went into the jar. */
export async function markJar(form: FormData) {
  const { supabase } = await requireSession();
  await setInJar(supabase, get(form, "id"), get(form, "in_jar") === "1");
  refresh();
}

export async function deleteMoment(form: FormData) {
  const { supabase } = await requireSession();
  await supabase.from("moments").delete().eq("id", get(form, "id"));
  refresh();
}

function visitOf(form: FormData): VisitFields {
  const all = (k: string) => form.getAll(k).map((v) => String(v).trim());
  const [ids, ratings, notes] = [all("item_id"), all("item_rating"), all("item_notes")];
  return {
    date: get(form, "date"),
    rating: parseRating(get(form, "rating")),
    notes: get(form, "notes").slice(0, 2000) || null,
    companions: get(form, "companions").slice(0, 200) || null,
    items: all("item_name")
      .map((name, i) => ({ id: ids[i], name: name.slice(0, 120), rating: parseRating(ratings[i] ?? ""), notes: notes[i]?.slice(0, 500) || null }))
      .filter((i) => i.name),
  };
}

const placePage = (id: string) => `/nos?ver=lugares&lugar=${id}`;

/** "Nova visita": then the place's page, with what was saved. */
export async function addVisit(_: Notice, form: FormData): Promise<Notice> {
  const { supabase } = await requireSession();
  const id = get(form, "place_id");
  const place = id
    ? { id }
    : {
        name: get(form, "name"),
        neighborhood: get(form, "neighborhood") || null,
        kind: oneOf(PLACE_KIND_KEYS, form.get("kind")),
        cuisines: split(get(form, "cuisines")),
      };
  const done = await recordVisit(supabase, place, visitOf(form), "app");
  if ("error" in done) return done.error;
  if (get(form, "stay")) refresh();
  else redirect(placePage(done.place_id));
  return null;
}

export async function editVisit(_: Notice, form: FormData): Promise<Notice> {
  const { supabase } = await requireSession();
  const saved = await updateVisit(supabase, get(form, "id"), visitOf(form));
  if ("error" in saved) return saved.error;
  refresh();
  return null;
}

export async function deleteVisit(form: FormData) {
  const { supabase } = await requireSession();
  await supabase.from("place_visits").delete().eq("id", get(form, "id"));
  refresh();
}

/** "Quero ir": a place with no visit yet. */
export async function addWish(_: Notice, form: FormData): Promise<Notice> {
  const { supabase } = await requireSession();
  const saved = await savePlace(supabase, {
    name: get(form, "name"),
    kind: oneOf(PLACE_KIND_KEYS, form.get("kind")) ?? "restaurant",
    cuisines: split(get(form, "cuisines")),
    neighborhood: get(form, "neighborhood"),
    notes: get(form, "notes").slice(0, 2000) || null,
    wants_to_go: true,
  });
  if ("error" in saved) return saved.error;
  refresh();
  return null;
}

export async function editPlace(_: Notice, form: FormData): Promise<Notice> {
  const { supabase } = await requireSession();
  const links = { instagram_url: linkOf(get(form, "instagram_url"), true), maps_url: linkOf(get(form, "maps_url")) };
  if (get(form, "instagram_url") && !links.instagram_url) return "O Instagram precisa ser um endereço ou um @nome.";
  if (get(form, "maps_url") && !links.maps_url) return "O mapa precisa ser um endereço da internet.";
  const saved = await savePlace(
    supabase,
    {
      name: get(form, "name"),
      kind: oneOf(PLACE_KIND_KEYS, form.get("kind")) ?? "restaurant",
      cuisines: split(get(form, "cuisines")),
      neighborhood: get(form, "neighborhood"),
      city: get(form, "city").slice(0, 80) || null,
      address: get(form, "address").slice(0, 200) || null,
      notes: get(form, "notes").slice(0, 2000) || null,
      wants_to_go: get(form, "wants_to_go") === "1",
      ...links,
    },
    get(form, "id"),
  );
  if ("error" in saved) return saved.error;
  refresh();
  return null;
}

/** Deletes the place and, with it, its visits and their dishes. */
export async function deletePlace(form: FormData) {
  const { supabase } = await requireSession();
  await supabase.from("places").delete().eq("id", get(form, "id"));
  redirect("/nos?ver=lugares");
}
