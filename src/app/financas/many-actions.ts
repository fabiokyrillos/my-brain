"use server";

import { refresh } from "next/cache";
import type { SupabaseClient } from "@supabase/supabase-js";
import { type Changes, type Chosen, MANY, type Summary, isInstalment, offeredOf, review, summary } from "@/lib/bulk";
import { readCategories } from "@/lib/finance";
import { NONE } from "@/lib/subcategories";
import { requireSession } from "@/lib/session";
import { isId } from "@/lib/text";
import { shortDay, todayLocal } from "@/lib/time";
import { PAYMENT_METHOD_KEYS, oneOf } from "@/lib/vocab";
import { gather, readFilters } from "./filters";

/** What was ticked in the sheet, as it was typed. */
export type Ticked = { category?: string; subcategory?: string; description?: string; method?: string; payer?: string };
/** What `transactions_bulk_set` gave back: how each one was, which `transactions_bulk_restore` puts back. */
export type Before = { id: string; category_id: string; subcategory_id: string | null; description: string; payment_method: string | null; bank: string | null; counterparty: string | null }[];
/** `changed`: what was chosen is no longer all there, and nothing was changed. */
type Stopped = { changed: true } | { error: string };

const CHANGED: Stopped = { changed: true };
const FAILED: Stopped = { error: "Não consegui mudar os lançamentos. Nada foi alterado." };
const failed = (what: string, error: unknown) => console.error(`${what} failed`, error && typeof error === "object" && "code" in error ? error.code : "");

const areIds = (ids: unknown): ids is string[] => Array.isArray(ids) && ids.length > 0 && ids.length <= MANY && ids.every((id) => typeof id === "string" && isId(id)) && new Set(ids).size === ids.length;

/** Those chosen, read again for the period and the filters of the address (`at`); null when one of them is not there. */
async function read(db: SupabaseClient, today: string, at: string, ids: string[]): Promise<Chosen[] | null> {
  const params = new URLSearchParams(at);
  const { filters, period, later } = readFilters((k) => params.get(k) ?? "", today, await readCategories(db));
  const wanted = new Set(ids);
  const all = (rows: { id: string }[]) => rows.filter((r) => wanted.has(r.id)).length === wanted.size;
  const until = await gather(db, { ...filters, to: period.to }, all);
  const after = later && !all(until.rows) ? await gather(db, { ...filters, ...later, to: period.to }) : null;
  const found = [...(after?.rows ?? []), ...until.rows].filter((r) => wanted.has(r.id));
  return found.length === wanted.size ? found.map((r) => ({ ...r, amount: Number(r.amount) })) : null;
}

/** "Editar N lançamentos": what the first step says of them. */
export async function openMany(at: string, ids: string[]): Promise<{ summary: Summary } | Stopped> {
  const { supabase, timezone } = await requireSession();
  if (!areIds(ids)) return FAILED;
  try {
    const rows = await read(supabase, todayLocal(timezone), at, ids);
    if (rows) return { summary: summary(rows) };
  } catch (error) {
    failed("openMany", error);
    return { error: "Não consegui abrir os lançamentos. Tente de novo." };
  }
  refresh();
  return CHANGED;
}

