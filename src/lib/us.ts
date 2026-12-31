import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { escapeLike, fold } from "@/lib/finance";
import { type NoteDone, isNoteDone, noteChips, undoNote } from "@/lib/board";
import { type HouseMember, type Source, dayText, houseToday, rows } from "@/lib/house";
import { waitAgain } from "@/lib/inbox";
import { type Pictured, deleteVisits, photoLinks, thumbOf } from "@/lib/photos";
import { addDays, isDate, relativeDay } from "@/lib/time";
import { type TipDone, isTipDone, tipChips, undoTip } from "@/lib/tips";
import { type TripDone, isTripDone, tripChips, undoTrip } from "@/lib/trips";
import { type WorkDone, isWorkDone, undoWork, workChips } from "@/lib/work-writes";
import { PLACE_KINDS, type PlaceKind } from "@/lib/vocab";

/**
 * "Nós": the moments of the year and the places, shared by /nos, the agent's tools and the chips. Every count and
 * every average comes from the SQL functions of migration 20261221172317; code only finds rows and puts them in words.
 */

type Db = SupabaseClient;
export type Refused = { error: string };

/** How a moment of both is signed, the label `moment_counts` and `draw_moment` use. */
export const COUPLE = "Casal";

export type Moment = { id: string; title: string; body: string | null; happened_on: string; marked_by: string | null; in_pot_at: string | null };
export type Drawn = { moment_id: string; title: string; body: string | null; happened_on: string; marked_by_name: string };
export type Place = {
  place_id: string;
  name: string;
  kind: PlaceKind;
  cuisines: string[];
  neighborhood: string | null;
  city: string | null;
  wants_to_go: boolean;
  visits: number;
  last_visited_on: string | null;
  average_rating: number | null;
  has_pin: boolean;
};
export type Item = { id?: string; name: string; rating: number | null; notes: string | null };
export type Dish = { item_id: string; item: string; item_rating: number | null; place_id: string; place: string; visited_on: string; visit_rating: number | null };

// Words.

/** A rating, the one place it is written: "4,5 ★". */
export const formatRating = (n: number) => `${n.toFixed(1).replace(".", ",")} ★`;
export const visitsText = (n: number) => (n === 0 ? "nenhuma visita" : n === 1 ? "1 visita" : `${n} visitas`);
export const markedBy = (members: HouseMember[], id: string | null) =>
  id ? (members.find((m) => m.id === id)?.display_name ?? "—") : COUPLE;
export const placeLabel = (p: { name: string; neighborhood: string | null }) => (p.neighborhood ? `${p.name} (${p.neighborhood})` : p.name);

/** "20 de dezembro", with "hoje" or "ontem" in front, and the year when it is not this one. */
export function dayWords(date: string) {
  const relative = relativeDay(date, houseToday());
  return [relative === "hoje" || relative === "ontem" ? relative : null, dayText(date, "long")].filter(Boolean).join(", ");
}

// What a person typed or said, checked.

/** From 1 to 5, with one decimal at most. */
export const isRating = (n: number) => n >= 1 && n <= 5 && Math.abs(n * 10 - Math.round(n * 10)) < 1e-9;

/** "4", "4,5" or "4.5"; null when empty, NaN when it is no rating. */
export function parseRating(text: string) {
  if (!text.trim()) return null;
  const n = /^\d+([.,]\d+)?$/.test(text.trim()) ? Number(text.trim().replace(",", ".")) : NaN;
  return isRating(n) ? n : NaN;
}

/** A web address that is safe to link, "https://" added when missing; an Instagram "@name" becomes its page. */
export function linkOf(value: string | null, instagram = false) {
  const text = value?.trim();
  if (!text) return null;
  const name = instagram ? /^@?([\w.]+)$/.exec(text)?.[1] : undefined;
  if (name && !/\.com(\.br)?$/i.test(name)) return `https://www.instagram.com/${name}/`;
  try {
    const url = new URL(/^[a-z][a-z\d+.-]*:/i.test(text) ? text : `https://${text}`);
    return /^https?:$/.test(url.protocol) && url.hostname.includes(".") ? url.href : null;
  } catch {
    return null;
  }
}

