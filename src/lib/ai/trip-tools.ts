import "server-only";
import { formatMoney } from "@/lib/finance";
import { fold } from "@/lib/text";
import { dayText } from "@/lib/house";
import {
  type CheckItem,
  type Trip,
  type Visited,
  bookingTimes,
  byGroup,
  cityIdFor,
  cityOf,
  deleteCities,
  localStamp,
  localTime,
  markVisited,
  rangeText,
  readBookings,
  readChecklist,
  readCities,
  readCountries,
  readStops,
  readTrips,
  readVisited,
  regionName,
  saveBooking,
  saveItem,
  saveStop,
  saveTrip,
  setTick,
  stopProblem,
  tripDates,
  tripLabel,
  tripLength,
  tripState,
  tripsByRegion,
  unmark,
} from "@/lib/trips";
import { type Spend, purchaseCount, readSpend, toCome } from "@/lib/trip-costs";
import { linkOf } from "@/lib/us";
import { BOOKING_KINDS, BOOKING_KIND_KEYS, oneOf } from "@/lib/vocab";
import { NOTHING, groupedLines, listed } from "./house-tools";
import { type Args, type Turn, date, nullable, object, str, text, tool } from "./turn";

/** Trips and what was visited, in the conversation: each tool wraps one function or a few plain writes, and answers in words. */

/** The tools; their descriptions list the trips and the cities as they are in the tables now. */
export function tripTools(turn: Turn) {
  const trips = turn.trips.map((t) => `"${tripLabel(t)}"`).join(", ") || "none yet";
  const cities = turn.cities.map((c) => `"${c.name}" (${[c.country_code, c.state_code].filter(Boolean).join(", ")})`).join(", ") || "none yet";
  const trip = (without: string) => text(`The trip the person named, exactly as in the list of the tool trips, dates included; when none is it, their own words. Null when they named none: ${without}.`);
  const place = (what: string) => ({ type: "string", description: what });
  return [
    tool("trips", `The household's trips. With trip or which, one trip in detail: its stops, its bookings and what is still to do of its checklist. Otherwise the list. Trips: ${trips}.`, object({
      filter: nullable({ type: "string", enum: ["upcoming", "past"], description: "upcoming: the one going on, those to come and those with no days yet. Null for all." }),
      trip: trip("see which"),
      which: nullable({ type: "string", enum: ["next", "current"], description: 'next: "a próxima viagem". current: "a viagem", "o checklist da viagem": the one going on, or else the next one. Null for the list, or when trip is given.' }),
    })),
    tool("trip_costs", 'What a trip cost, its instalments included, and how much of it is still to come due: "quanto custou a viagem a …?", "quanto já gastei com a próxima viagem?". Without trip and which, every trip that has a purchase. It only reads. Spending on trips in a period ("quanto gastamos com viagens este ano?") is finance_totals with that category.', object({
      trip: trip("see which"),
      which: nullable({ type: "string", enum: ["next", "current"], description: 'next: "a próxima viagem". current: "a viagem", "esta viagem": the one going on, or else the next one. Null for all, or when trip is given.' }),
    })),
    tool("trip_save", `Create a trip with its stops, or add stops to a trip that exists. Cities that exist: ${cities}. Another city is created.`, object({
      trip: trip("a new trip is created"),
      title: text("For a new trip: the title the person gave. Null when they gave none: it is made of the cities' names."),
      notes: text("For a new trip: anything else said about it, in the person's words."),
      stops: {
        type: "array",
        description: "One for each city, in order. Empty when no city was said.",
        items: object({
          city: place("The name from the list when it is that city, exactly as written there; otherwise its usual name in Portuguese."),
          country: place("ISO 3166-1 alpha-2 code of the city's country."),
          state: text("Brazil only: the state's two letters. Null elsewhere."),
          first_day: nullable({ ...date, description: "YYYY-MM-DD; the next such day when no year was said. Null when not said." }),
          last_day: nullable({ ...date, description: "YYYY-MM-DD; the first day for a single day. Null when not said." }),
        }),
      },
    })),
    tool("trip_booking", "Add a booking to a trip: a flight, a hotel, a rented car, a ticket. Not its cost: that is add_transaction.", object({
      trip: trip("the one going on, or else the next one"),
      kind: { type: "string", enum: BOOKING_KIND_KEYS },
      title: place('Short title in Portuguese, with what identifies it (the flight\'s number and cities, the hotel\'s name).'),
      starts: text("Departure or check-in, as the person said it: YYYY-MM-DDTHH:MM, or YYYY-MM-DD when no time was said. Local to the place: never converted. Null when not said."),
      ends: text("Arrival or check-out, in the same way."),
      location: text("The address or the airport, when said."),
      code: text("The confirmation code, when said."),
      link: text("A link, when given."),
      notes: text("Anything else said about it."),
    })),
    tool("trip_checklist", "Change the checklist of a trip: tick items, clear them, or add new ones. To read what is still to do, use trips.", object({
      trip: trip("the one going on, or else the next one"),
      action: { type: "string", enum: ["tick", "clear", "add"] },
      items: { type: "array", items: { type: "string" }, description: "Each item's title, or the part of it that the person said." },
      group: text('For add: the group ("Documentos", "Mala"), when said.'),
    })),
    tool("visited", "The countries and the Brazilian states the household has been to, with their counts; or mark one by hand, or take a mark off.", object({
      action: { type: "string", enum: ["list", "mark", "unmark"] },
      kind: nullable({ type: "string", enum: ["country", "state"], description: "Null only to list both." }),
      code: text("To mark or unmark: the country's ISO 3166-1 alpha-2 code, or the state's two letters."),
      date: nullable({ ...date, description: "To mark: the day, only when the person said a full date. Never completed from a year or a month." }),
      note: text('To mark: when it was, if only a year or a month was said ("em 2015"), or anything else said.'),
    })),
  ];
}

