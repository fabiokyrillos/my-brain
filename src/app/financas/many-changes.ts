import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { type Changes, type Summary, offeredOf } from "@/lib/bulk";
import { readCategories } from "@/lib/finance";
import { NONE } from "@/lib/subcategories";
import { PAYMENT_METHOD_KEYS, oneOf } from "@/lib/vocab";

/** What was ticked in the sheet of several transactions, or chosen in "Para arrumar", as it was typed. */
export type Ticked = { category?: string; subcategory?: string; description?: string; method?: string; payer?: string };

/** The ticked things as they would be saved, or what is wrong with them. `about`: what is known of the transactions they are for. */
export async function changesOf(db: SupabaseClient, ticked: Ticked, about: Pick<Summary, "only" | "category" | "instalments">): Promise<Changes | { error: string }> {
  const { only } = about;
  const changes: Changes = {};
  const categories = ticked.category !== undefined || ticked.subcategory !== undefined ? await readCategories(db) : [];
  if (ticked.category !== undefined) {
    const category = categories.find((c) => c.id === ticked.category && c.kind === only && c.is_active);
    if (!category) return { error: "Escolha a categoria." };
    changes.category = { id: category.id, name: category.name };
  }
  if (ticked.subcategory !== undefined) {
    const of = offeredOf(categories, about, ticked.category !== undefined, ticked.category ?? "");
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
    if ((!method && (ticked.method !== "" || only !== "income")) || about.instalments > 0) return { error: "Escolha a forma de pagamento." };
    changes.method = method ?? "";
  }
  if (ticked.payer !== undefined) {
    if (only !== "income") return { error: "Só uma receita tem de quem veio." };
    changes.payer = String(ticked.payer).trim().slice(0, 120).trim();
  }
  return Object.keys(changes).length > 0 ? changes : { error: "Marque o que quer mudar." };
}