/** Trimmed, without repeats. */
export function cuisineList(list: string[], max = 10) {
  const clean = list.map((c) => c.trim().slice(0, 40)).filter(Boolean);
  return clean.filter((c, i) => clean.findIndex((x) => fold(x) === fold(c)) === i).slice(0, max);
}

const past = (v: unknown): v is string => isDate(v) && addDays(v, 0) === v && v <= houseToday();

// Moments.

const MOMENT = "id, title, body, happened_on, marked_by, in_pot_at";

export const readMoments = (db: Db, year: number) =>
  rows<Moment>(
    db.from("moments").select(MOMENT).gte("happened_on", `${year}-01-01`).lte("happened_on", `${year}-12-31`)
      .order("happened_on", { ascending: false }).order("created_at", { ascending: false }),
    "moments",
  );
/** Those of a year whose paper is in the jar, from the first on: read only once it is opened. */
export const readJar = (db: Db, year: number) =>
  rows<Moment & { in_pot_at: string }>(
    db.from("moments").select(MOMENT).not("in_pot_at", "is", null).gte("happened_on", `${year}-01-01`).lte("happened_on", `${year}-12-31`).order("happened_on").order("created_at"),
    "moments in the jar",
  );
/** Those of some days, from the first on, for the page of a trip: a paper that went into the jar is not asked for at all, as nothing of it may be told there. */
export const momentsBetween = (db: Db, from: string, to: string) =>
  rows<Moment>(
    db.from("moments").select(MOMENT).is("in_pot_at", null).gte("happened_on", from).lte("happened_on", to).order("happened_on").order("created_at"),
    "moments of some days",
  );
/** The visits to places on some days, from the first on. */
export const visitsBetween = (db: Db, from: string, to: string) =>
  rows<{ id: string; place_id: string; visited_on: string; rating: number | null; places: { name: string; neighborhood: string | null } }>(
    db.from("place_visits").select("id, place_id, visited_on, rating, places(name, neighborhood)").gte("visited_on", from).lte("visited_on", to).order("visited_on").order("created_at"),
    "visits of some days",
  );
export const momentCounts = (db: Db, year: number) =>
  rows<{ label: string; total: number; in_pot: number }>(db.rpc("moment_counts", { p_year: year }), "moment_counts");
/** One moment at random from the year's jar; undefined when the jar is empty. */
export const drawMoment = async (db: Db, year: number) =>
  (await rows<Drawn>(db.rpc("draw_moment", { p_year: year }), "draw_moment"))[0] as Drawn | undefined;
/** The years that have moments, and the current one, newest first. */
export async function momentYears(db: Db) {
  const days = await rows<{ happened_on: string }>(db.from("moments").select("happened_on"), "moment years");
  return [...new Set([houseToday(), ...days.map((d) => d.happened_on)].map((d) => Number(d.slice(0, 4))))].sort((a, b) => b - a);
}

/** Creates a moment, or edits the one with `id`. */
export async function saveMoment(
  db: Db,
  m: { id?: string; title: string; body: string | null; date: string; markedBy: string | null },
  source: Source = "app",
): Promise<{ id: string } | Refused> {
  const title = m.title.trim().slice(0, 120);
  if (!title) return { error: "Escreva o título do momento." };
  if (!past(m.date)) return { error: "Escolha uma data que já passou, ou hoje." };
  const row = { title, body: m.body?.trim().slice(0, 4000) || null, happened_on: m.date, marked_by: m.markedBy };
  const query = m.id ? db.from("moments").update(row).eq("id", m.id) : db.from("moments").insert({ ...row, source });
  const { data, error } = await query.select("id").maybeSingle();
  return error || !data ? { error: "Não consegui salvar o momento." } : { id: data.id as string };
}

/** Puts a moment's paper note in the jar (now, unless `at` is given) or takes it out. */
export async function setInJar(db: Db, id: string, inJar: boolean, at?: string) {
  const { data } = await db
    .from("moments")
    .update({ in_pot_at: inJar ? (at ?? new Date().toISOString()) : null })
    .eq("id", id)
    .select("title")
    .maybeSingle();
  return data as { title: string } | null;
}