// Finding the trip.

const ask = (what: string, options: string[]) => ({ error: `Ask which ${what} it is, with the options numbered, one per line. ${NOTHING}`, could_be: options });

/** The trip that the words mean: its label, its title, then a part of its title or one of its cities. */
function tripNamed(trips: Trip[], said: string): Trip | { error: string } {
  const word = fold(said);
  const by = (is: (t: Trip) => boolean) => trips.filter(is);
  const found = [
    by((t) => fold(tripLabel(t)) === word),
    by((t) => fold(t.title) === word),
    by((t) => fold(t.title).includes(word) || t.cities.some((c) => fold(c) === word)),
  ].find((list) => list.length > 0);
  if (!found) return { error: `No trip is "${said}". Say so and name the trips that exist. ${NOTHING}`, ...{ trips: trips.map(tripLabel) } };
  return found.length === 1 ? found[0] : ask("trip", found.map(tripLabel));
}

/** The trip named, or the one going on, or else the next one. */
function tripOf(trips: Trip[], v: unknown): Trip | { error: string } {
  const said = str(v, 200);
  if (said) return tripNamed(trips, said);
  return trips.find((t) => t.status === "ongoing") ?? trips.find((t) => t.status === "upcoming") ?? { error: `No trip is going on or to come. Ask which trip. ${NOTHING}`, ...{ trips: trips.map(tripLabel) } };
}

const tripRow = (t: Trip) => ({ title: t.title, dates: tripDates(t), state: tripState(t), ...(t.days ? { length: tripLength(t) } : {}), cities: t.cities.join(", ") });

/** What is still to do of a checklist, by group. */
function toDo(turn: Turn, items: CheckItem[]) {
  const groups = byGroup(items.filter((i) => !i.is_done));
  return groupedLines(turn, "to_do", groups.map((g) => ({ name: g.name || (groups.length > 1 ? "Sem grupo" : ""), lines: g.items.map((i) => `- ${i.title}`) })));
}

/** The trip that `trip` or `which` means; null when neither was given. */
function tripAsked(trips: Trip[], a: Args) {
  const said = str(a.trip, 200);
  if (!said && a.which !== "next" && a.which !== "current") return null;
  if (said || a.which === "current") return tripOf(trips, said);
  return trips.find((x) => x.status === "upcoming") ?? { error: "No trip is to come: say so." };
}

