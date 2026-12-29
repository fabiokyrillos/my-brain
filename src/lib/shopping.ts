import { fold } from "./text.ts";

/**
 * The shopping list as "Compras" shows it: what is typed in its field, what it says of it, and what is bought often. No
 * secrets and no reads: the browser uses it too. Tested in shopping.test.ts.
 */

export type Item = { id: string; name: string; quantity: string | null };
export type Bought = Item & { bought_at: string };

/** The longest name and quantity that an item has. */
export const NAME_MAX = 120;

// What is typed ------------------------------------------------------------------------------------------------------

const UNITS = "kg|g|ml|litros?|l|caixas?|pacotes?|latas?|garrafas?|d[uú]zias?|sacos?|rolos?|potes?|vidros?|unidades?|ma[cç]os?|bandejas?|cartelas?|barras?|dentes?|fatias?|metros?";
const AMOUNT = `(\\d{1,5}(?:[.,]\\d{1,3})?) ?(${UNITS})`;
/** "2 kg de tomate", "2kg tomate". */
const BEFORE = new RegExp(`^${AMOUNT}(?: de)? (.+)$`, "iu");
/** "tomate 2 kg", "tomate, 2 kg". */
const AFTER = new RegExp(`^(.+?)(?:, ?| )${AMOUNT}$`, "iu");
/** An amount with its unit anywhere: a name that still has one was not understood. */
const ANOTHER = new RegExp(`(?:^|[^\\p{L}\\d.,])${AMOUNT}(?![\\p{L}\\d])`, "iu");
/** What joins two things: a name neither begins nor ends with one. */
const JOINS = "de|do|da|dos|das|com|sem|e|ou|x|c/|em|para|por|a";
const LOOSE = new RegExp(`^(?:${JOINS})(?: |$)|(?:^| )(?:${JOINS})$|^[,;+-]|[,;+-]$`, "iu");

/**
 * What is typed in the field of the list: a name, and its quantity when it is said with a unit of the list above, before
 * the name or after it. In any doubt all of it is the name: "3 Corações", "Coca 2", "meia dúzia de ovos".
 */
export function splitQuantity(typed: string): { name: string; quantity: string | null } {
  const all = typed.trim().replace(/\s+/g, " ");
  const whole = { name: all, quantity: null };
  const [before, after] = [BEFORE.exec(all), AFTER.exec(all)];
  if (Boolean(before) === Boolean(after)) return whole;
  const [amount, unit, name] = before ? [before[1], before[2], before[3]] : [after![2], after![3], after![1]];
  // "5G" is a name of its own.
  if (unit === "G" || Number(amount.replace(",", ".")) === 0) return whole;
  if (LOOSE.test(name) || ANOTHER.test(name)) return whole;
  return { name, quantity: `${amount} ${unit}` };
}

// What the page says -------------------------------------------------------------------------------------------------

/** What came of an item that was sent to the list: `before`, the quantity that it had there already; undefined for one that was not there. */
export type Added = { id: string; name: string; quantity: string | null; before?: string | null };

const within = (quantity: string | null) => (quantity ? ` (${quantity})` : "");

/** "Banana na lista"; "Leite já estava na lista (2 caixas).", with the quantity that it has now. */
export const addedText = (x: Added) => (x.before === undefined ? `${x.name} na lista${within(x.quantity)}` : `${x.name} já estava na lista${within(x.quantity)}.`);

// What is bought often -----------------------------------------------------------------------------------------------

/** How many of what was bought are looked at, and how many names are offered: on a computer, and on a phone. */
export const LOOKED_AT = 300;
export const OFFERED = 16;
export const OFFERED_PHONE = 8;
/** With fewer names than this nothing is offered. */
export const FEWEST = 3;

/** The same day a year before; that of 29 February is the 28th. */
export const yearBefore = (day: string) => `${Number(day.slice(0, 4)) - 1}${day.endsWith("-02-29") ? "-02-28" : day.slice(4)}`;

/**
 * "Comprar de novo": the names bought most among `bought`, one for each whatever its accents and capitals, by how many
 * times, then by the latest, and written as in the latest. `away`: the names that are on the list or were bought today.
 */
export function buyAgain(bought: Pick<Bought, "name" | "bought_at">[], away: string[]): string[] {
  const gone = new Set(away.map(fold));
  const names = new Map<string, { name: string; times: number; last: string }>();
  for (const { name, bought_at } of bought) {
    const key = fold(name);
    if (gone.has(key)) continue;
    const seen = names.get(key);
    const latest = !seen || Date.parse(bought_at) > Date.parse(seen.last);
    names.set(key, { name: latest ? name : seen.name, times: (seen?.times ?? 0) + 1, last: latest ? bought_at : seen.last });
  }
  const offered = [...names.values()].sort((a, b) => b.times - a.times || Date.parse(b.last) - Date.parse(a.last) || a.name.localeCompare(b.name, "pt-BR"));
  return offered.length < FEWEST ? [] : offered.slice(0, OFFERED).map((x) => x.name);
}