// Places.

/** A word without accents and without the ending of gender and plural: "italiano" also finds "Italiana". */
const stem = (word: string) => (fold(word).length > 4 ? fold(word).replace(/[ao]?s?$/, "") : fold(word));
const has = (text: string | null, word: string) => Boolean(text) && fold(text as string).includes(stem(word));

/**
 * `places_overview`. The words are matched here and not by the function, which looks for them exactly as written: a
 * person says "japonês" for the cuisine "Japonesa". Everything the function would find is found here too.
 */
export async function readPlaces(db: Db, f: { query?: string | null; kind?: PlaceKind | null; wishlist?: boolean | null } = {}) {
  const all = await rows<Place>(
    db.rpc("places_overview", { p_kind: f.kind ?? null, p_wishlist: f.wishlist ?? null }),
    "places_overview",
  );
  const word = f.query?.trim();
  return word ? all.filter((p) => [p.name, p.neighborhood, ...p.cuisines].some((v) => has(v, word))) : all;
}

/** `search_visit_items`; when it finds nothing, the dishes whose name differs from the word only by accents or ending. */
export async function searchDishes(db: Db, query: string) {
  const search = (word: string) =>
    rows<Dish>(db.rpc("search_visit_items", { p_query: escapeLike(word), p_limit: 50 }), "search_visit_items");
  const found = await search(query);
  if (found.length > 0 || !query.trim()) return found;
  const names = await rows<{ name: string }>(db.from("visit_items").select("name"), "dishes");
  const near = [...new Set(names.map((n) => fold(n.name)).filter((n) => has(n, query)))];
  const written = near.map((n) => names.find((x) => fold(x.name) === n)?.name as string).slice(0, 10);
  const more = (await Promise.all(written.map(search))).flat();
  return more.filter((d, i) => more.findIndex((x) => x.item_id === d.item_id) === i);
}

/** The city most of the places are in, offered while a city is not filled in. */
export function usualCity(places: Place[]) {
  const cities = places.map((p) => p.city?.trim()).filter((c): c is string => Boolean(c));
  const times = (city: string) => cities.filter((c) => fold(c) === fold(city)).length;
  return cities.reduce<string | null>((best, c) => (best === null || times(c) > times(best) ? c : best), null);
}

/** The places a name means: case and accents ignored, and the neighbourhood when given. */
export function placesNamed(places: Place[], name: string, neighborhood?: string | null) {
  const wanted = fold(name);
  const named = places.filter((p) => fold(p.name) === wanted || fold(placeLabel(p)) === wanted);
  return neighborhood?.trim() ? named.filter((p) => fold(p.neighborhood ?? "") === fold(neighborhood)) : named;
}

/** What the map tells of a place without leaving it: the figures, the last three visits and the last small photos. */
export type Story = {
  average: string | null;
  visits: number;
  wished: boolean;
  last: { id: string; day: string; rating: string | null; dishes: string }[];
  photos: string[];
};

/** Null when the place is gone. */
export async function readStory(db: Db, id: string): Promise<Story | null> {
  type Row = { id: string; visited_on: string; rating: number | null; visit_items: { name: string }[]; visit_photos: (Omit<Pictured, "thumb_path"> & { thumb_path: string | null })[] };
  const [places, visits] = await Promise.all([
    readPlaces(db),
    rows<Row>(
      db.from("place_visits").select("id, visited_on, rating, visit_items(name), visit_photos(bucket, path, thumb_path)").eq("place_id", id)
        .order("visited_on", { ascending: false }).order("created_at", { ascending: false })
        .order("rating", { referencedTable: "visit_items", ascending: false, nullsFirst: false }).order("name", { referencedTable: "visit_items" })
        .order("created_at", { referencedTable: "visit_photos" }),
      "visits of a place",
    ),
  ]);
  const place = places.find((p) => p.place_id === id);
  if (!place) return null;
  const small = visits.flatMap((v) => v.visit_photos).filter((p): p is Pictured => p.thumb_path !== null).slice(0, 6).map(thumbOf);
  const link = await photoLinks(db, small);
  return {
    average: place.average_rating === null ? null : formatRating(place.average_rating),
    visits: place.visits,
    wished: place.wants_to_go,
    last: visits.slice(0, 3).map((v) => ({ id: v.id, day: dayWords(v.visited_on), rating: v.rating === null ? null : formatRating(v.rating), dishes: v.visit_items.map((i) => i.name).join(", ") })),
    photos: small.flatMap((p) => link(p) ?? []),
  };
}

