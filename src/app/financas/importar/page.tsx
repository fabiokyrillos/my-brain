import type { Metadata } from "next";
import { requireSession } from "@/lib/session";
import { formatDateTime, longDay, todayLocal } from "@/lib/time";
import { formatMoney, monthLabel, readCategories, readImported } from "@/lib/finance";
import { rows } from "@/lib/house";
import { byMonthDue, invoiceName } from "@/lib/statement-review";
import { counted } from "@/lib/text";
import { BackLink } from "@/components/back-link";
import { Page, PageHead } from "@/components/page";
import { Block, Empty, Rows } from "@/components/block";
import { ImportFlow } from "./import-flow";
import { ImportRow } from "./imports";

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
      return { ...i, name: invoiceName(i.bank, read.cards), launched: counted(read.count, "lançamento", "lançamentos") };
    }),
  );
  const options = categories
    .filter((c) => c.kind === "expense")
    .map((c) => ({ id: c.id, name: c.is_active ? c.name : `${c.name} (inativa)`, subcategories: c.subcategories }));

  return (
    <Page>
      <PageHead title="Importar fatura" back={<BackLink origin href="/financas">Finanças</BackLink>} />
      <ImportFlow categories={options} today={todayLocal(tz)}>
        <Block title="Faturas importadas">
          {held.length === 0 ? <Empty>Nenhuma fatura importada ainda. Escolha o arquivo acima para começar.</Empty> : null}
          {byMonthDue(held).map(({ month, imports: its }) => (
            <div key={month} className="flex flex-col gap-1">
              <h3 className="text-label text-muted first-letter:uppercase">{monthLabel(month)}</h3>
              <Rows label={`Vencem em ${monthLabel(month)}`}>
                {its.map((i) => (
                  <ImportRow
                    key={i.id}
                    id={i.id}
                    name={i.name}
                    due={longDay(i.invoice_due_on, "none")}
                    meta={`vence dia ${Number(i.invoice_due_on.slice(8))} · ${i.launched}`}
                    total={i.invoice_total === null ? null : formatMoney(Number(i.invoice_total))}
                    about={[`Importada em ${formatDateTime(i.created_at, tz)}`, i.members?.display_name && `por ${i.members.display_name}`, i.file_name].filter(Boolean).join(" · ")}
                    also={`Apaga ${i.launched}.`}
                  />
                ))}
              </Rows>
            </div>
          ))}
        </Block>
      </ImportFlow>
    </Page>
  );
}
