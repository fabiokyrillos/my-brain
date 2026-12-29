import "server-only";
import { cache } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { type Cover, deleteCityWithFiles, deleteTripWithFiles, readCovers, readOwnPhotos } from "@/lib/covers";
import { dayText, daysLeft, houseToday, rows } from "@/lib/house";
import type { RegionKind } from "@/lib/regions";
import { fold } from "@/lib/text";
import { addDays, isDate } from "@/lib/time";
import { BRAZIL_STATES, type BookingKind } from "@/lib/vocab";

/**
 * Trips, and the countries and states visited, shared by /nos, the agent's tools and the chips. A trip's dates, length,
 * status and counts come from `trips_overview`, and what was visited from `visited_overview` (migration 20261221203703);
 * code finds rows and puts them in words.
 */

type Db = SupabaseClient;
type Refused = { error: string };

export type Trip = {
  trip_id: string;
  title: string;
  notes: string | null;
  starts_on: string | null;
  ends_on: string | null;
  days: number | null;
  status: "ongoing" | "upcoming" | "past" | "undated";
  days_until: number | null;
  cities: string[];
  countries: string[];
  stops: number;
  bookings: number;
  checklist_total: number;
  checklist_done: number;
};
export type Country = { code: string; name: string; flag: string | null };
export type City = { id: string; name: string; country_code: string; state_code: string | null; notes: string | null };
export type Stop = { id: string; city_id: string; starts_on: string; ends_on: string; notes: string | null };
export type Booking = {
  id: string;
  kind: BookingKind;
  title: string;
  starts_at: string | null;
  ends_at: string | null;
  location: string | null;
  confirmation_code: string | null;
  link: string | null;
  notes: string | null;
};
export type CheckItem = { id: string; title: string; category: string | null; is_done: boolean; done_by: string | null; done_at: string | null };
export type Visited = { kind: RegionKind; code: string; name: string | null; flag: string | null; first_on: string | null; by_trip: boolean; marked: boolean };

// Reads.

export const readTrips = cache((db: Db) => rows<Trip>(db.rpc("trips_overview"), "trips_overview"));
export const readVisited = (db: Db) => rows<Visited>(db.rpc("visited_overview"), "visited_overview");
export const readCountries = cache((db: Db) => rows<Country>(db.from("countries").select("code, name, flag").order("name"), "countries"));
export const readCities = cache((db: Db) => rows<City>(db.from("cities").select("id, name, country_code, state_code, notes").order("name"), "cities"));
export const readStops = (db: Db, trip: string) =>
  rows<Stop>(db.from("trip_stops").select("id, city_id, starts_on, ends_on, notes").eq("trip_id", trip).order("starts_on").order("ends_on"), "stops");
type StopCity = { trip_id: string; cities: Pick<City, "id" | "country_code" | "state_code"> };
const stopCities = cache((db: Db) => rows<StopCity>(db.from("trip_stops").select("trip_id, cities(id, country_code, state_code)").order("starts_on").order("ends_on"), "first stops"));
/** The city of the first stop of each trip, by the trip's id. */
async function firstCities(db: Db) {
  const first = new Map<string, StopCity["cities"]>();
  for (const s of await stopCities(db)) if (!first.has(s.trip_id)) first.set(s.trip_id, s.cities);
  return first;
}
/** How many trips begin in each city, by its id: those where some do. */
export async function tripsBeginning(db: Db) {
  const begin = new Map<string, number>();
  for (const { id } of (await firstCities(db)).values()) begin.set(id, (begin.get(id) ?? 0) + 1);
  return begin;
}
/** `cover`: null when there is no photo, and then the outline of its first `city` stands for it (`tripStand`). `own`: it is of the trip itself, whatever that city has (`cityCover`). */
export type TripPhoto = { cover: Cover | null; own: boolean; city: StopCity["cities"] | null; cityCover: Cover | null };
/** Whose photo each trip has, asked by its id: its own; without one, that of the city of its first stop; without that, none. */
export async function readTripPhotos(db: Db) {
  const [own, firsts, covers] = await Promise.all([readOwnPhotos(db), firstCities(db), readCovers(db)]);
  return (trip: string): TripPhoto => {
    const [mine, city] = [own.get(trip), firsts.get(trip) ?? null];
    const cityCover = (city && covers.get(city.id)) ?? null;
    return { cover: mine ?? cityCover, own: mine !== undefined, city, cityCover };
  };
}
/** The cities that more than one trip stopped in: nobody knows in which of them a tip was done. */
export async function sharedCities(db: Db) {
  const trips = new Map<string, Set<string>>();
  for (const s of await stopCities(db)) trips.set(s.cities.id, (trips.get(s.cities.id) ?? new Set()).add(s.trip_id));
  return new Set([...trips].filter(([, of]) => of.size > 1).map(([city]) => city));
}
/** One stop with the title of its trip; null when it does not exist. */
export async function readStop(db: Db, id: string) {
  const { data, error } = await db.from("trip_stops").select("trip_id, city_id, trips(title)").eq("id", id).maybeSingle();
  if (error) throw new Error(`stop failed: ${error.message}`);
  const row = data as unknown as { trip_id: string; city_id: string; trips: { title: string } } | null;
  return row && { trip_id: row.trip_id, city_id: row.city_id, trip: row.trips.title };
}
export const readBookings = (db: Db, trip: string) =>
  rows<Booking>(
    db.from("trip_bookings").select("id, kind, title, starts_at, ends_at, location, confirmation_code, link, notes").eq("trip_id", trip)
      .order("starts_at", { nullsFirst: false }).order("created_at"),
    "bookings",
  );
