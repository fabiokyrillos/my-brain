import "server-only";
import { cache } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { rows } from "@/lib/house";
import { CATEGORIES_PER_TIP, CATEGORY_LENGTH, byUse } from "@/lib/tip-form";
import { deleteTipWithFiles } from "@/lib/tip-photos";
import { counted, fold } from "@/lib/text";
import { deleteCities } from "@/lib/trips";
import { BRAZIL_STATES, type TipCost } from "@/lib/vocab";

/**
 * The tips of a city, shared by /nos, the agent's tools and the chips. Counts and visits come from `cities_overview` and
 * `city_tips_overview` (migration 20261221215625); code finds rows and puts them in words. The photos are in tip-photos.ts.
 */

type Db = SupabaseClient;
type Refused = { error: string };

export type CityRow = {
  city_id: string;
  name: string;
  country_code: string;
  country: string;
  flag: string | null;
  state_code: string | null;
  stops: number;
  last_visit_on: string | null;
  next_visit_on: string | null;
  tips: number;
  tips_want: number;
  tips_done: number;
  photos: number;
};
export type TipStatus = "want" | "done";
export type Tip = {
  tip_id: string;
  title: string;
  body: string | null;
  notes: string | null;
  categories: string[];
  status: TipStatus;
  must_see: boolean;
  cost: TipCost | null;
  source_url: string | null;
  maps_url: string | null;
  photos: number;
  photos_bought: number;
};

// Reads.

export const readCityRows = cache((db: Db) => rows<CityRow>(db.rpc("cities_overview"), "cities_overview"));
export const readTips = (db: Db, city: string) => rows<Tip>(db.rpc("city_tips_overview", { p_city_id: city }), "city_tips_overview");

/** One spelling of each, in alphabetical order. */
export const distinct = (categories: string[]) =>
  categories.filter((c, i) => categories.findIndex((x) => fold(x) === fold(c)) === i).sort((a, b) => a.localeCompare(b, "pt-BR"));
const readCategories = async (db: Db) => (await rows<{ categories: string[] }>(db.from("city_tips").select("categories").order("created_at"), "tip categories")).map((t) => t.categories);
/** The categories in use, in any city. */
export const readTipCategories = async (db: Db) => distinct((await readCategories(db)).flat());
/** The same, those in the most tips first, for the form of a tip. */
export const readCategoriesByUse = async (db: Db) => byUse(await readCategories(db));

/** One tip with its figures, and its city; null when it is gone. */
export async function readTip(db: Db, id: string): Promise<{ tip: Tip; city: string } | null> {
  const { data, error } = await db.from("city_tips").select("city_id").eq("id", id).maybeSingle();
  if (error) throw new Error(`tip failed: ${error.message}`);
  const tip = data && (await readTips(db, data.city_id as string)).find((t) => t.tip_id === id);
  return tip ? { tip, city: data.city_id as string } : null;
}

/** Every word of the search in the title, the text or a category; case and accents ignored. */
export function tipHas(t: Pick<Tip, "title" | "body" | "categories">, query: string) {
  const text = fold([t.title, t.body, ...t.categories].filter(Boolean).join(" "));
  return fold(query).split(/\s+/).every((word) => text.includes(word));
}
export const inCategory = (t: Pick<Tip, "categories">, category: string) => t.categories.some((c) => fold(c) === fold(category));

// Words. Every number was counted by a SQL function.

/** Tells apart two cities of one name: "Cidade (Pernambuco)", "Cidade (Portugal)". */
export const cityLabel = (c: CityRow) => `${c.name} (${(c.state_code && BRAZIL_STATES[c.state_code]) || c.country})`;
export const tipsLeft = (n: number) => (n === 0 ? "nenhuma dica a fazer" : counted(n, "dica a fazer", "dicas a fazer"));
export const tipFigures = (c: CityRow) => (c.tips === 0 ? "nenhuma dica" : `${tipsLeft(c.tips_want)}, ${counted(c.tips_done, "feita", "feitas")}`);
/** "12 fotos, 3 compradas"; null when there is none. */
export const photosText = (t: Pick<Tip, "photos" | "photos_bought">) =>
  t.photos === 0 ? null : [counted(t.photos, "foto", "fotos"), t.photos_bought > 0 && counted(t.photos_bought, "comprada", "compradas")].filter(Boolean).join(", ");
/** The photos not bought yet, the one subtraction, of two counts of the same row. */
export const notBoughtText = (t: Pick<Tip, "photos" | "photos_bought">) =>
  t.photos === 0 ? null : t.photos === t.photos_bought ? "todas as fotos já compradas" : counted(t.photos - t.photos_bought, "foto ainda não comprada", "fotos ainda não compradas");

// Writes.

const clean = (text: string | null | undefined, max: number) => text?.trim().slice(0, max) || null;

