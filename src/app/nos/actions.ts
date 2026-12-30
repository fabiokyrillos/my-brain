"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import type { SupabaseClient } from "@supabase/supabase-js";
import { type Search, searchPlace } from "@/lib/ai/place-search";
import { type PinNote, locate, readPlaceLink } from "@/lib/geocode";
import { type Replaced, addPhoto, addThumb, deletePhoto, deleteVisits, replaceOldVisitPhoto, thumblessLink } from "@/lib/photos";
import { type FromLink, mapsLinkIn } from "@/lib/place-lookup";
import { readMembers } from "@/lib/house";
import { monthName, wordsOf } from "@/lib/moments";
import { requireMember, requireSession } from "@/lib/session";
import { yearHref } from "@/lib/year-review";
import type { Done } from "@/components/done-line";
import { keeping } from "./saving";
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
  readJar,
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

/** Creates a moment, or edits the one whose id the form carries. One of a year that is not on the screen (`year`) says where it is. */
export async function writeMoment(_: Notice, form: FormData): Promise<Notice | { done: Done }> {
  const { supabase } = await requireSession();
  const [id, date] = [get(form, "id") || undefined, get(form, "date")];
  const m = { id, title: get(form, "title"), body: get(form, "body"), date, markedBy: get(form, "marked_by") || null };
  const year = date.slice(0, 4);
  const kept = await keeping(supabase, "moment", id, () => saveMoment(supabase, m), () => ({
    text: id ? "Salvo." : "Momento guardado.",
    more: year === get(form, "year") ? undefined : { label: `Ver em ${year}`, href: yearHref(Number(year)) },
  }));
  return "error" in kept ? kept.error : { done: kept.done };
}

/** The same from the page of a trip, which it stays on: which moment it is, and its day. */
export async function keepMoment(form: FormData): Promise<{ id: string; date: string; done: Done } | { error: string }> {
  const { supabase } = await requireSession();
  const date = get(form, "date");
  const kept = await keeping(supabase, "moment", undefined, () => saveMoment(supabase, { title: get(form, "title"), body: get(form, "body"), date, markedBy: get(form, "marked_by") || null }));
  return "error" in kept ? kept : { id: kept.saved.id, date, done: kept.done };
}

/** Sets or clears when the paper of a moment went into the jar. `at`: what it was, for "Desfazer". */
export async function markJar(_: Notice, form: FormData): Promise<Notice> {
  const { supabase } = await requireSession();
  const at = get(form, "at");
  const saved = await setInJar(supabase, get(form, "id"), get(form, "in_jar") === "1", Number.isNaN(Date.parse(at)) ? undefined : at);
  refresh();
  return saved ? null : "Não consegui salvar. Tente de novo.";
}

