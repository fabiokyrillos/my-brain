import "server-only";
import { fold } from "@/lib/finance";
import { houseToday, readMembers, rows } from "@/lib/house";
import { joinVisit, leaveRecord, readWaiting } from "@/lib/inbox";
import { savePhoto } from "@/lib/photos";
import { isDate, todayLocal } from "@/lib/time";
import { PLACE_KIND_KEYS, oneOf } from "@/lib/vocab";
import { VISIT_IS_FULL, photosFor, withPhotos } from "@/lib/waiting";
import {
  COUPLE,
  type Item,
  type Place,
  dayWords,
  drawMoment,
  formatRating,
  isRating,
  markedBy,
  momentCounts,
  placeKind,
  placeLabel,
  placesNamed,
  readMoments,
  readPlaces,
  recordVisit,
  saveMoment,
  savePlace,
  searchDishes,
  setInJar,
  visitsText,
} from "@/lib/us";
import { NOTHING, listed, memberNamed } from "./house-tools";
import { type Args, type Turn, date, nullable, object, str, text, tool } from "./turn";

/** Moments and places in the conversation: each tool wraps one function or one plain write, and answers in words. */

const rating = (what: string) =>
  nullable({ type: "number", description: `${what}: the number the person said, from 1 to 5. Null when none was said; never converted from words or from another scale.` });

/** The tools; their descriptions list the members, the places and the cuisines as they are in the tables now. */
export function usTools(turn: Turn) {
  const speaker = turn.members.find((m) => m.id === turn.userId)?.display_name ?? "the person";
  const others = turn.members.filter((m) => m.id !== turn.userId).map((m) => m.display_name).join(", ") || "nobody";
  const names = turn.places.map((p) => `"${p.name}"${p.neighborhood ? ` (${p.neighborhood})` : ""}`).join(", ") || "none yet";
  const cuisines = [...new Set(turn.places.flatMap((p) => p.cuisines))].join(", ") || "none yet";
  const place = {
    type: "string",
    description: "The name from the list that the person means, exactly as written there, without the neighbourhood. When none is it, the name as the person said it.",
  };
  const neighborhood = text("Only when the person said it.");
  const newPlace = {
    kind: nullable({ type: "string", enum: PLACE_KIND_KEYS, description: "For a place not in the list: what it is. outing is a park, a show, a trip out." }),
    cuisines: {
      type: "array",
      items: { type: "string" },
      description: `For a place not in the list: its cuisines, only when said or plain from the name, written as those that exist when one fits: ${cuisines}. Empty otherwise.`,
    },
  };
  return [
    tool("moment_save", `Keep a moment of the year, only when the person asks for it as one ("momento marcante: …", "guarda na retrospectiva", "isso vai pro potinho"). Speaking: ${speaker}. The other member: ${others}.`, object({
      title: { type: "string", description: "Short title in Portuguese: the person's own, or one you write when they gave none." },
      text: { type: "string", description: "What the person told, in their own words: only the request itself, false starts and transcription slips taken out. Never rewritten or summarised." },
      date: nullable({ ...date, description: "Local date it happened (YYYY-MM-DD), when it was not today; null for today." }),
      marked_by: text(`Null when it is the speaker's; the other member's name when it is theirs; "${COUPLE}" when the person says it is of both.`),
    })),
    tool("moments", "The moments of a year (the Retrospectiva), newest first, with how many each one marked and how many are in the jar (potinho). With draw, one moment from the jar at random.", object({
      year: nullable({ type: "integer", description: "The year they happened in; null for this year." }),
      draw: { type: "boolean", description: 'True only when asked to draw one ("sorteia um momento").' },
    })),
    tool("moment_pot", "Mark that a moment's paper note went into the jar (potinho), or that it was taken out.", object({
      title: { type: "string", description: "The moment's title; when you do not know it exactly, the person's words." },
      year: nullable({ type: "integer", description: "The year it happened in; null for this year." }),
      date: nullable({ ...date, description: "Its date (YYYY-MM-DD), only to tell apart two moments with one title." }),
      in_jar: { type: "boolean", description: "True: put in. False: taken out." },
    })),
    tool("place_visit", `Record a visit to a restaurant, café, bar or outing, with what was ordered. Only the place is needed. Places: ${names}.`, object({
      place,
      neighborhood,
      ...newPlace,
      date: nullable({ ...date, description: "Local date of the visit (YYYY-MM-DD), when it was not today; null for today." }),
      rating: rating("The visit's rating"),
      companions: text("Who else was there, as said, besides the couple."),
      notes: text("Anything else said about the visit, in the person's words."),
      items: {
        type: "array",
        description: "What was ordered or done, each with its own rating when said.",
        items: object({ name: { type: "string" }, rating: rating("The rating of this item"), note: text("What was said about it.") }),
      },
      ...(turn.photos ? { photos: { type: "boolean", description: "True: the photos the person sent go on this visit. False only when they say that the photos are of something else." } } : {}),
    })),
    ...(turn.photos
      ? [
          tool("visit_photos", `Put the photos that are waiting on a visit that is already recorded ("essas fotos são da visita de sábado no <lugar>"). For a visit not recorded yet, use place_visit. Places: ${names}.`, object({
            place,
            neighborhood,
            date: nullable({ ...date, description: "Local date of the visit (YYYY-MM-DD); null when the person did not say it: the latest visit." }),
          })),
        ]
      : []),
    tool("places", `The places with their visits, last visit and average rating. Cuisines recorded: ${cuisines}.`, object({
      query: text("A name, a neighbourhood or a cuisine, one of them; a cuisine as written in the list above."),
      kind: nullable({ type: "string", enum: PLACE_KIND_KEYS }),
      wishlist: nullable({ type: "boolean", description: 'True for the places on "Quero ir"; false for those not on it; null for all.' }),
    })),
    tool("place_wish", `Put a place on "Quero ir", the list of places to go, or take it off. Places: ${names}.`, object({
      place,
      neighborhood,
      ...newPlace,
      remove: { type: "boolean", description: "True to take it off the list." },
    })),
    tool("dishes", "What was ordered on the visits, found by a word: the dish, its rating, the place and the date, best rated first.", object({
      query: { type: "string", description: "One word of the dish." },
    })),
  ];
}

