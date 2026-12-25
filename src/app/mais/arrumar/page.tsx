import type { SupabaseClient } from "@supabase/supabase-js";
import type { Metadata } from "next";
import { BackLink } from "@/components/back-link";
import { Empty } from "@/components/block";
import { Page, PageHead } from "@/components/page";
import { MANY } from "@/lib/bulk";
import { type Category, payerNames, readCategories } from "@/lib/finance";
import { listHref } from "@/lib/money-views";
import { memberName, requireSession } from "@/lib/session";
import { NONE } from "@/lib/subcategories";
import { type TidyRow, choicesOf, leadWords, rowWords, twinWords } from "@/lib/tidy";
import { todayLocal } from "@/lib/time";
import { PayerNames } from "../../financas/payer-field";
import { readTidy } from "./read";
import { type Shown, TidyList } from "./tidy-list";

export const metadata: Metadata = { title: "Para arrumar · My Brain" };

/** What in the transactions asks to be put in order, and is put in order here: a page of its own because it ends. */
export default async function TidyPage() {
  const { supabase: db, timezone } = await requireSession();
  const member = (await memberName()) !== null;
  const [rows, categories, names] = member ? await Promise.all([readTidy(db), readCategories(db), payerNames(db)]) : [[], [], []];
  const year = todayLocal(timezone).slice(0, 4);
  const days = await daysOf(db, rows.filter((r) => r.items > MANY));
  const shown = rows.map(
    (r): Shown => ({
      stamp: r.stamp,
      part: r.part,
      label: r.label,
      words: rowWords(r, year),
      lead: leadWords(r, year),
      items: r.items,
      choices: choicesOf(r),
      category: r.part === "subcategory" ? r.category_id : null,
      twins: r.part === "duplicate" ? r.choices.map((t) => ({ id: t.id, title: t.description, meta: twinWords(t), href: listHref({ from: r.day, to: r.day }, { kind: r.kind, description: t.description }) })) : [],
      list: wayTo(r, categories, days),
    }),
  );

  return (
    <Page>
      <PageHead title="Para arrumar" back={<BackLink href="/mais">Conta e mais</BackLink>} />
      {!member ? (
        <Empty>Esta conta não é de um membro da casa, então não tem o que arrumar.</Empty>
      ) : (
        <>
          <PayerNames names={names} />
          <TidyList rows={shown} categories={categories.filter((c) => c.subcategories.length > 0)} />
        </>
      )}
    </Page>
  );
}

/** The day of the first and of the last transaction of the rows that are too many to be changed at once: by their ids, which are in that order. */
async function daysOf(db: SupabaseClient, rows: TidyRow[]) {
  const ends = rows.flatMap((r) => [r.ids[0], r.ids[r.ids.length - 1]]);
  if (ends.length === 0) return new Map<string, string>();
  const { data, error } = await db.from("transactions").select("id, occurred_on").in("id", ends);
  if (error) throw new Error(`transactions failed: ${error.message}`);
  return new Map(data.map((t) => [t.id as string, t.occurred_on as string]));
}

/** The transactions of a row in "Lançamentos", where the ones that are too many are put in order. */
function wayTo(r: TidyRow, categories: Category[], days: Map<string, string>) {
  const [from, to] = [days.get(r.ids[0]), days.get(r.ids[r.ids.length - 1])];
  if (!from || !to) return null;
  const category = r.part === "subcategory" ? categories.find((c) => c.id === r.category_id) : undefined;
  return listHref({ from, to }, { kind: r.kind, query: r.label.trim(), ...(r.part === "payer" ? { payer: "" } : {}), ...(category ? { category, subcategory: NONE } : {}) });
}
