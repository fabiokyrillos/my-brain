import "server-only";

import { mentionsChoreTitle } from "@/features/chat/household-intent";
import { createClient } from "@/lib/supabase/server";

/**
 * Is this turn the owner telling the product that something happened in the
 * household (ADR-199), so that it belongs to the chat path and its proposal?
 *
 * ## Why this exists at all
 *
 * The composer tries a task command before it tries anything else. "Limpei o
 * cooktop" is then a completion with no task to complete, and the owner is
 * asked which task they meant; had the parser declined, the same sentence
 * would have been filed as a record, because it is told as something that
 * happened. Either way it never reaches the path that can propose it to Casa.
 * The first real use of ADR-199 showed exactly that. So this is asked first.
 *
 * ## What it costs
 *
 * Nothing for an expense: the shape is read from the text. One read of the
 * owner's chore titles for a past-tense statement, and only then. No model.
 *
 * ## What it gives up
 *
 * A past-tense sentence that shares an identifying word with a chore is taken
 * for the household even when it was a task command. The chat path then finds
 * no record in it and answers as chat. That trade is deliberate: the sentence
 * that names a chore and says it was done is far more often about the chore.
 */

function fold(text: string): string {
  return text.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
}

/** A spending verb in the past, or an order to record, and a figure. */
const SPENT = /\b(gast(ei|amos|ou)|pagu?(ei|amos|ou)|compr(ei|amos|ou)|torr(ei|amos|ou)|spent|paid|bought)\b/u;
const RECORD_ORDER = /\b(lanc(a|e|ar)|anot(a|e|ar))\b/u;

/** ADR-203: money that came in, told as something that happened. */
const RECEIVED = /\b(receb(i|emos|eu)|ganh(ei|amos|ou)|entrou|entraram|caiu|received|got paid)\b/u;

/** Pure: "gastei 50 no mercado", "paguei 32,90 de uber ontem", "lança 20 de padaria", "recebi 3000 de salário". */
export function looksLikeExpenseStatement(text: string): boolean {
  const folded = fold(text);
  if (!/\d/.test(folded)) return false;
  return SPENT.test(folded) || RECORD_ORDER.test(folded) || RECEIVED.test(folded);
}

/**
 * ADR-202: an order to put something on the shopping list. The list has to be
 * named as the shopping one: "adiciona X na lista" alone may be a task.
 */
const SHOPPING_ORDER =
  /\b(adicion(a|ar|e)|coloc(a|ar)|coloque|bot(a|ar|e)|poe|ponha|inclu(i|ir|a)|add|put)\b.*\b(lista (de|do|da) (compras?|mercado|supermercado|feira)|shopping list|grocery list)\b/u;

/** Pure: "adiciona leite na lista de compras". */
export function looksLikeShoppingOrder(text: string): boolean {
  return SHOPPING_ORDER.test(fold(text));
}

/** Past-tense endings of Portuguese verbs, and the common English ones. */
const PAST = /\b\p{L}{2,}(ei|ou|amos|aram|eram|iram|iu|eu)\b|\b\p{L}{3,}ed\b|\b(feit[oa]s?|done|fiz|fez|fizemos)\b/u;
/** Words with those endings that are not a past tense. */
const NOT_PAST: ReadonlySet<string> = new Set([
  "estou", "vou", "sou", "dou", "meu", "seu", "teu", "museu", "europeu", "pneu", "chapeu", "need", "bed", "red",
]);

/** Pure: does the sentence say that something was done? */
export function saysSomethingWasDone(text: string): boolean {
  const folded = fold(text);
  const words = folded.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  return words.some((word) => !NOT_PAST.has(word) && PAST.test(word));
}

type VocabularyClient = {
  schema(name: "casa"): { rpc(name: string): PromiseLike<{ data: unknown; error: unknown }> };
};

/** The owner's chore titles, or none: any fault reads as "no household". */
async function loadChoreTitles(): Promise<readonly string[]> {
  try {
    const client = (await createClient()) as unknown as VocabularyClient;
    const { data, error } = await client.schema("casa").rpc("brain_vocabulary");
    if (error || typeof data !== "object" || data === null) return [];
    const chores = (data as { chores?: unknown }).chores;
    return Array.isArray(chores) ? chores.filter((title): title is string => typeof title === "string") : [];
  } catch {
    return [];
  }
}

export async function isHouseholdStatement(
  text: string,
  loadTitles: () => Promise<readonly string[]> = loadChoreTitles,
): Promise<boolean> {
  if (looksLikeExpenseStatement(text) || looksLikeShoppingOrder(text)) return true;
  if (!saysSomethingWasDone(text)) return false;
  return mentionsChoreTitle(text, await loadTitles());
}