/** The day said; the person's today, wherever they are, is the household's today. */
const dayOf = (turn: Turn, v: unknown) => (isDate(v) && v !== todayLocal(turn.timezone) ? v : houseToday());
const yearOf = (v: unknown) => (typeof v === "number" && Number.isInteger(v) && v >= 1900 && v <= 9999 ? v : Number(houseToday().slice(0, 4)));
const stars = (n: number | null) => (n === null ? "sem nota" : formatRating(n));

async function momentSave(turn: Turn, a: Args) {
  const members = await readMembers(turn.db);
  const said = str(a.marked_by, 80);
  const couple = said !== null && fold(said) === fold(COUPLE);
  const by = !said ? turn.userId : couple ? null : memberNamed(members, said)?.id;
  if (by === undefined) return { error: `No member is named "${said}". ${NOTHING}`, members: [...members.map((m) => m.display_name), COUPLE] };
  const day = dayOf(turn, a.date);
  const saved = await saveMoment(turn.db, { title: str(a.title, 120) ?? "", body: str(a.text, 4000), date: day, markedBy: by }, turn.channel);
  if ("error" in saved) return { error: `${saved.error} ${NOTHING}` };
  turn.us.push({ did: "moment", id: saved.id });
  return { saved: true, title: str(a.title, 120), day: dayWords(day), marked_by: markedBy(members, by) };
}

async function moments(turn: Turn, a: Args) {
  const year = yearOf(a.year);
  if (a.draw === true) {
    const m = await drawMoment(turn.db, year);
    return m
      ? { year, drawn: { title: m.title, text: m.body, day: dayWords(m.happened_on), marked_by: m.marked_by_name } }
      : { year, drawn: null, note: "The jar of that year is empty: say so." };
  }
  const [counts, list, members] = await Promise.all([momentCounts(turn.db, year), readMoments(turn.db, year), readMembers(turn.db)]);
  return {
    year,
    counts: counts.map((c) => ({ marked_by: c.label, moments: c.total, in_the_jar: c.in_pot })),
    ...listed(turn, list.map((m) => ({ title: m.title, day: dayWords(m.happened_on), marked_by: markedBy(members, m.marked_by), in_the_jar: Boolean(m.in_pot_at), text: m.body }))),
  };
}

async function momentPot(turn: Turn, a: Args) {
  const year = yearOf(a.year);
  const list = await readMoments(turn.db, year);
  const said = str(a.title, 120) ?? "";
  const same = list.filter((m) => fold(m.title) === fold(said) && (!isDate(a.date) || m.happened_on === a.date));
  if (same.length !== 1) {
    return {
      error: `${same.length > 1 ? "More than one moment has" : "No moment of that year has"} exactly that title. If one of these is plainly the one, call again with its title (and date); otherwise ask which. ${NOTHING}`,
      year,
      moments: (same.length > 1 ? same : list).slice(0, 40).map((m) => ({ title: m.title, day: dayWords(m.happened_on) })),
    };
  }
  const [m] = same;
  const inJar = a.in_jar !== false;
  if (Boolean(m.in_pot_at) === inJar) return { title: m.title, note: inJar ? "It was already in the jar." : "It was not in the jar." };
  if (!(await setInJar(turn.db, m.id, inJar))) return { error: `Could not change it. ${NOTHING}` };
  turn.us.push(m.in_pot_at ? { did: "out_of_jar", id: m.id, at: m.in_pot_at } : { did: "in_jar", id: m.id });
  return { saved: true, title: m.title, in_the_jar: inJar };
}