async function tripsTool(turn: Turn, a: Args) {
  const trips = await readTrips(turn.db);
  const t = tripAsked(trips, a);
  if (!t) {
    const wanted = trips.filter((t) => (a.filter === "past" ? t.status === "past" : a.filter === "upcoming" ? t.status !== "past" : true));
    return listed(turn, wanted.map(tripRow));
  }
  const now = trips.find((t) => t.status === "ongoing");
  const going = !str(a.trip, 200) && a.which === "next" && now ? { going_on_now: tripRow(now) } : {};
  if ("error" in t) return { ...t, ...going };
  const [stops, bookings, items, cities, countries] = await Promise.all([
    readStops(turn.db, t.trip_id),
    readBookings(turn.db, t.trip_id),
    readChecklist(turn.db, t.trip_id),
    readCities(turn.db),
    readCountries(turn.db),
  ]);
  return {
    ...tripRow(t),
    ...going,
    countries: t.countries.join(", "),
    ...(t.notes ? { notes: t.notes } : {}),
    stops: listed(turn, stops.map((s) => {
      const city = cities.find((c) => c.id === s.city_id);
      return { city: city?.name, country: countries.find((c) => c.code === city?.country_code)?.name, days: rangeText(s.starts_on, s.ends_on), ...(s.notes ? { notes: s.notes } : {}) };
    })),
    bookings: listed(turn, bookings.map((b) => ({
      kind: BOOKING_KINDS[b.kind],
      title: b.title,
      ...(b.starts_at && { starts: localTime(b.starts_at) }),
      ...(b.ends_at && { ends: localTime(b.ends_at) }),
      ...(b.location && { location: b.location }),
      ...(b.confirmation_code && { code: b.confirmation_code }),
      ...(b.notes && { notes: b.notes }),
    }))),
    checklist: t.checklist_total === 0 ? "empty" : { done: `${t.checklist_done} de ${t.checklist_total}`, ...toDo(turn, items) },
  };
}

/** The amounts of a trip, in words; `still_to_come_due_text` only when something is. */
function costRow(t: Trip, s: Spend | undefined) {
  const row = { title: t.title, dates: tripDates(t), state: tripState(t) };
  if (!s) return { ...row, no_purchase: "No purchase is of this trip yet: say so, not that it cost nothing." };
  const rest = toCome(s);
  return {
    ...row,
    total_text: formatMoney(s.total),
    ...(rest > 0 ? { already_due_text: formatMoney(s.paid), still_to_come_due_text: formatMoney(rest) } : {}),
    purchases: purchaseCount(s.purchases),
  };
}

async function tripCosts(turn: Turn, a: Args) {
  const [trips, spent] = await Promise.all([readTrips(turn.db), readSpend(turn.db)]);
  const t = tripAsked(trips, a);
  if (!t) return listed(turn, trips.filter((x) => spent.has(x.trip_id)).map((x) => costRow(x, spent.get(x.trip_id))));
  return "error" in t ? t : costRow(t, spent.get(t.trip_id));
}

type Said = { name: string; country: string; state: string | null; starts_on: string | null; ends_on: string | null };

async function tripSave(turn: Turn, a: Args) {
  const said = (Array.isArray(a.stops) ? (a.stops as Args[]) : []).slice(0, 20).map((s): Said => {
    const first = str(s?.first_day, 10);
    return { name: str(s?.city, 80) ?? "", country: str(s?.country, 80) ?? "", state: str(s?.state, 80), starts_on: first, ends_on: str(s?.last_day, 10) ?? first };
  });
  const named = str(a.trip, 200);
  const [trips, cities, countries] = await Promise.all([readTrips(turn.db), readCities(turn.db), readCountries(turn.db)]);
  const existing = named ? tripNamed(trips, named) : null;
  if (existing && "error" in existing) return existing;
  if (existing && said.length === 0) return { error: `Ask which city and which days. ${NOTHING}` };

  // Everything is checked before anything is written.
  const names: string[] = [];
  for (const s of said) {
    const city = cityOf(cities, countries, s);
    if ("error" in city) return { error: `${city.error} Ask the person, or call again with the right code. ${NOTHING}` };
    names.push("known" in city ? city.known.name : city.row.name);
    const problem = s.starts_on ? stopProblem({ starts_on: s.starts_on, ends_on: s.ends_on ?? "" }) : null;
    if (problem || (existing && !s.starts_on)) return { error: `${problem ?? "Escolha o primeiro e o último dia."} (${s.name}) ${NOTHING}` };
  }
  const title = str(a.title, 120) ?? new Intl.ListFormat("pt-BR").format([...new Set(names)]);
  if (!existing && !title) return { error: `Ask the title or the city. ${NOTHING}` };

  const trip = existing ? { id: existing.trip_id } : await saveTrip(turn.db, { title, notes: str(a.notes, 2000) });
  if ("error" in trip) return { error: `${trip.error} ${NOTHING}` };
  const created: string[] = [];
  const stops: string[] = [];
  let failed: string | null = null;
  for (const s of said.filter((x) => x.starts_on)) {
    const city = await cityIdFor(turn.db, s);
    if ("id" in city && city.created) created.push(city.id);
    const stop = "error" in city ? city : await saveStop(turn.db, trip.id, { city_id: city.id, starts_on: s.starts_on!, ends_on: s.ends_on!, notes: null });
    if ("error" in stop) failed = stop.error;
    if ("error" in stop) break;
    stops.push(stop.id);
  }
  if (failed) {
    // All or nothing: a trip with half of its stops would look complete.
    if (existing) for (const id of stops) await turn.db.from("trip_stops").delete().eq("id", id);
    else await turn.db.from("trips").delete().eq("id", trip.id);
    await deleteCities(turn.db, created);
    return { error: `${failed} ${NOTHING}` };
  }
  if (existing) for (const id of stops) turn.us.push({ did: "stop", id, cities: created });
  else turn.us.push({ did: "trip", id: trip.id, cities: created });

  const [t, all] = await Promise.all([readTrips(turn.db).then((list) => list.find((x) => x.trip_id === trip.id)), readCities(turn.db)]);
  const news = all.filter((c) => created.includes(c.id)).map((c) => c.name);
  const undated = said.filter((s) => !s.starts_on).map((s) => s.name);
  return {
    saved: true,
    ...(existing ? { added_to: existing.title, stops: said.map((s) => `${s.name}, ${rangeText(s.starts_on!, s.ends_on!)}`) } : {}),
    ...(t ? { trip: tripRow(t) } : {}),
    ...(news.length ? { new_cities: news, new_cities_note: "These cities were not there and were created: say so." } : {}),
    ...(undated.length ? { without_days: undated, without_days_note: "These have no days, so they are not stops of the trip yet: say so and ask for the days." } : {}),
  };
}