export const readChecklist = (db: Db, trip: string) =>
  rows<CheckItem>(
    db.from("trip_checklist_items").select("id, title, category, is_done, done_by, done_at").eq("trip_id", trip).order("position").order("created_at").order("title"),
    "checklist",
  );

export type TripName = { id: string; title: string };
/** The trips that put each region on the map, by `country:PT` and `state:PE`. */
export async function tripsOfRegions(db: Db) {
  type Row = { cities: { country_code: string; state_code: string | null }; trips: TripName };
  const stops = await rows<Row>(
    db.from("trip_stops").select("cities(country_code, state_code), trips(id, title)").lte("starts_on", houseToday()).order("starts_on"),
    "stops",
  );
  const by = new Map<string, TripName[]>();
  for (const { cities: c, trips: t } of stops) {
    for (const key of [`country:${c.country_code}`, c.state_code && `state:${c.state_code}`]) {
      if (key && !by.get(key)?.some((x) => x.id === t.id)) by.set(key, [...(by.get(key) ?? []), t]);
    }
  }
  return by;
}
/** The same by their titles. */
export const tripsByRegion = async (db: Db) => new Map([...(await tripsOfRegions(db))].map(([key, trips]) => [key, [...new Set(trips.map((t) => t.title))]]));

// Words. Every number was counted by a SQL function.

/** "3 a 9 de maio", "28 de abril a 3 de maio", with the year when it is not this one. */
export function rangeText(from: string, to: string) {
  if (from === to) return dayText(from, "long");
  const sameYear = from.slice(0, 4) === to.slice(0, 4);
  const start = from.slice(0, 7) === to.slice(0, 7) ? String(Number(from.slice(8))) : dayText(from, "long", !sameYear);
  return `${start} a ${dayText(to, "long", sameYear ? undefined : true)}`;
}
export const tripDates = (t: Trip) => (t.starts_on && t.ends_on ? rangeText(t.starts_on, t.ends_on) : "ainda sem paradas");
export const tripLength = (t: Trip) => (t.days === null ? null : t.days === 1 ? "1 dia" : `${t.days} dias`);
export const tripState = (t: Trip) =>
  t.status === "ongoing" ? "acontecendo agora" : t.status === "past" ? "já aconteceu" : t.days_until === null ? "sem datas" : daysLeft(t.days_until);
/** Its cities in one line, the first three by name. */
export const tripCities = (t: Trip) => [t.cities.slice(0, 3).join(", "), t.cities.length > 3 && `e mais ${t.cities.length - 3}`].filter(Boolean).join(" ") || null;
/** Tells apart two trips of one title. */
export const tripLabel = (t: Trip) => `${t.title} (${tripDates(t)})`;

/** A booking's time, as stored: local to the place, never converted. "10 de mar., 08:30". */
export const localTime = (at: string) => `${dayText(at.slice(0, 10))}, ${at.slice(11, 16)}`;
export const bookingTimes = (b: Pick<Booking, "starts_at" | "ends_at">) =>
  [b.starts_at, b.ends_at].filter((t): t is string => Boolean(t)).map(localTime).join(" → ") || null;

