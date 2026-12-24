import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type OpenAI from "openai";
import type { Category } from "@/lib/finance";
import type { Held, ThumbMaker } from "@/lib/inbox";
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
  /** What `finance_totals` was asked for, `finance_list` in an order of its own, and the month of `limits_overview`: the month (YYYY-MM) that its period is exactly, or null, and its filters and order, as an address of "Lançamentos" writes them. */
  totalled: { month: string | null; asked: Record<string, string> }[];
  /** The years that `year_review` was asked for. */
  years: number[];
  /** `recurring_changes` was asked for. */
  prices: boolean;
  /** `expiries` was asked for. */
  expiries: boolean;
  /** The entries of `saved` that say when they expire: none of them gets a reminder that nobody asked for. */
  expiring: string[];
  /** What the turn did in the house (undone like entries), and the items it took off the list. */
  house: HouseIds;
  removed: Removed[];
  /** The active chores and the members, read once per turn (the tool descriptions list them). */
  chores: Chore[];
  members: HouseMember[];
  /** The moments, places, trips, tips and notes of the board the turn changed (undone like entries), and what the tool descriptions list. */
  us: UsDone[];
  places: Place[];
  trips: Trip[];
  cities: City[];
  tipCategories: string[];
  /** Only on WhatsApp. `own`: the photo this message came with; `held`: those of a visit undone in this turn. */
  photos: { own: string | null; thumbOf: ThumbMaker; held: Held[] } | null;
};

export const nullable = (schema: Record<string, unknown>) => ({ anyOf: [schema, { type: "null" }] });
export const text = (description: string) => nullable({ type: "string", description });
export const object = (properties: Record<string, unknown>) => ({ type: "object", additionalProperties: false, required: Object.keys(properties), properties });
export const date = { type: "string", description: "Local date, YYYY-MM-DD." };

export function tool(name: string, description: string, parameters: Record<string, unknown>): OpenAI.Responses.FunctionTool {
  return { type: "function", name, description, parameters, strict: true };
}

export type Args = Record<string, unknown>;
export const str = (v: unknown, max = 500) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null);
