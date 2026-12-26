import type { Metadata } from "next";
import { requireSession } from "@/lib/session";
import { formatDateTime, longDay } from "@/lib/time";
import { formatMoney, readCategories, readImported } from "@/lib/finance";
import { rows } from "@/lib/house";
import { finals } from "@/lib/statement";
import { BackLink } from "@/components/back-link";
import { Page, PageHead } from "@/components/page";
import { Block, Empty, Row, Rows } from "@/components/block";
import { DeleteForm } from "@/components/delete-form";
import { ImportFlow } from "./import-flow";
import { undoImport } from "./actions";

export const metadata: Metadata = { title: "Importar fatura · My Brain" };

type Import = {
  id: string;
  bank: string;
  invoice_due_on: string;
  invoice_total: number | null;
  file_name: string | null;
  created_at: string;
  members: { display_name: string } | null;
};

export default async function ImportPage() {
  const { supabase: db, timezone: tz } = await requireSession();
  const [categories, imports] = await Promise.all([
    readCategories(db),
    rows<Import>(
      db
        .from("statement_imports")
        .select("id, bank, invoice_due_on, invoice_total, file_name, created_at, members(display_name)")
        .order("created_at", { ascending: false })
        .limit(12),
      "statement_imports",
    ),
  ]);
  const held = await Promise.all(
    imports.map(async (i) => {
      const read = await readImported(db, i.id);
      // "0 lançamentos" would be said of what its "Desfazer" deletes.
      if (!read) throw new Error("the transactions of an import failed");
      const { count, cards } = read;
      return { name: [i.bank, finals(cards)].filter(Boolean).join(" · "), launched: `${count} ${count === 1 ? "lançamento" : "lançamentos"}` };
    }),
  );
  const options = categories
    .filter((c) => c.kind === "expense")
    .map((c) => ({ id: c.id, name: c.is_active ? c.name : `${c.name} (inativa)`, subcategories: c.subcategories }));

  return (
    <Page>
      <PageHead title="Importar fatura" back={<BackLink href="/financas">Finanças</BackLink>} />
      <p className="text-muted">
        O arquivo .csv da fatura do cartão. Primeiro vem a prévia; nada é salvo antes de você confirmar.
      </p>

      <ImportFlow categories={options} />

      <Block title="Importações">
        {imports.length === 0 ? <Empty>Nenhuma fatura importada ainda. Escolha o arquivo acima para começar.</Empty> : null}
        <Rows>
          {imports.map((i, n) => (
            <Row
              key={i.id}
              title={
                <>
                  {held[n].name} · vence em {longDay(i.invoice_due_on, "none")} ·{" "}
                  {i.invoice_total === null ? "sem o total da fatura" : <span className="whitespace-nowrap">{formatMoney(Number(i.invoice_total))}</span>}
                </>
              }
              meta={[formatDateTime(i.created_at, tz), i.members?.display_name && `por ${i.members.display_name}`, held[n].launched, i.file_name]
                .filter(Boolean)
                .join(" · ")}
              menu={{
                title: `${held[n].name} · vence em ${longDay(i.invoice_due_on, "none")}`,
                label: `Mais opções: ${held[n].name}, vence em ${longDay(i.invoice_due_on)}`,
                form: (
                  <DeleteForm
                    action={undoImport}
                    id={i.id}
                    label="Desfazer importação"
                    confirmLabel="Confirmar e desfazer"
                    also={`Apaga ${held[n].launched}.`}
                    said="Importação desfeita."
                  />
                ),
              }}
            />
          ))}
        </Rows>
      </Block>
    </Page>
  );
}