const placeRow = (p: Place) => ({
  name: p.name,
  kind: placeKind(p.kind),
  ...(p.cuisines.length ? { cuisines: p.cuisines.join(", ") } : {}),
  ...(p.neighborhood ? { neighborhood: p.neighborhood } : {}),
  visits: visitsText(p.visits),
  ...(p.last_visited_on ? { last_visit: dayWords(p.last_visited_on) } : {}),
  average: p.visits > 0 ? stars(p.average_rating) : "—",
  ...(p.wants_to_go ? { on_quero_ir: true } : {}),
});

/**
 * Puts the photos sent on the visit, those of a visit just undone in the same turn first. The visit is recorded by now,
 * so a failure here is told and never thrown.
 */
async function photosOn(turn: Turn, visitId: string, sent: boolean) {
  if (!turn.photos) return { names: [], said: {} };
  const { own, copiesOf, held, onRecord } = turn.photos;
  let [full, failed] = [0, 0];
  const joined: string[] = [];
  try {
    for (const { photo, thumb, ...h } of held.splice(0)) {
      const saved = await savePhoto(turn.db, visitId, { photo, thumb }, h);
      if (saved === "saved") joined.push(h.name);
      else failed++;
    }
    if (sent) {
      // A caption that tells a visit too: the photo is of the visit, whatever the record that it stated took first.
      if (onRecord) {
        failed += onRecord.names.length - (await leaveRecord(turn.db, turn.userId, onRecord.id, onRecord.names));
        turn.files = [];
      }
      turn.photos.visit = true;
      const waiting = photosFor(await readWaiting(turn.db, turn.userId), own, Date.now());
      const done = await joinVisit(turn.db, turn.userId, visitId, waiting, copiesOf);
      joined.push(...done.joined);
      [full, failed] = [full + done.full, failed + done.failed];
    }
  } catch (error) {
    console.error("photos not joined", error instanceof Error ? error.message : error);
    failed++;
  }
  const left = sent && onRecord?.names.length ? { entry_files: "The photos left the entry for the visit: say nothing of files on the entry." } : {};
  return { names: joined, said: { ...photosSaid(joined.length, full, failed), ...left } };
}

const photosSaid = (joined: number, full: number, failed: number) => ({
  ...(joined > 0 ? { photos: withPhotos(joined) } : {}),
  ...(full > 0 ? { photos_not_kept: VISIT_IS_FULL } : {}),
  ...(failed > 0 ? { photos_failed: "Some photo could not be put on the visit now. The visit itself is saved: say both." } : {}),
});

/** Puts the waiting photos on a visit that is there already. */
async function visitPhotos(turn: Turn, a: Args) {
  const { name, neighborhood } = placeArgs(a);
  const named = placesNamed(await readPlaces(turn.db), name, neighborhood);
  if (named.length > 1) return askWhere(named);
  if (named.length === 0) return { error: `No place has that name. If the person is telling of a visit, record it with place_visit. ${NOTHING}` };
  const visits = await rows<{ id: string; visited_on: string }>(
    turn.db.from("place_visits").select("id, visited_on").eq("place_id", named[0].place_id).order("visited_on", { ascending: false }).order("created_at", { ascending: false }),
    "visits of a place",
  );
  const visit = isDate(a.date) ? visits.find((v) => v.visited_on === a.date) : visits[0];
  if (!visit) return { error: `There is no visit to that place on that day. Say so, and ask which. ${NOTHING}`, visits: visits.slice(0, 10).map((v) => dayWords(v.visited_on)) };
  const { names, said } = await photosOn(turn, visit.id, true);
  if (names.length === 0) return { error: `No photo was put on the visit: ${Object.values(said).join(" ") || "none is waiting."}` };
  turn.us.push({ did: "photos", id: visit.id, by: turn.userId, names });
  return { saved: true, place: placeLabel(named[0]), day: dayWords(visit.visited_on), ...said };
}

const askWhere = (same: Place[]) => ({ error: `More than one place has that name. Ask in which neighbourhood. ${NOTHING}`, places: same.map(placeLabel) });
const placeArgs = (a: Args) => ({
  name: str(a.place, 120) ?? "",
  neighborhood: str(a.neighborhood, 80),
  kind: oneOf(PLACE_KIND_KEYS, a.kind),
  cuisines: (Array.isArray(a.cuisines) ? a.cuisines : []).filter((c): c is string => typeof c === "string"),
});

