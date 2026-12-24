import type { SupabaseClient } from "@supabase/supabase-js";
import { entryTitle } from "./entries.ts";
import { byIds, isDay, monthRange } from "./finance.ts";
import { counted, isId } from "./text.ts";
import { longDay, shortDay } from "./time.ts";
import { VISIBILITIES, type Visibility } from "./vocab.ts";

// What expires: a record with a day, and how many days ahead to say so. How far it is (`days_left`) and what that means
// (`state`) come only from `expiries`; here they are put in words. No day is counted. Tested in expiries.test.ts.

export type Expiry = {
  entry_id: string;
  title: string;
  expires_on: string;
  warn_days: number;
  /** From today to that day, negative once it has passed. */
  days_left: number;
  /** `soon`: inside its days of warning. */
  state: "expired" | "soon" | "later";
  files: number;
  visibility: Visibility;
  owner_id: string;
  transaction_id: string | null;
  /** The description and the day of the purchase, when it is of one. */
  purchase: string | null;
  purchased_on: string | null;
};

/** Where they are listed. */
export const DATES = "/lar?ver=datas";

/**
 * `expiries`: the first to expire first, as the member may read them. `all` false: only what has expired or is inside its
 * warning; `of`: only these records. Always with a member's client: with the secret key it would give what is private of both.
 */
export async function readExpiries(db: SupabaseClient, { all = true, of }: { all?: boolean; of?: string[] } = {}): Promise<Expiry[]> {
  if (of?.length === 0) return [];
  const query = db.rpc("expiries", { p_all: all });
  const { data, error } = await (of ? query.in("entry_id", of) : query);
  if (error) throw new Error(`expiries failed: ${error.message}`);
  return (data ?? []) as Expiry[];
}

/** The same of some records, by their ids; those that never expire are not asked about. */
export async function expiriesOf(db: SupabaseClient, entries: { id: string; expires_on: string | null }[]) {
  const found = await readExpiries(db, { of: entries.filter((e) => e.expires_on).map((e) => e.id) });
  return new Map(found.map((x) => [x.entry_id, x]));
}

// The words ----------------------------------------------------------------------------------------------------------

const verb = (x: Pick<Expiry, "state">) => (x.state === "expired" ? "venceu" : "vence");

/** "8 de maio de 2031", always with its year. */
export const fullDay = (date: string) => `${longDay(date)} de ${date.slice(0, 4)}`;

type Told = Pick<Expiry, "state" | "days_left" | "expires_on">;

/** "vence em 12 dias", "vence hoje", "venceu há 9 dias"; for what is far, its day. */
export function stateWords(x: Told) {
  if (x.state === "later") return `vence em ${fullDay(x.expires_on)}`;
  const n = Math.abs(x.days_left);
  if (x.state === "expired") return n === 1 ? "venceu ontem" : `venceu há ${n} dias`;
  return n === 0 ? "vence hoje" : n === 1 ? "vence amanhã" : `vence em ${n} dias`;
}
/** The same, where it begins a sentence of its own. */
export const stateTitle = (x: Told) => stateWords(x).replace(/^v/, "V");

/** The last line of a row: "vence em 12 dias · 8 de maio". The year is said when it is more than a year away. */
export const rowWords = (x: Told) => (x.state === "later" ? stateWords(x) : `${stateWords(x)} · ${Math.abs(x.days_left) > 365 ? fullDay(x.expires_on) : longDay(x.expires_on)}`);

/** Among the details of a card: "vence em 8 mai 2031", "venceu em 2 fev 2030". */
export const cardWords = (x: Told) => `${verb(x)} em ${shortDay(x.expires_on)} ${x.expires_on.slice(0, 4)}`;

/** Under the title of a row: whose it is, its files, and the day of its purchase, with the year when it is not that of `today`. */
export const detailWords = (x: Pick<Expiry, "visibility" | "files" | "purchased_on">, today: string) =>
  [VISIBILITIES[x.visibility], x.files > 0 && counted(x.files, "arquivo", "arquivos"), x.purchased_on && `compra de ${longDay(x.purchased_on, today.slice(0, 4))}`].filter(Boolean).join(" · ");

const before = (n: number) => `${counted(n, "dia", "dias")} antes`;
/** "aviso 7 dias antes", "aviso no dia". */
export const warningWords = (n: number) => (n === 0 ? "aviso no dia" : `aviso ${before(n)}`);

/** What the assistant says of one that was just saved: its day, and when the warning begins. */
export const savedWords = (x: Told & Pick<Expiry, "warn_days">) => `${verb(x)} em ${fullDay(x.expires_on)}${x.state === "expired" ? "" : `, ${warningWords(x.warn_days)}${x.state === "soon" ? ", que já começou" : ""}`}`;

