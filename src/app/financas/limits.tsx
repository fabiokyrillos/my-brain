import { AmountRow, sentenceSize } from "@/components/amount-row";
import { Block } from "@/components/block";
import { EditDialog } from "@/components/edit-dialog";
import { Icon } from "@/components/icons";
import { type Category, type Period, type periodState, categoriesOf } from "@/lib/finance";
import { type Limit, filled, limitWords } from "@/lib/limits";
import { listHref } from "@/lib/money-views";
import { saveLimits } from "./limit-actions";
import { LimitField } from "./limit-field";

/** "Tetos do mês": each limit against the month, and the dialog that sets them; one line while there is none. Who sees no category of expense has nothing to limit. */
export function LimitsBlock({ limits, categories, period, state }: { limits: Limit[]; categories: Category[]; period: Period; state: ReturnType<typeof periodState> }) {
  const of = new Map(limits.map((l) => [l.category_id, l]));
  // An inactive one is offered while it has a limit, or nothing here could take it away.
  const offered = categoriesOf(categories, "expense", (c) => of.has(c.id));
  if (offered.length === 0) return null;
  const line = (l: Limit) => {
    const { before, amount, whole, under } = limitWords(l, state);
    return (
      <AmountRow
        away
        key={l.category_id}
        name={l.category}
        href={listHref(period, { kind: "expense", category: categories.find((c) => c.id === l.category_id) })}
        before={before}
        amount={amount}
        whole={whole}
        value={filled(l)}
        largest={1}
        bar={l.over ? "bg-warning" : undefined}
        under={
          l.over ? (
            <span className={`font-bold text-warning ${sentenceSize}`}>
              <Icon name="warning" size={14} stroke={2.4} className="mr-1 inline-block align-[-2px]" />
              {under}
            </span>
          ) : (
            <span className={sentenceSize}>{under}</span>
          )
        }
      />
    );
  };
  return (
    <Block
      title="Tetos do mês"
      none={limits.length === 0 ? "Nenhum teto definido." : undefined}
      action={
        <EditDialog
          look="link"
          name="Definir tetos por categoria"
          title="Tetos por categoria"
          action={saveLimits}
          about={<p>Quanto cada categoria pode gastar em um mês. Deixe vazio para não ter teto.</p>}
          fields={offered.map((c) => (
            <LimitField key={c.id} id={c.id} name={c.is_active ? c.name : `${c.name} (inativa)`} value={of.get(c.id)?.monthly_limit.toFixed(2).replace(".", ",") ?? ""} />
          ))}
        >
          Definir
        </EditDialog>
      }
    >
      {limits.length > 0 ? <ul>{limits.map(line)}</ul> : null}
    </Block>
  );
}
