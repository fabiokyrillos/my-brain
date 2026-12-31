"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { type Refusal, refusalOf } from "@/lib/sign-in";
import { createClient } from "@/lib/supabase/server";

/** Signs in and opens Hoje, or says why not. */
export async function signIn(formData: FormData): Promise<Refusal> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  // The form does not send them empty.
  if (!email || !password) return "wrong";

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return refusalOf(error);

  refresh();
  redirect("/");
}