// The form -----------------------------------------------------------------------------------------------------------

/** How many days before, when nothing is chosen: that of the table. */
export const WARN = 30;
const WARNINGS = [0, 7, 15, 30, 60, 90];
/** The options of "Avisar", the fewest days first; `held`: what the record has now, which is one of them too. */
export const warnOptions = (held: number): Record<string, string> => Object.fromEntries([...new Set([...WARNINGS, held])].sort((a, b) => a - b).map((n) => [String(n), n === 0 ? "No dia" : before(n)]));

type Form = { get(name: string): unknown };

/** What a form says of it, only by the fields that it has; null when what is in "Vence em" is no day. An empty one takes the expiry away. */
export function expiryIn(form: Form): { expires_on?: string | null; warn_days?: number } | null {
  const [on, warn] = [form.get("expires_on"), form.get("warn_days")];
  if (on && !isDay(String(on))) return null;
  const days = /^\d{1,3}$/.test(String(warn ?? "")) ? Number(warn) : null;
  return { ...(on === null ? {} : { expires_on: on ? String(on) : null }), ...(days !== null && days <= 365 ? { warn_days: days } : {}) };
}
export const NO_DAY = "Confira a data de “Vence em”.";

/**
 * The day that a person said to the assistant, which gives only as much of it as was said: a whole day; a month
 * (`YYYY-MM`), which is its last day; and either with no year (`MM-DD`, `MM`), the next one to come, today included.
 */
export function saidDay(said: string, today: string): string | null {
  const year = Number(today.slice(0, 4));
  // Eight years have a 29 February among them, whatever the century.
  const next = (day: (year: number) => string) => Array.from({ length: 9 }, (_, i) => day(year + i)).find((d) => isDay(d) && d >= today) ?? null;
  const end = (month: string) => (isDay(`${month}-01`) ? monthRange(month).to : "");
  if (/^\d{2}-\d{2}$/.test(said)) return next((y) => `${y}-${said}`);
  if (/^\d{2}$/.test(said)) return next((y) => end(`${y}-${said}`));
  if (/^\d{4}-\d{2}$/.test(said)) return end(said) || null;
  return isDay(said) ? said : null;
}

// The form of a new record, opened for something that expires (`novo` in its address) --------------------------------

const NEW = "vencimento";
/** Its address: from "Datas", or from a purchase. */
export const newExpiry = (purchase: string = NEW) => `/registros?novo=${purchase}`;
export type Purchase = { id: string; description: string; occurred_on: string };

/** What the form was opened for: something of the house that expires, or a purchase. */
export type Start = { purchase: Purchase | null };

/** That, by what its address asks for; null for a plain form, and for a purchase that is not there. */
export async function readStart(db: SupabaseClient, asked: string): Promise<Start | null> {
  if (asked === NEW) return { purchase: null };
  const purchase = isId(asked) ? await readPurchase(db, asked) : null;
  return purchase && { purchase };
}

/** A transaction of expense that a record may be of. */
export async function readPurchase(db: SupabaseClient, id: string) {
  const { data, error } = await db.from("transactions").select("id, description, occurred_on").eq("id", id).eq("kind", "expense").maybeSingle();
  if (error) throw new Error(`the purchase of a record failed: ${error.message}`);
  return data as Purchase | null;
}

/** "Geladeira · 8 de maio": a purchase in a line, with the year when it is not that of `today`. */
export const purchaseWords = (p: Purchase, today: string) => `${p.description} · ${longDay(p.occurred_on, today.slice(0, 4))}`;

/** The records of each of these transactions that the member may read, the oldest first, with the line that its dialog has for it. */
export async function warrantiesOf(db: SupabaseClient, transactions: string[]) {
  type Linked = { id: string; summary: string | null; raw_text: string; expires_on: string | null; transaction_id: string };
  const linked = (await byIds(transactions, (some) => db.from("entries").select("id, summary, raw_text, expires_on, transaction_id").in("transaction_id", some).order("created_at").order("id"))) as Linked[];
  const expiries = await expiriesOf(db, linked);
  const of = new Map<string, { id: string; words: string }[]>();
  for (const e of linked) {
    const x = expiries.get(e.id);
    of.set(e.transaction_id, [...(of.get(e.transaction_id) ?? []), { id: e.id, words: x ? `Garantia: ${verb(x)} em ${fullDay(x.expires_on)}` : entryTitle(e) }]);
  }
  return of;
}
