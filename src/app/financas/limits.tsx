import { EditDialog } from "@/components/edit-dialog";
import { type Category, bareMoney, categoriesOf } from "@/lib/finance";
import type { Limit } from "@/lib/limits";
import { saveLimits } from "./actions";
import { LimitFields } from "./limit-fields";

export const NO_LIMIT = "Nenhum teto definido. Um teto mostra quanto de uma categoria já foi gasto no mês.";

/** "Tetos": every active category of expense with its limit; an inactive one only while it has a limit, which could not be taken away otherwise. */
export function SetLimits({ limits, categories }: { limits: Limit[]; categories: Category[] }) {
  const of = new Map(limits.map((l) => [l.category_id, bareMoney(l.monthly_limit)]));
  const fields = categoriesOf(categories, "expense", (c) => of.has(c.id)).map((c) => ({ id: c.id, name: c.is_active ? c.name : `${c.name} (inativa)`, limit: of.get(c.id) ?? "" }));
  return (
    <EditDialog
      look="tonal"
      name="Tetos por categoria"
      title="Tetos por categoria"
      action={saveLimits}
      about={
        <>
          {limits.length === 0 ? <p>{NO_LIMIT}</p> : null}
          <p>Quanto cada categoria pode gastar em um mês. Deixe vazio para não ter teto.</p>
        </>
      }
      fields={<LimitFields categories={fields} />}
    >
      Tetos
    </EditDialog>
  );
}
