// "Novo lançamento": what the custom of the household fills in, and what the form says of itself. Shared with the browser.
import { formatMoney, monthLabel, parseAmount } from "./finance.ts";
import { fold } from "./text.ts";
import { PAYMENT_METHODS, type MoneyKind, type PaymentMethod } from "./vocab.ts";

/** A name already launched, with what its last uses say: a row of `launch_suggestions`. */
export type Suggestion = { name: string; category_id: string | null; subcategory_id: string | null; payment_method: string | null; bank: string | null; counterparty: string | null };

/** What of the form custom may fill: never the amount nor the day. */
export type Filled = { categoryId: string; subcategoryId: string; method: string; bank: string; counterparty: string };
/** Who said each of them: the person, also when it was to leave it empty, or custom. Neither: it is as the form began. */
export type Said = Partial<Record<keyof Filled, "hand" | "custom">>;
type Both = { filled: Filled; said: Said };

/** Under this nothing is asked for: `launch_suggestions` gives nothing for less. */
export const LETTERS = 2;
export const enough = (text: string) => text.trim().length >= LETTERS;
/** Two ways of writing one name, as `launch_suggestions` tells them. */
export const oneName = (a: string, b: string) => fold(a) === fold(b);

/** The person chose something: what it leans on is theirs from here on too, as a bank is of a card and a subcategory of its category. */
export function byHand({ filled, said }: Both, change: Partial<Filled>): Both {
  const mine: Said = Object.fromEntries(Object.keys(change).map((key) => [key, "hand"]));
  if ("subcategoryId" in change) mine.categoryId = "hand";
  if ("bank" in change) mine.method = "hand";
  // A subcategory is of its category, and goes with it.
  const other = change.categoryId !== undefined && change.categoryId !== filled.categoryId;
  return {
    filled: { ...filled, ...(other ? { subcategoryId: "" } : {}), ...change },
    said: { ...said, ...(other ? { subcategoryId: undefined } : {}), ...mine },
  };
}

/** A name was chosen, or typed whole: custom fills what is empty and what it had filled itself, and nothing that the person chose or that the form began with. `known`: the categories that this kind may have. */
export function byCustom({ filled, said }: Both, name: Suggestion, kind: MoneyKind, known: (category: string) => boolean): Both {
  const next = { filled: { ...filled }, said: { ...said } };
  const put = (key: keyof Filled, value: string | null) => {
    if (said[key] === "hand" || (filled[key] && said[key] !== "custom")) return;
    next.filled[key] = value ?? "";
    next.said[key] = value ? "custom" : undefined;
  };
  const category = name.category_id && known(name.category_id) ? name.category_id : null;
  put("categoryId", category);
  put("subcategoryId", category && next.filled.categoryId === category ? name.subcategory_id : null);
  put("method", name.payment_method);
  put("bank", kind === "expense" && next.filled.method === "credit_card" && name.payment_method === "credit_card" ? name.bank : null);
  put("counterparty", kind === "income" ? name.counterparty : null);
  return next;
}

/** The other kind: a category is of one kind only, and what was usual for the first says nothing of this one. `category`, `subcategory`: those that the form began with, when it began with this kind. */
export function otherKind({ filled, said }: Both, category: string, subcategory: string): Both {
  const next = { filled: { ...filled, categoryId: category, subcategoryId: subcategory }, said: { ...said, categoryId: undefined, subcategoryId: undefined } as Said };
  for (const key of ["method", "bank", "counterparty"] as const) {
    if (said[key] !== "custom") continue;
    next.filled[key] = "";
    next.said[key] = undefined;
  }
  return next;
}

/** "Categoria": the five most used of a kind, then those that have the first places of the list while there are fewer; the chosen one first, also when it is none of them. `rest`: what "Outra" opens. */
export function categoryRow<C extends { id: string }>(list: C[], used: string[], chosen: string): { row: C[]; rest: C[] } {
  const place = (c: C) => (used.indexOf(c.id) + 1 || Infinity);
  const five = [...list].sort((a, b) => (place(a) === place(b) ? 0 : place(a) - place(b))).slice(0, 5);
  const first = list.filter((c) => c.id === chosen);
  const row = [...first, ...five.filter((c) => c.id !== chosen)];
  return { row, rest: list.filter((c) => !row.includes(c)) };
}

/** "Cartão Banco Ipê", "PIX". */
const paidWith = (method: string | null, bank: string | null) => (method && method in PAYMENT_METHODS ? [PAYMENT_METHODS[method as PaymentMethod], method === "credit_card" && bank].filter(Boolean).join(" ") : null);

/** Under a name that is suggested: what it brings. "Mercado · Cartão Banco Ipê". */
export const brings = (s: Suggestion, kind: MoneyKind, category: string | undefined) => [category, kind === "income" ? s.counterparty : paidWith(s.payment_method, s.bank)].filter(Boolean).join(" · ");

/** The first place of a name that has what was typed, as [before, it, after]: letters are compared without case and accents, as the search does. */
export function cutAt(name: string, typed: string): [string, string, string] {
  const letters = [...name];
  const plain = letters.map((l) => fold(l) || " ");
  const [whole, asked] = [plain.join(""), fold(typed)];
  const at = asked && plain.every((l) => l.length === 1) ? whole.indexOf(asked) : -1;
  return at < 0 ? [name, "", ""] : [letters.slice(0, at).join(""), letters.slice(at, at + asked.length).join(""), letters.slice(at + asked.length).join("")];
}

/** How many times a card purchase is paid, when it is in instalments; null at once, or while what was typed is no number of them. */
export const timesOf = (text: string) => (/^\d{1,2}$/.test(text) && Number(text) >= 2 && Number(text) <= 48 ? Number(text) : null);

/** The amount typed, when one can be launched with it. */
const amountOf = (text: string) => {
  const amount = parseAmount(text);
  return amount !== null && amount > 0 ? amount : null;
};

/** What the button does, in its words: "Lançar R$ 38,90", "Lançar em 10x", or "Lançar" while there is no amount. */
export function launchWords(amount: string, times: number | null) {
  const value = amountOf(amount);
  return value === null ? "Lançar" : times ? `Lançar em ${times}x` : `Lançar ${formatMoney(value)}`;
}

/** Over "O total" and "Cada parcela": "R$ 1.200,00 é". */
export const amountIs = (amount: string) => {
  const value = amountOf(amount);
  return value === null ? "O valor é" : `${formatMoney(value)} é`;
};

/** The line of "Mais detalhes": what is filled in it, or what is there. `subcategory`: its name. */
export function detailsLine({ kind, method, split, subcategory, bank, repeat }: { kind: MoneyKind; method: string; split: boolean; subcategory: string; bank: string; repeat: string }) {
  const card = kind === "expense" && method === "credit_card";
  const filled = [
    subcategory,
    kind === "income" ? paidWith(method, null) : null,
    card ? bank : null,
    repeat && !split ? `Todo mês até ${monthLabel(repeat)}` : null,
  ].filter(Boolean);
  if (filled.length > 0) return filled.join(" · ");
  const there = ["Subcategoria", kind === "income" ? "forma" : null, card ? "banco" : null, split ? null : "repetir"].filter(Boolean);
  return there.length > 1 ? `${there.slice(0, -1).join(", ")} e ${there.at(-1)}` : there[0]!;
}

/** "De quem veio?": the last payers, `names`, the latest first, and before them the chosen one. */
export const payerRow = (names: string[], chosen: string) => (chosen ? [chosen, ...names.filter((n) => !oneName(n, chosen))] : names);
