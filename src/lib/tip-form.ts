import { counted, fold } from "./text.ts";

/**
 * What the form of a tip works out by itself, in the browser: which categories it offers, and what it says of its photos.
 * No secrets; tested in tip-form.test.ts.
 */

/** What `saveTip` keeps of the categories of a tip. */
export const CATEGORY_LENGTH = 40;
export const CATEGORIES_PER_TIP = 10;
export const PHOTOS_PER_TIP = 80;

const OFFERED = 5;
const FOUND = 8;

/** The categories in use, one spelling of each (the first), those in the most tips first; with the same count, by name. */
export function byUse(tips: string[][]) {
  const all = new Map<string, { name: string; tips: number }>();
  for (const categories of tips) {
    for (const key of new Set(categories.map(fold))) {
      const known = all.get(key);
      if (known) known.tips++;
      else all.set(key, { name: categories.find((c) => fold(c) === key)!, tips: 1 });
    }
  }
  return [...all.values()].sort((a, b) => b.tips - a.tips || a.name.localeCompare(b.name, "pt-BR")).map((c) => c.name);
}

const has = (list: string[], name: string) => list.some((x) => fold(x) === fold(name));

/** "Mais usadas": the first five of `used`, as `byUse` gives them, that are not chosen yet. */
export const mostUsed = (used: string[], chosen: string[]) => used.filter((c) => !has(chosen, c)).slice(0, OFFERED);

/**
 * What the field finds among the categories not chosen yet: those that start with the text, then those that hold it, each
 * by name; eight at most, and `count` of all. `fresh`: the name to create, when no category is exactly that; `taken`: the
 * one chosen already that is.
 */
export function findCategories(used: string[], chosen: string[], text: string) {
  const [name, asked] = [text.trim().replace(/\s+/g, " ").slice(0, CATEGORY_LENGTH).trim(), fold(text.trim().replace(/\s+/g, " "))];
  const later = (c: string) => Number(!fold(c).startsWith(asked));
  const found = used.filter((c) => !has(chosen, c) && fold(c).includes(asked)).sort((a, b) => later(a) - later(b) || a.localeCompare(b, "pt-BR"));
  const taken = chosen.find((c) => fold(c) === asked) ?? null;
  return { found: found.slice(0, FOUND), count: found.length, taken, fresh: asked && !taken && !has(used, name) ? name : null };
}

/** How many were found, for who does not see them. `of`: what they are, when not the categories of a tip. */
export const foundWords = (count: number, of: "categoria" | "subcategoria" = "categoria") =>
  count === 0 ? `Nenhuma ${of} encontrada` : `${counted(count, of, `${of}s`)}${count > FOUND ? `, as ${FOUND} primeiras aqui` : ""}`;

/** On the button of the form, while its photos go. */
export const sendingWords = (n: number, of: number) => (of === 1 ? "Enviando a foto…" : `Enviando foto ${n} de ${of}…`);

/** What the page of the new tip says when some of its photos did not come. */
export const notSentWords = (n: number) => (n === 1 ? "1 foto não foi enviada. Adicione de novo aqui." : `${n} fotos não foram enviadas. Adicione de novo aqui.`);

/** What is said of the photos beyond the limit. */
export const overWords = (left: number, max: number, of: string) => `São no máximo ${max} fotos por ${of}: ${left === 1 ? "1 ficou" : `${left} ficaram`} de fora.`;
