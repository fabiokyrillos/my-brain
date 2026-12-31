import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type OpenAI from "openai";
import type { Category } from "@/lib/finance";
import type { CopyMaker, Held } from "@/lib/inbox";
import type { Chore, HouseIds, HouseMember, Removed } from "@/lib/house";
import type { City, Trip } from "@/lib/trips";
import type { Place, UsDone } from "@/lib/us";

/** What the tool files share: the turn, and the small helpers for schemas and arguments. */

/** What one turn of the agent did, kept for the assistant's message (`messages.data`). */
export type Turn = {
  db: SupabaseClient;
  userId: string;
  timezone: string;
  channel: "app" | "whatsapp";
  rawText: string;
  conversationId: string;
  /** The page of the app that the message was sent from, in the words of `aboutOf`. */
  about: string | null;
  saved: string[];
  reminders: string[];
  proposals: string[];
  found: Set<string>;
  completed: string[];
  /** Single transactions and instalment plans created in this turn (undone like entries). */
  transactions: string[];
  plans: string[];
  /** The finance categories, read once per turn (the tool description lists them). */
  categories: Category[];
  /** The last day of the last month whose records are complete, read once per turn. */
  completeUntil: string;
  /** What `finance_totals` was asked for, `finance_list` in an order of its own, and the month of `limits_overview`, of `month_usual` and of `account_month`: the month (YYYY-MM) that its period is exactly, or null, and its filters and order, as an address of "Lançamentos" writes them. */
  totalled: { month: string | null; asked: Record<string, string> }[];
  /** The years that `year_review` was asked for. */
  years: number[];
  /** `recurring_changes` was asked for. */
  prices: boolean;
  /** `expiries` was asked for. */
  expiries: boolean;
  /** `tidy_count` was asked for. */
  tidy: boolean;
  /** The entries of `saved` that say when they expire: none of them gets a reminder that nobody asked for. */
  expiring: string[];
  /** What the turn did in the house (undone like entries), and the items it took off the list. */
  house: HouseIds;
  removed: Removed[];
  /** The active chores and the members, read once per turn (the tool descriptions list them). */
  chores: Chore[];
  members: HouseMember[];
  /** The moments, places, trips, tips, notes of the board and things of work the turn changed (undone like entries), and what the tool descriptions list. */
  us: UsDone[];
  /** A tool of work asked something and saved nothing: the next message is read with this one. */
  asking: boolean;
  /** The one reminder that is offered for what the message said of work. */
  workReminder: boolean;
  /** An entry was refused once in this turn, as a meeting of work. */
  meetingRefused: boolean;
  /** Who was made at work: said after the answer, by the server. */
  newPeople: string[];
  places: Place[];
  trips: Trip[];
  cities: City[];
  tipCategories: string[];
  /**
   * Only on WhatsApp. `own`: the photo this message came with; `held`: those of a visit undone in this turn; `visit`: the
   * photos went on a visit; `onRecord`: the names of those that the record of the caption took.
   */
  photos: { own: string | null; copiesOf: CopyMaker; held: Held[]; visit: boolean; onRecord: { id: string; names: string[] } | null } | null;
  /** The PDF this message came with, until it is a file of a record. */
  pdf: SentPdf | null;
  /** What the answer must say of files: the words of a tool, and the sentence that is added when the answer has not got them. */
  files: { words: string; sentence: string }[];
};

/** `called`: its name in Storage, made from the id of its message; `name`: the one the person sees. */
export type SentPdf = { called: string; name: string; file: Blob };

export const nullable = (schema: Record<string, unknown>) => ({ anyOf: [schema, { type: "null" }] });
export const text = (description: string) => nullable({ type: "string", description });
export const object = (properties: Record<string, unknown>) => ({ type: "object", additionalProperties: false, required: Object.keys(properties), properties });
export const date = { type: "string", description: "Local date, YYYY-MM-DD." };

export function tool(name: string, description: string, parameters: Record<string, unknown>): OpenAI.Responses.FunctionTool {
  return { type: "function", name, description, parameters, strict: true };
}

export type Args = Record<string, unknown>;
export const str = (v: unknown, max = 500) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null);
