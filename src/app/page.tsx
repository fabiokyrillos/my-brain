import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "./actions";

export default async function TodayPage() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) redirect("/login");

  const { data: member } = await supabase
    .from("members")
    .select("display_name")
    .eq("id", claims.sub)
    .maybeSingle();
  const name = member?.display_name ?? claims.email ?? "";

  return (
    <main className="mx-auto flex max-w-md flex-col gap-6 px-6 py-12">
      <header>
        <p className="text-sm text-neutral-500">Hoje</p>
        <h1 className="text-2xl font-semibold">Olá, {name}</h1>
      </header>

      <nav>
        {/* A plain link: /casa is another application behind a rewrite, not a route of this one. */}
        <a href="/casa" className="block rounded-lg border border-neutral-300 px-4 py-3 hover:bg-neutral-50">
          Abrir a Casa
        </a>
      </nav>

      <form action={signOut}>
        <button type="submit" className="text-sm text-neutral-600 underline">
          Sair
        </button>
      </form>
    </main>
  );
}
