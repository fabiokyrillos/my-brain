import Link from "next/link";
import type { Metadata } from "next";
import { requireSession } from "@/lib/session";
import { formatDateTime } from "@/lib/time";
import { readCategories, shortDate } from "@/lib/finance";
import { Nav } from "@/components/nav";
import { ConfirmButton } from "@/components/confirm-button";
import { ImportFlow } from "./import-flow";
import { undoImport } from "./actions";

export const metadata: Metadata = { title: "Importar fatura · My Brain" };

type Import = {
  id: string;
  bank: string;
  invoice_due_on: string;
  file_name: string | null;
  created_at: string;
  members: { display_name: string } | null;
};

export default async function ImportPage() {
  const { supabase: db, timezone: tz } = await requireSession();
  const [categories, { data }] = await Promise.all([
    readCategories(db),
    db
      .from("statement_imports")
      .select("id, bank, invoice_due_on, file_name, created_at, members(display_name)")
      .order("created_at", { ascending: false })
      .limit(12),
  ]);
  const imports = (data ?? []) as unknown as Import[];
  const counts = await Promise.all(
    imports.map(async (i) => {
      const { count } = await db.from("transactions").select("id", { count: "exact", head: true }).eq("import_id", i.id);
      return count ?? 0;
    }),
  );
  const options = categories
    .filter((c) => c.kind === "expense")
    .map((c) => ({ id: c.id, name: c.is_active ? c.name : `${c.name} (inativa)` }));

  return (
    <main className="mx-auto flex max-w-md flex-col gap-5 px-4 py-6">
      <Nav />
      <div className="flex items-baseline justify-between gap-3">
        <h1 className="text-2xl font-semibold">Importar fatura</h1>
        <Link href="/financas" className="text-sm underline">
          Finanças
        </Link>
      </div>
      <p className="text-sm text-neutral-600">
        O arquivo .csv da fatura do cartão. Primeiro vem a prévia; nada é salvo antes de você confirmar.
      </p>

      <ImportFlow categories={options} />

      <section className="flex flex-col gap-2">
        <h2 className="font-medium">Importações</h2>
        {imports.length === 0 ? <p className="text-sm text-neutral-500">Nenhuma fatura importada ainda.</p> : null}
        <ul className="flex flex-col gap-2">
          {imports.map((i, n) => (
            <li key={i.id} className="flex flex-col gap-2 rounded-lg border border-neutral-200 px-3 py-2 text-sm">
              <div className="flex flex-col gap-0.5">
                <span className="font-medium">
                  {i.bank} · vence em {shortDate(i.invoice_due_on)} de {i.invoice_due_on.slice(0, 4)}
                </span>
                <span className="text-xs text-neutral-500">
                  {formatDateTime(i.created_at, tz)}
                  {i.members?.display_name ? ` · por ${i.members.display_name}` : ""} · {counts[n]}{" "}
                  {counts[n] === 1 ? "lançamento" : "lançamentos"}
                </span>
                {i.file_name ? <span className="break-all text-xs text-neutral-500">{i.file_name}</span> : null}
              </div>
              <form action={undoImport} className="self-start">
                <input type="hidden" name="id" value={i.id} />
                <ConfirmButton
                  label="Desfazer importação"
                  confirmLabel={`Toque de novo: apaga ${counts[n]} ${counts[n] === 1 ? "lançamento" : "lançamentos"}`}
                />
              </form>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
