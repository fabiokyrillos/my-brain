import "server-only";
import { rows } from "@/lib/house";
import { fold } from "@/lib/text";
import {
  type CityRow,
  type Tip,
  type TipStatus,
  cityLabel,
  inCategory,
  markTip,
  notBoughtText,
  photosText,
  readCityRows,
  readTipCategories,
  readTips,
  saveTip,
  tipFigures,
  tipHas,
} from "@/lib/tips";
import { cityIdFor, deleteCities, readStops, readTrips } from "@/lib/trips";
import { linkOf } from "@/lib/us";
import { TIP_COSTS, TIP_COST_KEYS, oneOf } from "@/lib/vocab";
import { NOTHING, groupedLines } from "./house-tools";
import { type Args, type Turn, nullable, object, str, text, tool } from "./turn";

/** The tips of a city in the conversation: each tool wraps one function or one plain write, and answers in words. */

/** The tools; their descriptions list the cities and the categories as they are in the tables now. */
export function tipTools(turn: Turn) {
  const cities = turn.cities.map((c) => `"${c.name}" (${[c.country_code, c.state_code].filter(Boolean).join(", ")})`).join(", ") || "none yet";
  const categories = turn.tipCategories.join(", ") || "none yet";
  const named = "The name from the list of the tool tips when it is that city, exactly as written there; otherwise as the person said it";
  return [
    tool("tips", `The tips of a city: what to do, eat and buy there, with how many photos each has and how many are not bought yet. Cities: ${cities}.`, object({
      city: text(`${named}. Null when none was said: the cities of the trip going on, or else of the next one.`),
      query: text("A word to look for in the title, the text and the categories. Null for all."),
      category: text(`One of the categories in use: ${categories}. For what is left to buy, the one about shopping.`),
      status: nullable({ type: "string", enum: ["want", "done", "all"], description: "want (or null): still to do. done: already done." }),
      must_see: { type: "boolean", description: "True only for the must-sees." },
    })),
    tool("tip_save", "Keep a tip for a city: something to do, eat or buy there. A city that is not in the list of the tool tips is created.", object({
      city: { type: "string", description: `${named}, in Portuguese.` },
      country: { type: "string", description: "ISO 3166-1 alpha-2 code of the city's country." },
      state: text("Brazil only: the state's two letters. Null elsewhere."),
      title: { type: "string", description: "Short title in Portuguese: the person's, or one you write from their words when they gave none." },
      text: text("The tip in the person's own words, lightly cleaned, never summarised. Null when the title says it all."),
      categories: { type: "array", items: { type: "string" }, description: `Those of the list that fit, exactly as written: ${categories}. Empty when none does.` },
      new_categories: { type: "array", items: { type: "string" }, description: "Only categories that the person named and that are not in the list. Never your own." },
      must_see: { type: "boolean", description: "True only when the person said it cannot be missed." },
      cost: nullable({ type: "string", enum: TIP_COST_KEYS, description: "Only when the person said it." }),
      link: text("A link, when given."),
    })),
    tool("tip_update", "Mark a tip as done or to do again, or as a must-see or no longer one.", object({
      tip: { type: "string", description: "The tip's title, or the part of it that the person said; after a question of yours, the option chosen, in full." },
      city: text(`${named}. Null when none was said.`),
      change: { type: "string", enum: ["done", "to_do", "must_see", "not_must_see"] },
    })),
  ];
}

const ask = (what: string, options: string[]) => ({ error: `Ask which ${what} it is, with the options numbered, one per line. ${NOTHING}`, could_be: options });

/** The city that the words mean: its label, then its name. */
function cityNamed(cities: CityRow[], said: string): CityRow | { error: string } {
  const found = [cityLabel, (c: CityRow) => c.name].map((name) => cities.filter((c) => fold(name(c)) === fold(said))).find((list) => list.length > 0);
  if (!found) return { error: `There is no city "${said}": say so. ${NOTHING}` };
  return found.length === 1 ? found[0] : ask("city", found.map(cityLabel));
}