/** The ticked things as they would be saved, or what is wrong with them. */
async function changesOf(db: SupabaseClient, ticked: Ticked, rows: Chosen[]): Promise<Changes | { error: string }> {
  const only = rows.every((r) => r.kind === rows[0].kind) ? rows[0].kind : null;
  const changes: Changes = {};
  const categories = ticked.category !== undefined || ticked.subcategory !== undefined ? await readCategories(db) : [];
  if (ticked.category !== undefined) {
    const category = categories.find((c) => c.id === ticked.category && c.kind === only && c.is_active);
    if (!category) return { error: "Escolha a categoria." };
    changes.category = { id: category.id, name: category.name };
  }
  if (ticked.subcategory !== undefined) {
    const of = offeredOf(categories, summary(rows), ticked.category !== undefined, ticked.category ?? "");
    const subcategory = ticked.subcategory === "" ? NONE : of?.subcategories.find((s) => s.id === ticked.subcategory);
    if (!of || !subcategory) return { error: "Escolha a subcategoria." };
    changes.subcategory = subcategory;
  }
  if (ticked.description !== undefined) {
    const description = String(ticked.description).trim();
    if (!description || description.length > 300) return { error: "Escreva a descrição, com até 300 letras." };
    changes.description = description;
  }
  if (ticked.method !== undefined) {
    // An expense always has a payment method; an income may have none.
    const method = oneOf(PAYMENT_METHOD_KEYS, ticked.method);
    if ((!method && (ticked.method !== "" || only !== "income")) || rows.some(isInstalment)) return { error: "Escolha a forma de pagamento." };
    changes.method = method ?? "";
  }
  if (ticked.payer !== undefined) {
    if (only !== "income") return { error: "Só uma receita tem de quem veio." };
    changes.payer = String(ticked.payer).trim().slice(0, 120).trim();
  }
  return Object.keys(changes).length > 0 ? changes : { error: "Marque o que quer mudar." };
}

/** "Conferir": what would change, with the values of now. `changes`: what `changeMany` takes after it. */
export async function checkMany(at: string, ids: string[], ticked: Ticked) {
  const { supabase, timezone } = await requireSession();
  if (!areIds(ids)) return FAILED;
  const today = todayLocal(timezone);
  try {
    const rows = await read(supabase, today, at, ids);
    if (rows) {
      const changes = await changesOf(supabase, ticked, rows);
      if ("error" in changes) return { error: changes.error };
      return {
        summary: summary(rows),
        review: review(rows, changes),
        changes,
        rows: rows.map((r) => ({ id: r.id, day: shortDay(r.occurred_on, today.slice(0, 4)), description: r.description, category: [r.category, r.subcategory].filter(Boolean).join(" · "), kind: r.kind, amount: r.amount })),
      };
    }
  } catch (error) {
    failed("checkMany", error);
    return { error: "Não consegui conferir os lançamentos. Tente de novo." };
  }
  refresh();
  return CHANGED;
}
export type Checked = Extract<Awaited<ReturnType<typeof checkMany>>, { review: unknown }>;

/** "Mudar N lançamentos": all of them in one go, or none. `expected`: how many the checking step showed. */
export async function changeMany(ids: string[], expected: number, changes: Changes): Promise<{ before: Before } | Stopped> {
  const { supabase } = await requireSession();
  if (!areIds(ids)) return FAILED;
  const patch = {
    ...(changes.category ? { category_id: changes.category.id } : {}),
    ...(changes.subcategory ? { subcategory_id: changes.subcategory.name ? changes.subcategory.id : "" } : {}),
    ...(changes.description !== undefined ? { description: changes.description } : {}),
    ...(changes.method !== undefined ? { payment_method: changes.method } : {}),
    ...(changes.payer !== undefined ? { counterparty: changes.payer } : {}),
  };
  const { data, error } = await supabase.rpc("transactions_bulk_set", { p_ids: ids, p_expected: expected, p_patch: patch });
  if (!error) return { before: data as Before };
  if (error.message !== "the selection changed") {
    failed("changeMany", error);
    return FAILED;
  }
  refresh();
  return CHANGED;
}

/** "Desfazer": puts back what each one had, all of them or none. */
export async function putBackMany(before: Before): Promise<string | null> {
  const { supabase } = await requireSession();
  const { error } = await supabase.rpc("transactions_bulk_restore", { p_rows: before });
  if (error) failed("putBackMany", error);
  refresh();
  if (!error) return null;
  return error.message === "the selection changed" ? "Não consegui desfazer: um dos lançamentos não existe mais. Nada foi alterado." : "Não consegui desfazer. Tente de novo.";
}