async function tripBooking(turn: Turn, a: Args) {
  const trip = tripOf(await readTrips(turn.db), a.trip);
  if ("error" in trip) return trip;
  // A booking keeps a day only with its time, and a time nobody said is never made up: such a day goes to the notes.
  const [starts, ends] = [str(a.starts, 16), str(a.ends, 16)];
  const days: string[] = [];
  for (const [said, what] of [[starts, "Começo"], [ends, "Fim"]] as const) {
    if (!said || localStamp(said)) continue;
    if (stopProblem({ starts_on: said, ends_on: said })) return { error: `"${said}" is not a date or a time. ${NOTHING}` };
    days.push(`${what}: ${dayText(said, "long", true)}`);
  }
  const link = linkOf(str(a.link, 1000));
  const saved = await saveBooking(turn.db, trip.trip_id, {
    kind: oneOf(BOOKING_KIND_KEYS, a.kind) ?? "other",
    title: str(a.title, 160) ?? "",
    starts_at: localStamp(starts),
    ends_at: localStamp(ends),
    location: str(a.location, 200),
    confirmation_code: str(a.code, 80),
    link,
    notes: [...days, str(a.notes, 1800)].filter(Boolean).join("\n"),
  });
  if ("error" in saved) return { error: `${saved.error} ${NOTHING}` };
  turn.us.push({ did: "booking", id: saved.id });
  return {
    saved: true,
    trip: trip.title,
    title: str(a.title, 160),
    ...(bookingTimes({ starts_at: localStamp(starts), ends_at: localStamp(ends) }) ? { times: bookingTimes({ starts_at: localStamp(starts), ends_at: localStamp(ends) }) } : {}),
    ...(days.length ? { days_in_the_notes: days, days_note: "No time was said, so these days are in the booking's notes: say that the time is missing." } : {}),
    ...(str(a.link) && !link ? { link_left_out: "The link is not a web address." } : {}),
  };
}