/** "Onde já estivemos", on the map of the countries or of the states. */
export const visitedPage = (kind: RegionKind = "country") => `/nos?ver=viagens&lista=paises${kind === "state" ? "&mapa=brasil" : ""}`;

export const regionName = (r: Pick<Visited, "kind" | "code" | "name">) => r.name ?? (r.kind === "state" ? BRAZIL_STATES[r.code] : null) ?? r.code;

/** The checklist by group, in the order of `position`; the items with no group last. */
export function byGroup<T extends { category: string | null }>(items: T[]) {
  const groups = new Map<string, T[]>();
  for (const i of items) groups.set(i.category ?? "", [...(groups.get(i.category ?? "") ?? []), i]);
  return [...groups].sort(([a], [b]) => Number(a === "") - Number(b === "")).map(([name, list]) => ({ name, items: list }));
}

// Checks.

const realDate = (v: unknown): v is string => isDate(v) && addDays(v, 0) === v;
const clean = (text: string | null | undefined, max: number) => text?.trim().slice(0, max) || null;

/** A local date and time as `YYYY-MM-DDTHH:MM`, the form a datetime field and the table share. Null when it is not one. */
export const localStamp = (v: unknown) =>
  typeof v === "string" && /^\d{4}-\d{2}-\d{2}T([01]\d|2[0-3]):[0-5]\d$/.test(v) && realDate(v.slice(0, 10)) ? v : null;

// Trips and stops.

export async function saveTrip(db: Db, t: { id?: string; title: string; notes: string | null }): Promise<{ id: string } | Refused> {
  const row = { title: t.title.trim().slice(0, 120), notes: clean(t.notes, 2000) };
  if (!row.title) return { error: "Escreva o título da viagem." };
  const { data, error } = await (t.id ? db.from("trips").update(row).eq("id", t.id) : db.from("trips").insert(row)).select("id").maybeSingle();
  return error || !data ? { error: "Não consegui salvar a viagem." } : { id: data.id as string };
}

export type NewCity = { name: string; country: string; state: string | null };

/**
 * A city as said or typed: the one that exists with that name in that country (in Brazil, in that state), case and
 * accents ignored, or else the row to create. The country must be in `countries`, and a city in Brazil needs its state,
 * unless it is the only one of its name there.
 */
export function cityOf(cities: City[], countries: Country[], c: NewCity): { known: City } | { row: Pick<City, "name" | "country_code" | "state_code"> } | Refused {
  const name = c.name.trim().slice(0, 80);
  const country = countries.find((x) => x.code === c.country.trim().toUpperCase());
  const state = c.state?.trim().toUpperCase() || null;
  if (!name) return { error: "Escreva o nome da cidade." };
  if (!country) return { error: `Escolha o país de ${name}.` };
  const inBrazil = country.code === "BR";
  const named = cities.filter((x) => fold(x.name) === fold(name) && x.country_code === country.code);
  const known = inBrazil && state ? (named.find((x) => x.state_code === state) ?? named.find((x) => !x.state_code)) : named[0];
  if (inBrazil && !state && named.length > 1) return { error: `Há mais de uma cidade chamada ${named[0].name}: diga o estado.` };
  if (known) return { known };
  if (inBrazil && !(state && Object.hasOwn(BRAZIL_STATES, state))) return { error: `Escolha o estado de ${name}.` };
  return { row: { name, country_code: country.code, state_code: inBrazil ? state : null } };
}

/** The id of the city, created when it is new. */
export async function cityIdFor(db: Db, c: NewCity): Promise<{ id: string; created: boolean } | Refused> {
  const found = cityOf(...(await Promise.all([readCities(db), readCountries(db)])), c);
  if ("error" in found) return found;
  if ("known" in found) return { id: found.known.id, created: false };
  const { data } = await db.from("cities").insert(found.row).select("id").maybeSingle();
  return data ? { id: data.id as string, created: true } : { error: "Não consegui salvar a cidade." };
}