export type PlaceFields = {
  name: string;
  kind: PlaceKind;
  cuisines: string[];
  neighborhood: string | null;
  wants_to_go?: boolean;
  city?: string | null;
  address?: string | null;
  instagram_url?: string | null;
  maps_url?: string | null;
  notes?: string | null;
};

/** Creates a place, or edits the one with `id`. One place per name and neighbourhood, accents ignored too. */
export async function savePlace(db: Db, p: PlaceFields, id?: string): Promise<{ id: string } | Refused> {
  const name = p.name.trim().slice(0, 120);
  if (!name) return { error: "Escreva o nome do lugar." };
  const same = (await readPlaces(db)).find(
    (x) => x.place_id !== id && fold(x.name) === fold(name) && fold(x.neighborhood ?? "") === fold(p.neighborhood ?? ""),
  );
  if (same) return { error: `Já existe o lugar ${placeLabel(same)}${same.wants_to_go ? ', em "Quero ir"' : ""}.` };
  const row = { ...p, name, neighborhood: p.neighborhood?.trim() || null, cuisines: cuisineList(p.cuisines) };
  const query = id ? db.from("places").update(row).eq("id", id) : db.from("places").insert(row);
  const { data, error } = await query.select("id").maybeSingle();
  return error || !data ? { error: "Não consegui salvar o lugar." } : { id: data.id as string };
}

// Visits.

export type VisitFields = { date: string; rating: number | null; notes: string | null; companions: string | null; items: Item[] };

const visitProblem = (v: VisitFields) =>
  !past(v.date)
    ? "Escolha uma data que já passou, ou hoje."
    : [v.rating, ...v.items.map((i) => i.rating)].some((r) => r !== null && !isRating(r))
      ? "As notas vão de 1 a 5, com uma casa decimal."
      : v.items.length > 30
        ? "São no máximo 30 pratos por visita."
        : null;

export type Recorded = { visit_id: string; place_id: string; place: string; place_created: boolean; visited_on: string };

/**
 * `add_place_visit`, the only way a visit is recorded. The place comes by id or by name; a name is looked for here
 * first, with accents ignored. `wished` says that the visit took the place off "Quero ir".
 * `id`: chosen by the form, once: sent again, the visit that is there comes back and nothing is written.
 */
export async function recordVisit(
  db: Db,
  place: { id: string } | { name: string; neighborhood: string | null; kind: PlaceKind | null; cuisines: string[] },
  v: VisitFields,
  source: Source,
  id?: string,
): Promise<(Recorded & { wished: boolean }) | (Refused & { same?: Place[] })> {
  const problem = visitProblem(v);
  if (problem) return { error: problem };
  const places = await readPlaces(db);
  const named = "id" in place ? places.filter((p) => p.place_id === place.id) : placesNamed(places, place.name, place.neighborhood);
  if (named.length > 1) return { error: "Há mais de um lugar com esse nome: diga o bairro.", same: named };
  if ("name" in place && !place.name.trim()) return { error: "Escolha o lugar ou escreva o nome dele." };

  const { data, error } = await db.rpc("add_place_visit", {
    ...(named[0]
      ? { p_place_id: named[0].place_id }
      : "id" in place
        ? { p_place_id: place.id }
        : {
            p_place_name: place.name.trim().slice(0, 120),
            p_neighborhood: place.neighborhood,
            p_kind: place.kind,
            p_cuisines: cuisineList(place.cuisines),
          }),
    p_visited_on: v.date,
    p_rating: v.rating,
    p_notes: v.notes,
    p_companions: v.companions,
    p_items: v.items,
    p_source: source,
    ...(id && { p_id: id }),
  });
  if (error) console.error("add_place_visit failed", error.code);
  const done = ((data ?? []) as Recorded[])[0];
  return done ? { ...done, wished: named[0]?.wants_to_go ?? false } : { error: "Não consegui registrar a visita." };
}

