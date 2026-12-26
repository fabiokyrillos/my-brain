import type { Metadata } from "next";
import { requireSession } from "@/lib/session";
import { BackLink } from "@/components/back-link";
import { Page, PageHead } from "@/components/page";
import { NewTransactionForm } from "./new-form";
import { readBlank } from "./read";

export const metadata: Metadata = { title: "Novo lançamento · My Brain" };

type Search = Promise<Record<string, string | string[] | undefined>>;

/** The form of one transaction by itself. Inside Finanças the same one opens over the page (`Launcher`). */
export default async function NewTransactionPage({ searchParams }: { searchParams: Search }) {
  const { supabase, timezone } = await requireSession();
  const sp = await searchParams;
  const param = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string).trim() : "");
  const blank = await readBlank(supabase, timezone, param);
  return (
    <Page>
      <PageHead title="Novo lançamento" back={<BackLink href="/financas">Finanças</BackLink>} />
      <NewTransactionForm key={param("copia")} {...blank} />
    </Page>
  );
}