/** The papers of the jar of a year, asked for when it is opened: until then no page has a word or a day of them. */
export async function openJar(year: number) {
  const { supabase } = await requireMember();
  if (!Number.isInteger(year) || year < 1900 || year > 9999) return [];
  const [papers, members] = await Promise.all([readJar(supabase, year), readMembers(supabase)]);
  return papers.map((m) => ({ ...wordsOf(m, members), month: monthName(m.happened_on).toLowerCase(), at: m.in_pot_at }));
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

/** What is said of the pin of a place that was saved from another page, in few words; its own page has the rest (`aviso`). */
const pinSaid = (id: string, note?: string) => {
  if (!note) return { said: "" };
  const said = note === "ok" ? " O lugar está no mapa." : note === "rua" ? " O pino do lugar ficou num ponto aproximado." : note === "mantido" ? " O pino do lugar não mudou." : note === "dados" ? " Os outros dados do lugar, não." : " O lugar ficou sem pino.";
  return { said, more: { label: "Ver o lugar", href: placePage(id, note) } };
};

/**
 * "Registrar visita": what the page says of it, and its id, which its photos go to. The form chooses the id, `visit_id`,
 * and sends the same one again (`again`) when the answer did not come: the visit that was saved then is the one there is.
 */
export async function addVisit(form: FormData): Promise<{ id: string; done: Done } | Refused> {
  const { supabase } = await requireSession();
  const id = get(form, "place_id");
  const visit = get(form, "visit_id");
  if (!isId(visit)) return { error: "Não consegui registrar a visita." };
  const there = get(form, "again") === "1" && Boolean((await supabase.from("place_visits").select("id").eq("id", visit).maybeSingle()).data);
  const place = id ? null : placeOf(form);
  if (place && "error" in place) return place;
  const details = place && (place.address || place.instagram_url || place.maps_url);
  const known = details ? placesNamed(await readPlaces(supabase), place.name, place.neighborhood)[0] : undefined;
  if (known && !there) return { error: `Já existe o lugar ${placeLabel(known)}: escolha-o na lista e mude os dados dele em "Editar o lugar".` };
  const save = async () => {
    const done = await recordVisit(supabase, place ?? { id }, visitOf(form), "app", visit);
    if ("error" in done) return { error: done.error };
    // The function that records a visit knows only the name, the neighbourhood, the kind and the cuisines of a new place.
    const saved = place && done.place_created ? await saveWithPin(supabase, form, place, done.place_id) : null;
    // Saved the first time, it had taken the place off "Quero ir" by then: the form knows that it was there.
    return { ...done, wished: there ? get(form, "wished") === "1" : done.wished, id: done.visit_id, note: saved ? ("error" in saved ? "dados" : saved.note) : undefined };
  };
  const kept = await keeping(supabase, "visit", undefined, save, (v) => {
    const { said, more } = pinSaid(v.place_id, v.note);
    return { text: `Visita guardada.${said}`, more, with: { visit: { created: v.place_created, wished: v.wished } } };
  });
  return "error" in kept ? kept : { id: kept.saved.id, done: kept.done };
}

export async function editVisit(_: Notice, form: FormData): Promise<Notice | { done: Done }> {
  const { supabase } = await requireSession();
  const id = get(form, "id");
  const kept = await keeping(supabase, "visit", id, () => updateVisit(supabase, id, visitOf(form)));
  return "error" in kept ? kept.error : { done: kept.done };
}

/** Deletes the visit, its dishes and its photos, files first. */
export async function deleteVisit(_: Notice, form: FormData): Promise<Notice> {
  const { supabase } = await requireSession();
  const gone = await deleteVisits(supabase, { visit: get(form, "id") });
  refresh();
  return gone ? null : "Não consegui excluir a visita. Tente de novo.";
}

const placeNotes = (form: FormData) => get(form, "notes").slice(0, 2000) || null;

/** "Quero ir": a place with no visit yet. */
export async function addWish(_: Notice, form: FormData): Promise<Notice | { done: Done }> {
  const { supabase } = await requireSession();
  const place = placeOf(form);
  if ("error" in place) return place.error;
  const kept = await keeping(supabase, "place", undefined, () => saveWithPin(supabase, form, { ...place, notes: placeNotes(form), wants_to_go: true }), (p) => {
    const { said, more } = pinSaid(p.id, p.note);
    return { text: `Lugar guardado.${said}`, more };
  });
  return "error" in kept ? kept.error : { done: kept.done };
}

/** "Editar lugar", from its page, which tells what there is to say about its pin. */
export async function editPlace(_: Notice, form: FormData): Promise<Notice | { done: Done; go?: string }> {
  const { supabase } = await requireSession();
  const id = get(form, "id");
  const place = placeOf(form);
  if ("error" in place) return place.error;
  const kept = await keeping(supabase, "place", id, () => saveWithPin(supabase, form, { ...place, notes: placeNotes(form) }, id), (p) => ({ text: "Salvo.", go: p.note && placePage(id, p.note) }));
  return "error" in kept ? kept.error : { done: kept.done, go: kept.go };
}

/** "Quero ir" of a place, with one press. The form carries what it becomes. */
export async function wantToGo(_: Notice, form: FormData): Promise<Notice> {
  const { supabase } = await requireSession();
  const { data } = await supabase.from("places").update({ wants_to_go: get(form, "on") === "1" }).eq("id", get(form, "id")).select("id").maybeSingle();
  refresh();
  return data ? null : "Não consegui salvar. Tente de novo.";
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
