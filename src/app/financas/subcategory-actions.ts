"use server";

import { refresh } from "next/cache";
import { requireSession } from "@/lib/session";
import { SUBCATEGORY_LENGTH, type Subcategory, isTaken } from "@/lib/subcategories";
import { isId } from "@/lib/text";

const FAILED = "Não consegui criar a subcategoria. Tente de novo.";
const TAKEN = "Já existe uma subcategoria com esse nome nesta categoria.";
const get = (f: FormData, k: string) => String(f.get(k) ?? "").trim();

/** The subcategory of that name in a category, made when there is none, as the database spells it. */
export async function addSubcategory(category: string, name: string): Promise<Subcategory | { error: string }> {
  const { supabase } = await requireSession();
  if (!isId(category)) return { error: FAILED };
  const { data: id, error } = await supabase.rpc("subcategory_add", { p_category: category, p_name: name.trim().slice(0, SUBCATEGORY_LENGTH) });
  const { data } = error ? { data: null } : await supabase.from("subcategories").select("id, name").eq("id", id).maybeSingle();
  refresh();
  return (data as Subcategory | null) ?? { error: FAILED };
}

/** The others of a category, to tell whether a name is one of them. */
const siblings = async (db: Awaited<ReturnType<typeof requireSession>>["supabase"], category: string) =>
  (await db.from("subcategories").select("id, name").eq("category_id", category)).data as Subcategory[] | null;

/** "Subcategorias": a new one in a category; a name that it has already is said, not taken for done. */
export async function newSubcategory(_: string | null, form: FormData): Promise<string | null> {
  const { supabase } = await requireSession();
  const [category, name] = [get(form, "category_id"), get(form, "name")];
  if (!isId(category)) return "Escolha a categoria.";
  if (!name) return "Escreva o nome.";
  const others = await siblings(supabase, category);
  if (!others) return FAILED;
  if (isTaken(others, name)) return TAKEN;
  const made = await addSubcategory(category, name);
  return "error" in made ? made.error : null;
}

export async function renameSubcategory(_: string | null, form: FormData): Promise<string | null> {
  const { supabase } = await requireSession();
  const [id, name] = [get(form, "id"), get(form, "name").slice(0, SUBCATEGORY_LENGTH).trim()];
  if (!name) return "Escreva o nome.";
  const { data, error } = isId(id) ? await supabase.from("subcategories").update({ name }).eq("id", id).select("id") : { data: [], error: null };
  refresh();
  if (error) return error.code === "23505" ? TAKEN : "Não consegui salvar a subcategoria. Tente de novo.";
  return data.length === 0 ? "Essa subcategoria não existe mais." : null;
}

/** Its transactions stay, with none. */
export async function deleteSubcategory(_: string | null, form: FormData): Promise<string | null> {
  const { supabase } = await requireSession();
  const { error } = await supabase.from("subcategories").delete().eq("id", get(form, "id"));
  refresh();
  return error ? "Não consegui excluir a subcategoria. Tente de novo." : null;
}
