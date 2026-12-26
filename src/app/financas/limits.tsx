import { AmountRow } from "@/components/amount-row";
import { Block } from "@/components/block";
import { EditDialog } from "@/components/edit-dialog";
import { Icon } from "@/components/icons";
import { Meter } from "@/components/meter";
import { limitPieces } from "@/lib/chart";
import { type Category, bareMoney, categoriesOf, monthRange, periodState } from "@/lib/finance";
import { houseToday } from "@/lib/house";
import { type Limit, limitWords } from "@/lib/limits";
import { listHref } from "@/lib/money-views";
import { saveLimits } from "./actions";
import { LimitFields } from "./limit-fields";

/** "Tetos do mês": each limit with what was spent against it in a month (`YYYY-MM`), and the dialog where they are set. */
export function LimitsBlock({ limits, month, categories }: { limits: Limit[]; month: string; categories: Category[] }) {
  const period = monthRange(month);
  // The month that the database calls the current one.
  const state = periodState(period, houseToday());
  return (
    <Block title="Tetos do mês" none={limits.length === 0 ? "Nenhum teto definido. Um teto mostra quanto de uma categoria já foi gasto no mês." : undefined} action={<SetLimits limits={limits} categories={categories} />}>
      {limits.length > 0 ? (
        <ul>
          {limits.map((l) => {
            const { amount, of, under } = limitWords(l, state);
            return (
              <AmountRow
                key={l.category_id}
                name={l.category}
                href={listHref(period, { kind: "expense", category: categories.find((c) => c.id === l.category_id) })}
                amount={amount}
                of={of}
                bar={<Meter {...limitPieces({ limit: l.monthly_limit, spent: l.spent, coming: l.to_come })} />}
                under={
                  // With large text it stops growing where an amount of nine figures would pass the end of the bar.
                  <span className={`fit-meta/5.5 ${l.over ? "text-warning" : ""}`}>
                    {l.over ? <Icon name="warning" size={14} stroke={2.4} className="mr-1 inline-block align-[-2px]" /> : null}
                    {under}
                  </span>
                }
              />
            );
          })}
        </ul>
      ) : null}
    </Block>
  );
}

/** "Definir": every active category of expense with its limit; an inactive one only while it has a limit, which could not be taken away otherwise. */
function SetLimits({ limits, categories }: { limits: Limit[]; categories: Category[] }) {
  const of = new Map(limits.map((l) => [l.category_id, bareMoney(l.monthly_limit)]));
  const fields = categoriesOf(categories, "expense", (c) => of.has(c.id)).map((c) => ({ id: c.id, name: c.is_active ? c.name : `${c.name} (inativa)`, limit: of.get(c.id) ?? "" }));
  return (
    <EditDialog
      look="tonal"
      name="Definir tetos por categoria"
      title="Tetos por categoria"
      action={saveLimits}
      about={<p>Quanto cada categoria pode gastar em um mês. Deixe vazio para não ter teto.</p>}
      fields={<LimitFields categories={fields} />}
    >
      Definir
    </EditDialog>
  );
}