async function tripChecklist(turn: Turn, a: Args) {
  const trip = tripOf(await readTrips(turn.db), a.trip);
  if ("error" in trip) return trip;
  const names = (Array.isArray(a.items) ? a.items : []).map((n) => str(n, 160)).filter((n): n is string => Boolean(n)).slice(0, 30);
  const action = oneOf(["tick", "clear", "add"] as const, a.action);
  if (!action || names.length === 0) return { error: `Ask which item. ${NOTHING}` };
  const [done, already, missing, failed]: string[][] = [[], [], [], []];
  const which: { said: string; could_be: string[] }[] = [];

  if (action === "add") {
    for (const title of names) {
      const saved = await saveItem(turn.db, trip.trip_id, { title, group: str(a.group, 60) });
      if ("id" in saved) {
        turn.us.push({ did: "item", id: saved.id });
        done.push(title);
      } else (saved.listed ? already : failed).push(saved.listed ?? title);
    }
  } else {
    const items = await readChecklist(turn.db, trip.trip_id);
    const ticking = action === "tick";
    for (const said of names) {
      const words = fold(said).split(/\s+/).filter((w) => w.length > 2);
      const tests = [(title: string) => title === fold(said), (title: string) => title.includes(fold(said)), (title: string) => words.length > 0 && words.every((w) => title.includes(w))];
      const fits = tests.map((fit) => items.filter((i) => fit(fold(i.title)))).find((list) => list.length > 0) ?? [];
      const [i] = fits;
      if (fits.length > 1) which.push({ said, could_be: fits.map((x) => x.title) });
      else if (!i) missing.push(said);
      else if (i.is_done === ticking) already.push(i.title);
      else if (!(await setTick(turn.db, i.id, ticking ? { by: turn.userId } : null))) failed.push(i.title);
      else {
        i.is_done = ticking;
        turn.us.push(ticking ? { did: "tick", id: i.id } : { did: "untick", id: i.id, by: i.done_by, at: i.done_at });
        done.push(i.title);
      }
    }
  }
  const now = (await readTrips(turn.db)).find((t) => t.trip_id === trip.trip_id);
  return {
    trip: trip.title,
    [{ tick: "ticked", clear: "cleared", add: "added" }[action]]: done,
    ...(already.length ? { [{ tick: "already_ticked", clear: "was_not_ticked", add: "already_listed" }[action]]: already } : {}),
    ...(which.length ? { ask_which: which, ask_note: "Nothing was changed for these: ask which one, with the options numbered, one per line." } : {}),
    ...(missing.length ? { not_on_the_checklist: missing } : {}),
    ...(failed.length ? { not_saved: failed } : {}),
    ...(now ? { checklist_done: `${now.checklist_done} de ${now.checklist_total}` } : {}),
  };
}

const countText = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

async function visitedTool(turn: Turn, a: Args) {
  const kind = oneOf(["country", "state"] as const, a.kind);
  const read = async () => {
    const all = await readVisited(turn.db);
    const of = (k: Visited["kind"]) => all.filter((v) => v.kind === k);
    return { all, counts: { countries: countText(of("country").length, "país", "países"), states: countText(of("state").length, "estado", "estados") } };
  };
  const { all, counts } = await read();
  const trips = await tripsByRegion(turn.db);
  const from = (v: Visited) => (v.by_trip ? (trips.get(`${v.kind}:${v.code}`) ?? []) : []);
  if (a.action !== "mark" && a.action !== "unmark") {
    const wanted = all.filter((v) => !kind || v.kind === kind);
    const row = (v: Visited) => ({
      kind: v.kind,
      name: regionName(v),
      ...(v.first_on ? { since: dayText(v.first_on, "long", true) } : {}),
      ...(v.by_trip ? { from_trips: from(v).join(", ") } : {}),
      ...(v.marked ? { marked_by_hand: true } : {}),
    });
    return { counts, ...listed(turn, wanted.map(row)) };
  }

  const code = str(a.code, 5)?.toUpperCase().replace(/^BR-/, "") ?? "";
  if (!kind || !code) return { error: `Say whether it is a country or a state, and its code. ${NOTHING}` };
  const region = all.find((v) => v.kind === kind && v.code === code);
  const countries = kind === "country" ? await readCountries(turn.db) : [];
  const name = regionName({ kind, code, name: countries.find((c) => c.code === code)?.name ?? null });

  if (a.action === "unmark") {
    const byTrip = region?.by_trip ? { still_visited_by_trips: from(region), note: "It stays on the map because of these trips: say which." } : {};
    if (!region?.marked) {
      return region
        ? { error: `${name} cannot be unmarked: it comes from a trip. Say which. ${NOTHING}`, trips: from(region) }
        : { error: `${name} is not marked. ${NOTHING}` };
    }
    const row = await unmark(turn.db, kind, code);
    if (!row) return { error: `Could not change it. ${NOTHING}` };
    turn.us.push({ did: "unmark", id: row.id, row });
    return { unmarked: name, ...byTrip, counts: (await read()).counts };
  }
  if (region?.marked) return { name, note: "It was already marked by hand. Nothing was changed, the date included; to correct the date, unmark it and mark it again." };
  const saved = await markVisited(turn.db, { kind, code, date: str(a.date, 10), notes: str(a.note, 500) });
  if ("error" in saved) return { error: `${saved.error} Ask the person, or call again with the right code. ${NOTHING}` };
  turn.us.push({ did: "mark", id: saved.id });
  return { marked: name, ...(region?.by_trip ? { already_there_by_trips: from(region) } : {}), counts: (await read()).counts };
}

export const TRIP_HANDLERS: Record<string, (turn: Turn, args: Args) => Promise<unknown>> = {
  trips: tripsTool,
  trip_costs: tripCosts,
  trip_save: tripSave,
  trip_booking: tripBooking,
  trip_checklist: tripChecklist,
  visited: visitedTool,
};