/** The cities of the trip going on, or else of the next one, in the order of its stops. */
async function tripCities(turn: Turn, cities: CityRow[]) {
  const trips = await readTrips(turn.db);
  const trip = trips.find((t) => t.status === "ongoing") ?? trips.find((t) => t.status === "upcoming");
  const ids = trip ? (await readStops(turn.db, trip.trip_id)).map((s) => s.city_id) : [];
  return { trip: trip?.title, cities: [...new Set(ids)].flatMap((id) => cities.find((c) => c.city_id === id) ?? []) };
}

async function tipsTool(turn: Turn, a: Args) {
  const all = await readCityRows(turn.db);
  const said = str(a.city, 100);
  const one = said ? cityNamed(all, said) : null;
  if (one && "error" in one) return one;
  const { trip, cities } = one ? { trip: undefined, cities: [one] } : await tripCities(turn, all);
  if (cities.length === 0) return { error: "No city was named and no trip is going on or to come: ask which city." };

  const categories = await readTipCategories(turn.db);
  const wanted = str(a.category, 40);
  const category = wanted && categories.find((c) => fold(c) === fold(wanted));
  if (wanted && !category) return { error: `No category is "${wanted}". Say so and name those in use, or call again with query.`, categories };
  const status: TipStatus | "all" = oneOf(["done", "all"] as const, a.status) ?? "want";
  const query = str(a.query, 100) ?? "";
  const found = await Promise.all(
    cities.map(async (c) => ({
      city: c,
      tips: (await readTips(turn.db, c.city_id)).filter((t) => (status === "all" || t.status === status) && (!category || inCategory(t, category)) && (a.must_see !== true || t.must_see) && tipHas(t, query)),
    })),
  );
  const buying = category !== null && /compra|shopping|loja/.test(fold(category ?? ""));
  const line = (t: Tip) =>
    [
      `- ${t.title}`,
      t.must_see && "imperdível",
      !category && t.categories.join(", "),
      t.cost && TIP_COSTS[t.cost].toLowerCase(),
      status === "all" && (t.status === "done" ? "feita" : "a fazer"),
      photosText(t),
      (buying || t.photos_bought > 0) && notBoughtText(t),
    ].filter(Boolean).join(" · ");
  const tips = found.flatMap((f) => f.tips);
  const n = tips.length;
  return {
    ...(trip ? { of_the_trip: trip } : {}),
    cities: cities.map((c) => ({ city: c.name, all_its_tips: tipFigures(c) })),
    found: n === 0 ? "nenhuma dica" : n === 1 ? "1 dica" : `${n} dicas`,
    ...groupedLines(turn, "lines", found.filter((f) => f.tips.length > 0).map((f) => ({ name: cities.length > 1 ? f.city.name : "", lines: f.tips.map(line) }))),
    // The whole text only of a few: a question about one tip, not a list.
    ...(n > 0 && n <= 3 ? { details: tips.map((t) => ({ title: t.title, ...(t.body ? { text: t.body } : {}), ...(t.notes ? { notes: t.notes } : {}) })) } : {}),
  };
}

const strings = (v: unknown) => (Array.isArray(v) ? v : []).map((x) => str(x, 40)).filter((x): x is string => Boolean(x));