/** Creates a city, or edits the one with `id`: one per name, country and state. */
export async function saveCity(db: Db, c: NewCity & { id?: string; notes: string | null }): Promise<{ id: string } | Refused> {
  // Here the state is a field of the form: left empty, it does not mean the city of that name in another state.
  if (c.name.trim() && c.country === "BR" && !c.state) return { error: `Escolha o estado de ${c.name.trim()}.` };
  const [cities, countries] = await Promise.all([readCities(db), readCountries(db)]);
  const checked = cityOf(cities.filter((x) => x.id !== c.id), countries, c);
  if ("error" in checked) return checked;
  if ("known" in checked) return { error: `Já existe a cidade ${checked.known.name} nesse ${checked.known.state_code ? "estado" : "país"}.` };
  const row = { ...checked.row, notes: clean(c.notes, 2000) };
  const { data } = await (c.id ? db.from("cities").update(row).eq("id", c.id) : db.from("cities").insert(row)).select("id").maybeSingle();
  return data ? { id: data.id as string } : { error: "Não consegui salvar a cidade." };
}

/** Deletes those cities that no stop and no tip uses; the others stay. */
export async function deleteCities(db: Db, ids: string[]) {
  for (const id of ids) await deleteCityWithFiles(db, id);
}

export const stopProblem = (s: { starts_on: string; ends_on: string }) =>
  !realDate(s.starts_on) || !realDate(s.ends_on) ? "Escolha o primeiro e o último dia." : s.ends_on < s.starts_on ? "O último dia não pode vir antes do primeiro." : null;

export async function saveStop(db: Db, trip: string, s: Omit<Stop, "id"> & { id?: string }): Promise<{ id: string } | Refused> {
  const problem = stopProblem(s);
  if (problem) return { error: problem };
  const row = { city_id: s.city_id, starts_on: s.starts_on, ends_on: s.ends_on, notes: clean(s.notes, 2000) };
  const query = s.id ? db.from("trip_stops").update(row).eq("id", s.id) : db.from("trip_stops").insert({ ...row, trip_id: trip });
  const { data } = await query.select("id").maybeSingle();
  return data ? { id: data.id as string } : { error: "Não consegui salvar a parada." };
}

// Bookings and the checklist.

export async function saveBooking(db: Db, trip: string, b: Omit<Booking, "id"> & { id?: string }): Promise<{ id: string } | Refused> {
  const title = b.title.trim().slice(0, 160);
  if (!title) return { error: "Escreva o título da reserva." };
  const row = {
    kind: b.kind,
    title,
    starts_at: b.starts_at,
    ends_at: b.ends_at,
    location: clean(b.location, 200),
    confirmation_code: clean(b.confirmation_code, 80),
    link: b.link,
    notes: clean(b.notes, 2000),
  };
  const query = b.id ? db.from("trip_bookings").update(row).eq("id", b.id) : db.from("trip_bookings").insert({ ...row, trip_id: trip });
  const { data } = await query.select("id").maybeSingle();
  return data ? { id: data.id as string } : { error: "Não consegui salvar a reserva." };
}

/** Adds an item at the end of the trip's checklist, or edits the one with `id`. A group takes the spelling in use, and a new item says which it is in. */
export async function saveItem(db: Db, trip: string, i: { id?: string; title: string; group: string | null }): Promise<{ id: string; title?: string; category?: string | null } | (Refused & { listed?: string })> {
  const title = i.title.trim().slice(0, 160);
  if (!title) return { error: "Escreva o item." };
  const items = await readChecklist(db, trip);
  const same = items.find((x) => x.id !== i.id && fold(x.title) === fold(title));
  if (same) return { error: `"${same.title}" já está no checklist.`, listed: same.title };
  const said = clean(i.group, 60);
  const category = said && (items.find((x) => fold(x.category ?? "") === fold(said))?.category ?? said);
  if (i.id) {
    const { data } = await db.from("trip_checklist_items").update({ title, category }).eq("id", i.id).select("id").maybeSingle();
    return data ? { id: i.id } : { error: "Não consegui salvar o item." };
  }
  const { data: last, error: unread } = await db.from("trip_checklist_items").select("position").eq("trip_id", trip).order("position", { ascending: false }).limit(1).maybeSingle();
  if (unread) return { error: "Não consegui salvar o item." };
  const { data } = await db.from("trip_checklist_items").insert({ trip_id: trip, title, category, position: (last?.position ?? 0) + 1 }).select("id").maybeSingle();
  return data ? { id: data.id as string, title, category } : { error: "Não consegui salvar o item." };
}

/** Ticks an item (`by`, now unless `at` is given) or clears it (null). Its title when it changed. */
export async function setTick(db: Db, id: string, tick: { by: string | null; at?: string | null } | null) {
  const row = tick ? { is_done: true, done_by: tick.by, done_at: tick.at === undefined ? new Date().toISOString() : tick.at } : { is_done: false, done_by: null, done_at: null };
  const { data } = await db.from("trip_checklist_items").update(row).eq("id", id).eq("is_done", !tick).select("title").maybeSingle();
  return (data?.title as string | undefined) ?? null;
}

