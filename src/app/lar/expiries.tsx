import Link from "next/link";
import { Block, Row, Rows } from "@/components/block";
import { button } from "@/components/button";
import { datesHref } from "@/lib/dates";
import { type Expiry, stateWords } from "@/lib/expiries";

/** How many rows are seen on Hoje. */
const ON_TODAY = 3;
/** From how many days on its words are those of a warning, on Hoje. */
const SOON = 7;

/** "Vencimentos" on Hoje: the first of what has expired or is inside its warning, one line each. Nothing without one. */
export function ExpiriesToday({ expiries }: { expiries: Expiry[] }) {
  if (expiries.length === 0) return null;
  return (
    <Block
      title="Vencimentos"
      action={
        <Link href={datesHref("vencimentos")} aria-label="Ver todos os vencimentos" className={button.tonal}>
          Ver todos
        </Link>
      }
    >
      <Rows close="one">
        {expiries.slice(0, ON_TODAY).map((x) => (
          <Row key={x.entry_id} alike title={x.title} href={`/registros?id=${x.entry_id}`} trail={<span className={`text-meta ${x.days_left <= SOON ? "font-semibold text-warning" : "text-muted"}`}>{stateWords(x)}</span>} />
        ))}
      </Rows>
    </Block>
  );
}