/** Edits a visit and its dishes: those kept stay the same rows, those taken out of the form are deleted. */
export async function updateVisit(db: Db, id: string, v: VisitFields): Promise<{ id: string } | Refused> {
  const problem = visitProblem(v);
  if (problem) return { error: problem };
  const failed = { error: "Não consegui salvar a visita inteira. Confira e tente de novo." };
  const { data } = await db
    .from("place_visits")
    .update({ visited_on: v.date, rating: v.rating, notes: v.notes, companions: v.companions })
    .eq("id", id)
    .select("id, visit_items(id)")
    .maybeSingle();
  if (!data) return failed;
  const old = (data.visit_items as { id: string }[]).map((i) => i.id);
  const items = v.items.map((i) => ({ ...i, id: i.id && old.includes(i.id) ? i.id : crypto.randomUUID(), visit_id: id }));
  if (items.length > 0 && (await db.from("visit_items").upsert(items)).error) return failed;
  const gone = old.filter((x) => !items.some((i) => i.id === x));
  if (gone.length > 0 && (await db.from("visit_items").delete().in("id", gone)).error) return failed;
  return { id };
}

// What a turn of the assistant did here, kept in `messages.data.us`, and its undo.

export type UsDone =
  | { did: "moment" | "in_jar"; id: string }
  | { did: "out_of_jar"; id: string; at: string }
  /** `created`: the visit brought the place; `wished`: it took the place off "Quero ir". */
  | { did: "visit"; id: string; created: boolean; wished: boolean }
  | { did: "wish"; id: string; created: boolean }
  | { did: "unwish"; id: string }
  /** Waiting photos (their names) that a member (`by`) put on the visit `id`, which was there already. */
  | { did: "photos"; id: string; by: string; names: string[] }
  | TripDone
  | TipDone
  | NoteDone
  | WorkDone;

/** Deletes a place that has no visit. Its name when deleted. */
async function deleteUnvisited(db: Db, id: string) {
  const { data: place } = await db.from("places").select("name, place_visits(id)").eq("id", id).maybeSingle();
  if (!place || place.place_visits.length > 0) return null;
  await db.from("places").delete().eq("id", id);
  return place.name as string;
}

/** Undoes one thing. What was undone, in words, or null when it was already gone. */
export async function undoUs(db: Db, d: UsDone): Promise<string | null> {
  if (isTripDone(d)) return undoTrip(db, d);
  if (isTipDone(d)) return undoTip(db, d);
  if (isNoteDone(d)) return undoNote(db, d);
  if (isWorkDone(d)) return undoWork(db, d);
  if (d.did === "moment") {
    const { data } = await db.from("moments").delete().eq("id", d.id).select("title").maybeSingle();
    return data ? `Momento apagado: ${data.title}` : null;
  }
  if (d.did === "in_jar" || d.did === "out_of_jar") {
    const back = d.did === "out_of_jar";
    const moment = await setInJar(db, d.id, back, back ? d.at : undefined);
    return moment && `${back ? "De volta ao potinho" : "Fora do potinho"}: ${moment.title}`;
  }
  if (d.did === "photos") {
    const back = await waitAgain(db, d.by, d.id, d.names);
    return back > 0 ? "Fotos fora da visita; esperam de novo pelo lugar" : null;
  }
  if (d.did === "visit") {
    const { data } = await db.from("place_visits").select("place_id, visited_on, places(name)").eq("id", d.id).maybeSingle();
    if (!data || !(await deleteVisits(db, { visit: d.id }))) return null;
    const visit = data as unknown as { place_id: string; visited_on: string; places: { name: string } };
    const place = d.created ? await deleteUnvisited(db, visit.place_id) : null;
    if (d.wished) await db.from("places").update({ wants_to_go: true }).eq("id", visit.place_id);
    const more = place ? "; o lugar também saiu" : d.wished ? '; o lugar voltou para "Quero ir"' : "";
    return `Visita apagada: ${visit.places.name}, ${dayWords(visit.visited_on)}${more}`;
  }
  const deleted = d.did === "wish" && d.created ? await deleteUnvisited(db, d.id) : null;
  if (deleted) return `Fora de "Quero ir": ${deleted}`;
  const { data } = await db.from("places").update({ wants_to_go: d.did === "unwish" }).eq("id", d.id).select("name").maybeSingle();
  return data ? `${d.did === "unwish" ? "De volta a" : "Fora de"} "Quero ir": ${data.name}` : null;
}