async function placeVisit(turn: Turn, a: Args) {
  const place = placeArgs(a);
  if (!place.name) return { error: `Ask which place it was. ${NOTHING}` };
  const number = (v: unknown) => (typeof v === "number" ? v : null);
  const items: Item[] = (Array.isArray(a.items) ? (a.items as Args[]) : [])
    .map((i) => ({ name: str(i?.name, 120) ?? "", rating: number(i?.rating), notes: str(i?.note) }))
    .filter((i) => i.name);
  if ([number(a.rating), ...items.map((i) => i.rating)].some((r) => r !== null && !isRating(r))) {
    return { error: `A rating goes from 1 to 5, with one decimal at most. Ask for one from 1 to 5; never convert. ${NOTHING}` };
  }
  const done = await recordVisit(
    turn.db,
    place,
    { date: dayOf(turn, a.date), rating: number(a.rating), notes: str(a.notes, 2000), companions: str(a.companions, 200), items },
    turn.channel,
  );
  if ("error" in done) return done.same ? askWhere(done.same) : { error: `${done.error} ${NOTHING}` };
  turn.us.push({ did: "visit", id: done.visit_id, created: done.place_created, wished: done.wished });

  const photos = await photosOn(turn, done.visit_id, a.photos !== false);
  const places = await readPlaces(turn.db);
  const now = places.find((p) => p.place_id === done.place_id);
  const namesakes = done.place_created ? placesNamed(places, done.place).filter((p) => p.place_id !== done.place_id) : [];
  return {
    saved: true,
    day: dayWords(done.visited_on),
    rating: stars(number(a.rating)),
    items: items.map((i) => (i.rating === null ? i.name : `${i.name}, ${formatRating(i.rating)}`)),
    ...(done.place_created ? { new_place: "This place was not recorded yet and was created: say so." } : {}),
    ...(namesakes.length ? { others_with_this_name: namesakes.map(placeLabel) } : {}),
    ...(done.wished ? { left_quero_ir: true } : {}),
    ...photos.said,
    place: now ? placeRow(now) : done.place,
  };
}

async function placesTool(turn: Turn, a: Args) {
  const found = await readPlaces(turn.db, {
    query: str(a.query, 80),
    kind: oneOf(PLACE_KIND_KEYS, a.kind),
    wishlist: typeof a.wishlist === "boolean" ? a.wishlist : null,
  });
  return listed(turn, found.map(placeRow));
}

async function placeWish(turn: Turn, a: Args) {
  const { name, neighborhood, kind, cuisines } = placeArgs(a);
  if (!name) return { error: `Ask which place. ${NOTHING}` };
  const places = await readPlaces(turn.db);
  const named = placesNamed(places, name, neighborhood);
  if (named.length > 1) return askWhere(named);
  const place = named[0] as Place | undefined;
  const wanted = a.remove !== true;

  if (!place) {
    if (!wanted) return { error: `No place has that name. ${NOTHING}`, on_quero_ir: places.filter((p) => p.wants_to_go).map(placeLabel) };
    const saved = await savePlace(turn.db, { name, neighborhood, kind: kind ?? "restaurant", cuisines, wants_to_go: true });
    if ("error" in saved) return { error: `${saved.error} ${NOTHING}` };
    turn.us.push({ did: "wish", id: saved.id, created: true });
    return { saved: true, place: name, new_place: true, on_quero_ir: true };
  }
  if (place.wants_to_go === wanted) return { place: placeRow(place), note: wanted ? 'It was already on "Quero ir".' : 'It was not on "Quero ir".' };
  const { error } = await turn.db.from("places").update({ wants_to_go: wanted }).eq("id", place.place_id);
  if (error) return { error: `Could not change it. ${NOTHING}` };
  turn.us.push(wanted ? { did: "wish", id: place.place_id, created: false } : { did: "unwish", id: place.place_id });
  return { saved: true, place: placeRow({ ...place, wants_to_go: wanted }), on_quero_ir: wanted };
}

async function dishes(turn: Turn, a: Args) {
  const found = await searchDishes(turn.db, str(a.query, 80) ?? "");
  return listed(turn, found.map((d) => ({ dish: d.item, rating: stars(d.item_rating), place: d.place, day: dayWords(d.visited_on), visit_rating: stars(d.visit_rating) })));
}

export const US_HANDLERS: Record<string, (turn: Turn, args: Args) => Promise<unknown>> = {
  moment_save: momentSave,
  moments,
  moment_pot: momentPot,
  place_visit: placeVisit,
  visit_photos: visitPhotos,
  places: placesTool,
  place_wish: placeWish,
  dishes,
};