/** `copy_trip_checklist`: how many items came. `groups` null: all; "" names the items with no group. */
export async function copyChecklist(db: Db, from: string, to: string, groups: string[] | null) {
  const { data, error } = await db.rpc("copy_trip_checklist", { p_from: from, p_to: to, p_categories: groups });
  return error ? null : (data as number);
}

// Countries and states marked by hand.

const MARK = "id, kind, code, visited_on, notes, legacy_id, created_by, created_at";
export type Mark = { id: string; kind: RegionKind; code: string; visited_on: string | null; notes: string | null };

export const readMarks = (db: Db) => rows<Mark>(db.from("visited_marks").select(MARK), "visited_marks");

type NewMark = { kind: RegionKind; code: string; date: string | null; notes?: string | null };
const markProblem = (m: NewMark) => (m.date !== null && !(realDate(m.date) && m.date <= houseToday()) ? "Escolha uma data que já passou, ou hoje." : null);

export async function markVisited(db: Db, m: NewMark): Promise<{ id: string } | Refused> {
  const problem = markProblem(m);
  if (problem) return { error: problem };
  const known = m.kind === "state" ? Object.hasOwn(BRAZIL_STATES, m.code) : (await readCountries(db)).some((c) => c.code === m.code);
  if (!known) return { error: m.kind === "state" ? "Escolha o estado." : "Escolha o país." };
  const { data, error } = await db.from("visited_marks").insert({ kind: m.kind, code: m.code, visited_on: m.date, notes: clean(m.notes, 500) }).select("id").maybeSingle();
  if (error?.code === "23505") return { error: "Já estava marcado à mão." };
  return data ? { id: data.id as string } : { error: "Não consegui marcar." };
}

/** Changes the date and the note of a mark made by hand. */
export async function editMark(db: Db, m: NewMark): Promise<{ id: string } | Refused> {
  const problem = markProblem(m);
  if (problem) return { error: problem };
  const { data, error } = await db.from("visited_marks").update({ visited_on: m.date, notes: clean(m.notes, 500) }).eq("kind", m.kind).eq("code", m.code).select("id").maybeSingle();
  if (error) return { error: "Não consegui salvar a marca. Tente de novo." };
  return data ? { id: data.id as string } : { error: "Não consegui salvar: a marca não existe mais." };
}

/** Removes a mark made by hand. The row as it was, for the undo. */
export async function unmark(db: Db, kind: RegionKind, code: string) {
  const { data } = await db.from("visited_marks").delete().eq("kind", kind).eq("code", code).select(MARK).maybeSingle();
  return data as Mark | null;
}

// What a turn of the assistant did here, kept in `messages.data.us` with the moments and the places, and its undo.

export type TripDone =
  /** `cities`: those that this message created. */
  | { did: "trip" | "stop"; id: string; cities: string[] }
  | { did: "booking" | "item" | "tick"; id: string }
  | { did: "untick"; id: string; by: string | null; at: string | null }
  | { did: "mark"; id: string }
  | { did: "unmark"; id: string; row: Mark };

const TRIP_DID = ["trip", "stop", "booking", "item", "tick", "untick", "mark", "unmark"];
export const isTripDone = (d: { did: string }): d is TripDone => TRIP_DID.includes(d.did);