/** The chip of each thing done: its text and page while it stands, `undone` once it does not. */
export async function usChips(db: Db, done: UsDone[]) {
  const ids = (...kinds: UsDone["did"][]) => done.filter((d) => kinds.includes(d.did)).map((d) => d.id);
  const pick = async <T>(table: string, columns: string, list: string[]) =>
    new Map((list.length ? await rows<T & { id: string }>(db.from(table).select(columns).in("id", list), table) : []).map((r) => [r.id, r]));
  const [trip, tip, note, work, moments, visits, places] = await Promise.all([
    tripChips(db, done.filter(isTripDone)),
    tipChips(db, done.filter(isTipDone)),
    noteChips(db, done.filter(isNoteDone)),
    workChips(db, done.filter(isWorkDone)),
    pick<Moment>("moments", MOMENT, ids("moment", "in_jar", "out_of_jar")),
    pick<{ visited_on: string; rating: number | null; place_id: string; places: { name: string }; visit_items: { name: string }[] }>(
      "place_visits",
      "id, visited_on, rating, place_id, places(name), visit_items(name)",
      ids("visit", "photos"),
    ),
    pick<{ name: string; wants_to_go: boolean }>("places", "id, name, wants_to_go", ids("wish", "unwish")),
  ]);
  return (d: UsDone): { text: string; href: string } | { undone: string } => {
    if (isTripDone(d)) return trip(d);
    if (isTipDone(d)) return tip(d);
    if (isNoteDone(d)) return note(d);
    if (isWorkDone(d)) return work(d);
    if (d.did === "visit") {
      const v = visits.get(d.id);
      if (!v) return { undone: "Visita desfeita." };
      const parts = [v.places.name, dayText(v.visited_on), v.rating && formatRating(v.rating), v.visit_items.map((i) => i.name).join(", ")];
      return { text: `Visita: ${parts.filter(Boolean).join(" · ")}`, href: `/nos?ver=lugares&lugar=${v.place_id}` };
    }
    if (d.did === "photos") {
      const v = visits.get(d.id);
      return v ? { text: `Fotos na visita: ${v.places.name} · ${dayText(v.visited_on)}`, href: `/nos?ver=lugares&lugar=${v.place_id}` } : { undone: "Visita desfeita." };
    }
    if (d.did === "wish" || d.did === "unwish") {
      const p = places.get(d.id);
      const stands = p && p.wants_to_go === (d.did === "wish");
      if (!stands) return { undone: d.did === "wish" ? 'Fora de "Quero ir".' : p ? 'De volta a "Quero ir".' : "Lugar apagado." };
      return { text: `${d.did === "wish" ? "Quero ir" : 'Tirado de "Quero ir"'}: ${p.name}`, href: `/nos?ver=lugares&lugar=${d.id}` };
    }
    const m = moments.get(d.id);
    if (!m) return { undone: "Momento desfeito." };
    const href = `/nos?ver=retrospectiva&ano=${m.happened_on.slice(0, 4)}`;
    if (d.did === "moment") return { text: `Momento: ${m.title} · ${dayText(m.happened_on)}`, href };
    if (Boolean(m.in_pot_at) !== (d.did === "in_jar")) return { undone: d.did === "in_jar" ? "Fora do potinho." : "De volta ao potinho." };
    return { text: `${d.did === "in_jar" ? "No potinho" : "Tirado do potinho"}: ${m.title}`, href };
  };
}

export const placeKind = (kind: PlaceKind) => PLACE_KINDS[kind];