export type TipFields = Pick<Tip, "title" | "body" | "notes" | "categories" | "must_see" | "cost" | "source_url" | "maps_url"> & { city_id: string };

/** Creates a tip, or edits the one with `id`. A category takes the spelling in use; a title appears once in a city. */
export async function saveTip(db: Db, t: TipFields, o: { id?: string; source?: "app" | "whatsapp" } = {}): Promise<{ id: string } | Refused> {
  const title = t.title.trim().slice(0, 160);
  if (!title) return { error: "Escreva o título da dica." };
  const [used, there] = await Promise.all([
    readTipCategories(db),
    rows<{ id: string; title: string }>(db.from("city_tips").select("id, title").eq("city_id", t.city_id), "tips of the city"),
  ]);
  const same = there.find((x) => x.id !== o.id && fold(x.title) === fold(title));
  // Two copied from the old app may share a title: they can still be edited.
  if (same && !there.some((x) => x.id === o.id && fold(x.title) === fold(title))) return { error: `Já existe a dica "${same.title}" nessa cidade.` };
  const said = t.categories.map((c) => c.trim().slice(0, CATEGORY_LENGTH)).filter(Boolean);
  const row = {
    city_id: t.city_id,
    title,
    body: clean(t.body, 4000),
    notes: clean(t.notes, 2000),
    categories: distinct(said.map((c) => used.find((x) => fold(x) === fold(c)) ?? c)).slice(0, CATEGORIES_PER_TIP),
    must_see: t.must_see,
    cost: t.cost,
    source_url: t.source_url,
    maps_url: t.maps_url,
  };
  const query = o.id ? db.from("city_tips").update(row).eq("id", o.id) : db.from("city_tips").insert({ ...row, source: o.source ?? "app" });
  const { data } = await query.select("id").maybeSingle();
  return data ? { id: data.id as string } : { error: "Não consegui salvar a dica." };
}

/** Marks a tip as done or to do, or as a must-see or not. Its title when it changed. */
export async function markTip(db: Db, id: string, to: { status: TipStatus } | { must_see: boolean }) {
  const { data } = await db.from("city_tips").update(to).eq("id", id).select("title").maybeSingle();
  return (data?.title as string | undefined) ?? null;
}

// What a turn of the assistant did here, kept in `messages.data.us` with the trips, and its undo.

export type TipDone =
  /** `cities`: those that this message created. */
  | { did: "tip"; id: string; cities: string[] }
  | { did: "tip_status"; id: string; to: TipStatus }
  | { did: "tip_must"; id: string; to: boolean };

export const isTipDone = (d: { did: string }): d is TipDone => ["tip", "tip_status", "tip_must"].includes(d.did);

/** Undoes one thing. What was undone, in words, or null when it was already gone. */
export async function undoTip(db: Db, d: TipDone): Promise<string | null> {
  if (d.did === "tip") {
    const title = await deleteTipWithFiles(db, d.id);
    await deleteCities(db, d.cities);
    return title && `Dica apagada: ${title}`;
  }
  if (d.did === "tip_status") {
    const title = await markTip(db, d.id, { status: d.to === "done" ? "want" : "done" });
    return title && `${d.to === "done" ? "De volta a fazer" : "De volta às feitas"}: ${title}`;
  }
  const title = await markTip(db, d.id, { must_see: !d.to });
  return title && `${d.to ? "Não é mais imperdível" : "Imperdível de novo"}: ${title}`;
}

/** The chip of each thing done, like `tripChips`. */
export async function tipChips(db: Db, done: TipDone[]) {
  type Row = { id: string; title: string; status: TipStatus; must_see: boolean; cities: { name: string } };
  const read = done.length ? await rows<Row>(db.from("city_tips").select("id, title, status, must_see, cities(name)").in("id", done.map((d) => d.id)), "tips") : [];
  const tips = new Map(read.map((t) => [t.id, t]));
  return (d: TipDone): { text: string; href: string } | { undone: string } => {
    const t = tips.get(d.id);
    if (!t) return { undone: "Dica desfeita." };
    const href = `/nos?ver=viagens&dica=${t.id}`;
    if (d.did === "tip") return { text: `Dica: ${t.title} · ${t.cities.name}`, href };
    const [stands, label, undone] =
      d.did === "tip_status"
        ? [t.status === d.to, d.to === "done" ? "Dica feita" : "A fazer de novo", d.to === "done" ? "De volta a fazer" : "De volta às feitas"]
        : [t.must_see === d.to, d.to ? "Imperdível" : "Não é mais imperdível", d.to ? "Não é mais imperdível" : "Imperdível de novo"];
    return stands ? { text: `${label}: ${t.title}`, href } : { undone: `${undone}: ${t.title}` };
  };
}
