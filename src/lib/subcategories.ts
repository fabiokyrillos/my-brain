import { CATEGORY_LENGTH, findCategories } from "./tip-form.ts";
import { counted, fold } from "./text.ts";

/**
 * Subcategories: what a category was spent on. What the field offers, in the browser, and the words of the page that keeps
 * them. No secrets; tested in subcategories.test.ts.
 */

export type Subcategory = { id: string; name: string };

/** What the database keeps of a name, the same as of a category of a tip. */
export const SUBCATEGORY_LENGTH = CATEGORY_LENGTH;
export const NO_SUBCATEGORY = "Sem subcategoria";
/** What has none, as something to ask for: its name is the empty one that `finance_totals` gives and takes. */
export const NONE: Subcategory = { id: "(nenhuma)", name: "" };

const last = (name: string) => Number(fold(name) === "outros");
/** By name, "Outros" the last. */
export const inOrder = <T extends { name: string }>(list: T[]) => [...list].sort((a, b) => last(a.name) - last(b.name) || a.name.localeCompare(b.name, "pt-BR"));

/**
 * What the field "Buscar ou criar" offers beside the one chosen: with nothing typed every other one, else those that the
 * text finds; `fresh` is the name to create, when none is exactly that, and `taken` the one chosen when it is.
 */
export function findSubcategories(all: Subcategory[], chosen: string | null, text: string) {
  const names = inOrder(all).map((s) => s.name);
  const { found, ...rest } = findCategories(names, chosen ? [chosen] : [], text);
  return { ...rest, found: text.trim() ? found : names.filter((n) => n !== chosen) };
}

/** Miles and points are bought for travel in general: the name by which `trip_purchases` leaves a purchase out of the days of a trip. */
export const isPoints = (name: string) => name.toLowerCase() === "milhas e pontos";

/** "7 lançamentos", "Nenhum lançamento". */
export const usedWords = (n: number) => (n === 0 ? "Nenhum lançamento" : counted(n, "lançamento", "lançamentos"));

/** The one that a person means by a name, accents apart; the one written just like it first, when two differ only by them. */
export const matchSubcategory = (all: Subcategory[], name: string) => all.find((s) => isTaken([s], name)) ?? all.find((s) => fold(s.name) === fold(name)) ?? null;

/** Whether a name is already one of these, whatever its capitals: what the database refuses twice in a category. */
export const isTaken = (all: Subcategory[], name: string, but?: string) => all.some((s) => s.id !== but && s.name.toLowerCase() === name.trim().toLowerCase());
