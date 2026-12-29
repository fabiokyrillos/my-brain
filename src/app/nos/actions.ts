"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import type { SupabaseClient } from "@supabase/supabase-js";
import { type Search, searchPlace } from "@/lib/ai/place-search";
import { type PinNote, locate, readPlaceLink } from "@/lib/geocode";
import { type Replaced, addPhoto, addThumb, deletePhoto, deleteVisits, replaceOldVisitPhoto, thumblessLink } from "@/lib/photos";
import { type FromLink, mapsLinkIn } from "@/lib/place-lookup";
import { requireSession } from "@/lib/session";
import { isId } from "@/lib/text";
import { PLACE_KIND_KEYS, oneOf } from "@/lib/vocab";
import {
  type PlaceFields,
  type Refused,
  type VisitFields,
  cuisineList,
  linkOf,
  parseRating,
  placeLabel,
  placesNamed,
  readPlaces,
  readStory,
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
  refresh();
  if (date.slice(0, 4) !== get(form, "year")) redirect(`/nos?ver=retrospectiva&ano=${date.slice(0, 4)}`);
  return null;
}

/** The same from the page of a trip, which it stays on: which moment it is, and its day. */
export async function keepMoment(form: FormData): Promise<{ id: string; date: string } | { error: string }> {
  const { supabase } = await requireSession();
  const date = get(form, "date");
  const saved = await saveMoment(supabase, { title: get(form, "title"), body: get(form, "body"), date, markedBy: get(form, "marked_by") || null });
  if ("error" in saved) return saved;
  refresh();
  return { id: saved.id, date };
}

/** Sets or clears when the paper of a moment went into the jar. `at`: what it was, for "Desfazer". */
export async function markJar(_: Notice, form: FormData): Promise<Notice> {
  const { supabase } = await requireSession();
  const at = get(form, "at");
  const saved = await setInJar(supabase, get(form, "id"), get(form, "in_jar") === "1", Number.isNaN(Date.parse(at)) ? undefined : at);
  refresh();
  return saved ? null : "Não consegui salvar. Tente de novo.";
}