/** Undoes one thing. What was undone, in words, or null when it was already gone. */
export async function undoTrip(db: Db, d: TripDone): Promise<string | null> {
  const remove = async (table: string, columns: string) =>
    (await db.from(table).delete().eq("id", d.id).select(columns).maybeSingle()).data as unknown as Record<string, string> | null;
  if (d.did === "trip" || d.did === "stop") {
    const stop = d.did === "stop" ? ((await remove("trip_stops", "id, cities(name)")) as unknown as { cities: { name: string } } | null) : null;
    const gone = d.did === "trip" ? await deleteTripWithFiles(db, d.id) : null;
    const trip = gone === "failed" ? null : gone;
    await deleteCities(db, d.cities);
    return trip ? `Viagem apagada: ${trip.title}` : stop ? `Parada apagada: ${stop.cities.name}` : null;
  }
  if (d.did === "booking") {
    const b = await remove("trip_bookings", "title");
    return b && `Reserva apagada: ${b.title}`;
  }
  if (d.did === "item") {
    const i = await remove("trip_checklist_items", "title");
    return i && `Fora do checklist: ${i.title}`;
  }
  if (d.did === "tick" || d.did === "untick") {
    const title = await setTick(db, d.id, d.did === "untick" ? { by: d.by, at: d.at } : null);
    return title && `${d.did === "tick" ? "Desmarcado" : "Marcado de novo"}: ${title}`;
  }
  const r = d.did === "unmark" ? ((await db.from("visited_marks").insert(d.row).select(MARK).maybeSingle()).data as Mark | null) : ((await remove("visited_marks", MARK)) as unknown as Mark | null);
  if (!r) return null;
  const name = regionName({ ...r, name: r.kind === "country" ? ((await readCountries(db)).find((c) => c.code === r.code)?.name ?? null) : null });
  return d.did === "mark" ? `Marca tirada: ${name}` : `Marcado de novo: ${name}`;
}

/** The chip of each thing done, like `usChips`. */
export async function tripChips(db: Db, done: TripDone[]) {
  const ids = (...kinds: TripDone["did"][]) => done.filter((d) => kinds.includes(d.did)).map((d) => d.id);
  const pick = async <T>(table: string, columns: string, list: string[]) =>
    new Map((list.length ? await rows<T & { id: string }>(db.from(table).select(columns).in("id", list), table) : []).map((r) => [r.id, r]));
  const regions = ids("mark", "unmark");
  const [trips, stops, bookings, items, marks, countries] = await Promise.all([
    ids("trip").length ? readTrips(db) : [],
    pick<Stop & { trip_id: string; cities: { name: string } }>("trip_stops", "id, trip_id, starts_on, ends_on, cities(name)", ids("stop")),
    pick<Booking & { trip_id: string }>("trip_bookings", "id, trip_id, title, starts_at, ends_at", ids("booking")),
    pick<CheckItem & { trip_id: string }>("trip_checklist_items", "id, trip_id, title, is_done", ids("item", "tick", "untick")),
    regions.length ? readMarks(db) : [],
    regions.length ? readCountries(db) : [],
  ]);
  const page = (id: string, tab = "") => `/nos?ver=viagens&viagem=${id}${tab && `&aba=${tab}`}`;
  return (d: TripDone): { text: string; href: string } | { undone: string } => {
    if (d.did === "trip") {
      const t = trips.find((x) => x.trip_id === d.id);
      return t ? { text: `Viagem: ${t.title} · ${tripDates(t)}`, href: page(t.trip_id) } : { undone: "Viagem desfeita." };
    }
    if (d.did === "stop") {
      const s = stops.get(d.id);
      return s ? { text: `Parada: ${s.cities.name} · ${rangeText(s.starts_on, s.ends_on)}`, href: `${page(s.trip_id, "roteiro")}#parada-${s.id}` } : { undone: "Parada desfeita." };
    }
    if (d.did === "booking") {
      const b = bookings.get(d.id);
      return b ? { text: ["Reserva: " + b.title, bookingTimes(b)].filter(Boolean).join(" · "), href: page(b.trip_id, "roteiro") } : { undone: "Reserva desfeita." };
    }
    if (d.did === "mark" || d.did === "unmark") {
      const m = d.did === "mark" ? marks.find((x) => x.id === d.id) : d.row;
      const stands = d.did === "mark" ? m : !marks.some((x) => x.kind === d.row.kind && x.code === d.row.code);
      if (!m || !stands) return { undone: d.did === "mark" ? "Marca desfeita." : "Marcado de novo." };
      const name = regionName({ ...m, name: countries.find((c) => m.kind === "country" && c.code === m.code)?.name ?? null });
      return { text: `${d.did === "mark" ? "Visitado" : "Marca tirada"}: ${name}`, href: visitedPage(m.kind) };
    }
    const i = items.get(d.id);
    if (!i) return { undone: "Item fora do checklist." };
    if (d.did !== "item" && i.is_done !== (d.did === "tick")) return { undone: d.did === "tick" ? `Desmarcado: ${i.title}` : `Marcado de novo: ${i.title}` };
    return { text: `${{ item: "No checklist", tick: "Feito", untick: "Desmarcado" }[d.did]}: ${i.title}`, href: page(i.trip_id, "checklist") };
  };
}