async function tipSave(turn: Turn, a: Args) {
  const link = linkOf(str(a.link, 2000));
  const title = str(a.title, 160);
  if (!title) return { error: `Write a short title. ${NOTHING}` };
  const used = await readTipCategories(turn.db);
  const inUse = (c: string) => used.some((u) => fold(u) === fold(c));
  const categories = [...strings(a.categories).filter(inUse), ...strings(a.new_categories)];

  const city = await cityIdFor(turn.db, { name: str(a.city, 80) ?? "", country: str(a.country, 80) ?? "", state: str(a.state, 80) });
  if ("error" in city) return { error: `${city.error} Ask the person, or call again with the right code. ${NOTHING}` };
  const created = city.created ? [city.id] : [];
  const saved = await saveTip(
    turn.db,
    { city_id: city.id, title, body: str(a.text, 4000), notes: null, categories, must_see: a.must_see === true, cost: oneOf(TIP_COST_KEYS, a.cost), source_url: link, maps_url: null },
    { source: turn.channel },
  );
  if ("error" in saved) {
    await deleteCities(turn.db, created);
    return { error: `${saved.error} ${NOTHING}` };
  }
  turn.us.push({ did: "tip", id: saved.id, cities: created });
  const now = (await readCityRows(turn.db)).find((c) => c.city_id === city.id);
  const fresh = strings(a.new_categories).filter((c) => !inUse(c));
  return {
    saved: true,
    title,
    ...(now ? { city: now.name, city_tips: tipFigures(now) } : {}),
    ...(city.created ? { new_city_note: "This city was not there and was created: say so." } : {}),
    ...(fresh.length ? { new_categories: fresh } : {}),
    ...(str(a.link) && !link ? { link_left_out: "The link is not a web address." } : {}),
  };
}

type Known = { id: string; title: string; body: string | null; status: TipStatus; must_see: boolean; city_id: string; cities: { name: string } };

async function tipUpdate(turn: Turn, a: Args) {
  const said = str(a.tip, 260);
  const change = oneOf(["done", "to_do", "must_see", "not_must_see"] as const, a.change);
  if (!said || !change) return { error: `Ask which tip. ${NOTHING}` };
  const cities = await readCityRows(turn.db);
  const name = str(a.city, 100);
  const city = name ? cityNamed(cities, name) : null;
  if (city && "error" in city) return city;
  const every = await rows<Known>(turn.db.from("city_tips").select("id, title, body, status, must_see, city_id, cities(name)").order("title"), "tips");

  // The options of a question: two tips of one title in one city are told apart by the start of their text.
  const label = (t: Known) => {
    const short = `${t.title} (${t.cities.name})`;
    const twin = every.some((x) => x.id !== t.id && x.city_id === t.city_id && fold(x.title) === fold(t.title));
    return twin && t.body ? `${short}: ${t.body.replace(/\s+/g, " ").slice(0, 40)}` : short;
  };
  const words = fold(said).split(/\s+/).filter((w) => w.length > 2);
  const tests = [
    (t: Known) => fold(label(t)) === fold(said),
    (t: Known) => fold(t.title) === fold(said),
    (t: Known) => fold(t.title).includes(fold(said)),
    (t: Known) => words.length > 0 && words.every((w) => fold(t.title).includes(w)),
  ];
  const fitting = (tips: Known[]) => tests.map((fits) => tips.filter(fits)).find((list) => list.length > 0) ?? [];
  // With no city named, the cities of the trip come first, then any other.
  const near = city ? [city] : (await tripCities(turn, cities)).cities;
  const here = fitting(every.filter((t) => near.some((c) => c.city_id === t.city_id)));
  const found = here.length > 0 || city ? here : fitting(every);
  if (found.length === 0) return { error: `No tip${city ? ` of ${city.name}` : ""} is "${said}": say so. ${NOTHING}` };
  if (found.length > 1) return ask("tip", found.map(label));

  const [t] = found;
  const about = { title: t.title, city: t.cities.name };
  const status = change === "done" ? "done" : change === "to_do" ? "want" : null;
  const must = change === "must_see";
  if (status ? t.status === status : t.must_see === must) return { ...about, note: "It was already so. Nothing was changed." };
  if (!(await markTip(turn.db, t.id, status ? { status } : { must_see: must }))) return { error: `Could not change it. ${NOTHING}` };
  turn.us.push(status ? { did: "tip_status", id: t.id, to: status } : { did: "tip_must", id: t.id, to: must });
  const now = (await readCityRows(turn.db)).find((c) => c.city_id === t.city_id);
  return { changed: true, ...about, now: change, ...(now ? { city_tips: tipFigures(now) } : {}) };
}

export const TIP_HANDLERS: Record<string, (turn: Turn, args: Args) => Promise<unknown>> = {
  tips: tipsTool,
  tip_save: tipSave,
  tip_update: tipUpdate,
};