export async function deleteMoment(_: Notice, form: FormData): Promise<Notice> {
  const { supabase } = await requireSession();
  const { error } = await supabase.from("moments").delete().eq("id", get(form, "id"));
  refresh();
  return error ? "Não consegui excluir o momento. Tente de novo." : null;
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

const placePage = (id: string, note?: string) => `/nos?ver=lugares&lugar=${id}${note ? `&aviso=${note}` : ""}`;

/**
 * "Buscar dados": what the Google Maps link in the form and then the web say about one place, for the person to check in
 * the form. Saves nothing. The search gets the time that is left of the page's 60 seconds, 45 at most.
 */
export async function lookUpPlace(asked: { name: string; neighborhood: string; city: string; maps_url: string }): Promise<{ link: FromLink | null; search: Search }> {
  const end = Date.now() + 57_000;
  const { supabase } = await requireSession();
  const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
  const pasted = mapsLinkIn(text(asked?.maps_url, 2000));
  const [link, places] = await Promise.all([pasted ? readPlaceLink(pasted) : null, readPlaces(supabase)]);
  const place = {
    name: text(asked?.name, 120) || link?.name || "",
    neighborhood: text(asked?.neighborhood, 80) || link?.neighborhood || "",
    city: text(asked?.city, 80) || link?.city || "",
    ...(link?.name && { maps_name: link.name }),
  };
  if (!place.name) return { link, search: { failed: "unnamed" } };
  return { link, search: await searchPlace(place, cuisineList(places.flatMap((p) => p.cuisines), 200), Math.min(45_000, end - Date.now())) };
}

/** What the fields of `PlaceFields` say, checked. */
function placeOf(form: FormData): PlaceFields | Refused {
  const links = { instagram_url: linkOf(get(form, "instagram_url"), true), maps_url: linkOf(get(form, "maps_url")) };
  if (get(form, "instagram_url") && !links.instagram_url) return { error: "O Instagram precisa ser um endereço ou um @nome." };
  if (get(form, "maps_url") && !links.maps_url) return { error: "O mapa precisa ser um endereço da internet." };
  return {
    name: get(form, "name"),
    kind: oneOf(PLACE_KIND_KEYS, form.get("kind")) ?? "restaurant",
    cuisines: split(get(form, "cuisines")),
    neighborhood: get(form, "neighborhood"),
    city: get(form, "city").slice(0, 80) || null,
    address: get(form, "address").slice(0, 200) || null,
    ...links,
  };
}

/** Saves the place, then its pin. What to say about the pin on the place's page, if anything. */
async function saveWithPin(db: SupabaseClient, form: FormData, place: PlaceFields, id?: string): Promise<{ id: string; note?: PinNote } | Refused> {
  const { data: before } = id
    ? await db.from("places").select("address, neighborhood, city, maps_url, latitude, longitude").eq("id", id).maybeSingle()
    : { data: null };
  const saved = await savePlace(db, place, id);
  if ("error" in saved) return saved;
  const now = { address: place.address ?? null, neighborhood: place.neighborhood, city: place.city ?? null, maps_url: place.maps_url ?? null };
  const hints = { state: get(form, "found_state").slice(0, 80) || null, country: get(form, "found_country").slice(0, 80) || null };
  const { pin, note } = await locate(before, now, get(form, "searched") === "1", hints);
  if (pin === undefined) return { ...saved, note };
  const { error } = await db.from("places").update({ latitude: pin?.latitude ?? null, longitude: pin?.longitude ?? null }).eq("id", saved.id);
  return { ...saved, note: error ? "falhou" : note };
}

/** "Nova visita": then the place's page, with what was saved. */
export async function addVisit(_: Notice, form: FormData): Promise<Notice> {
  const { supabase } = await requireSession();
  const id = get(form, "place_id");
  const place = id ? null : placeOf(form);
  if (place && "error" in place) return place.error;
  const details = place && (place.address || place.instagram_url || place.maps_url);
  const known = details ? placesNamed(await readPlaces(supabase), place.name, place.neighborhood)[0] : undefined;
  if (known) return `Já existe o lugar ${placeLabel(known)}: escolha-o na lista e mude os dados dele em "Editar o lugar".`;
  const done = await recordVisit(supabase, place ?? { id }, visitOf(form), "app");
  if ("error" in done) return done.error;
  refresh();
  if (get(form, "stay")) return null;
  // The function that records a visit knows only the name, the neighbourhood, the kind and the cuisines of a new place.
  const saved = place && done.place_created ? await saveWithPin(supabase, form, place, done.place_id) : null;
  redirect(placePage(done.place_id, saved ? ("error" in saved ? "dados" : saved.note) : undefined));
}

export async function editVisit(_: Notice, form: FormData): Promise<Notice> {
  const { supabase } = await requireSession();
  const saved = await updateVisit(supabase, get(form, "id"), visitOf(form));
  if ("error" in saved) return saved.error;
  refresh();
  return null;
}

/** Deletes the visit, its dishes and its photos, files first. */
export async function deleteVisit(_: Notice, form: FormData): Promise<Notice> {
  const { supabase } = await requireSession();
  const gone = await deleteVisits(supabase, { visit: get(form, "id") });
  refresh();
  return gone ? null : "Não consegui excluir a visita. Tente de novo.";
}

/** "Quero ir": a place with no visit yet. Its page opens when there is something to say about its pin. */
export async function addWish(_: Notice, form: FormData): Promise<Notice> {
  const { supabase } = await requireSession();
  const place = placeOf(form);
  if ("error" in place) return place.error;
  const saved = await saveWithPin(supabase, form, { ...place, notes: get(form, "notes").slice(0, 2000) || null, wants_to_go: true });
  if ("error" in saved) return saved.error;
  refresh();
  if (saved.note) redirect(placePage(saved.id, saved.note));
  return null;
}

export async function editPlace(_: Notice, form: FormData): Promise<Notice> {
  const { supabase } = await requireSession();
  const id = get(form, "id");
  const place = placeOf(form);
  if ("error" in place) return place.error;
  const saved = await saveWithPin(
    supabase,
    form,
    { ...place, notes: get(form, "notes").slice(0, 2000) || null, wants_to_go: get(form, "wants_to_go") === "1" },
    id,
  );
  if ("error" in saved) return saved.error;
  refresh();
  redirect(placePage(id, saved.note ?? "salvo"));
}

/** Deletes the place and, with it, its visits, their dishes and their photos, files first. */
export async function deletePlace(_: Notice, form: FormData): Promise<Notice> {
  const { supabase } = await requireSession();
  if (!(await deleteVisits(supabase, { place: get(form, "id") }))) return "Não consegui excluir o lugar. Tente de novo.";
  refresh();
  redirect("/nos?ver=lugares");
}

const copiesOf = (form: FormData) => {
  const [photo, thumb] = [form.get("photo"), form.get("thumb")];
  return photo instanceof Blob && thumb instanceof Blob ? { photo, thumb } : null;
};

/** What the sheet of a pin shows of its place. */
export async function placeStory(id: string) {
  const { supabase } = await requireSession();
  return isId(String(id)) ? readStory(supabase, String(id)) : null;
}

/** One photo of a visit, already shrunk by the browser; the page is refreshed by the browser after the last one. */
export async function sendPhoto(form: FormData): Promise<Notice> {
  const { supabase } = await requireSession();
  const copies = copiesOf(form);
  return copies ? addPhoto(supabase, get(form, "visit_id"), copies) : "Escolha uma foto.";
}

/** "Criar miniaturas", one photo at a time: where the photo is, then its thumbnail. */
export async function photoToShrink(id: string) {
  const { supabase } = await requireSession();
  return thumblessLink(supabase, String(id));
}

export async function sendThumb(form: FormData): Promise<boolean> {
  const { supabase } = await requireSession();
  const thumb = form.get("thumb");
  return thumb instanceof Blob && addThumb(supabase, get(form, "id"), thumb);
}

/** "Reduzir" on a photo of the old app; the page is refreshed by the browser. */
export async function reducePhoto(form: FormData): Promise<Replaced> {
  const { supabase } = await requireSession();
  const copies = copiesOf(form);
  return copies ? replaceOldVisitPhoto(supabase, get(form, "id"), copies) : "failed";
}

export async function editCaption(_: Notice, form: FormData): Promise<Notice> {
  const { supabase } = await requireSession();
  const caption = get(form, "caption").slice(0, 300) || null;
  const { data } = await supabase.from("visit_photos").update({ caption }).eq("id", get(form, "id")).select("id").maybeSingle();
  if (!data) return "Não consegui salvar a legenda.";
  refresh();
  return null;
}

export async function removePhoto(_: Notice, form: FormData): Promise<Notice> {
  const { supabase } = await requireSession();
  const gone = await deletePhoto(supabase, get(form, "id"));
  refresh();
  return gone ? null : "Não consegui excluir a foto. Tente de novo.";
}
