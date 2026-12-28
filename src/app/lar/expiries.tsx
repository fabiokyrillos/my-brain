import Link from "next/link";
import { Block, Row, Rows, Warned } from "@/components/block";
import { button } from "@/components/button";
import { Fold } from "@/components/fold";
import { DATES, type Expiry, detailWords, rowWords, stateWords } from "@/lib/expiries";
import { houseToday } from "@/lib/house";

/** How many rows are seen before the fold, and on Hoje. */
const SHOWN = 5;
const ON_TODAY = 3;
/** From how many days on its words are those of a warning, on Hoje. */
const SOON = 7;

/** One record that expires: its title, which opens it, what is known of it (`details`), and how far its day is. */
function ExpiryRow({ x, details }: { x: Expiry; details: string }) {
  return (
    <Row title={x.title} meta={details} href={`/registros?id=${x.entry_id}`}>
      <span className={`text-meta ${x.state === "later" ? "text-muted" : ""}`}>{x.state === "later" ? rowWords(x) : <Warned>{rowWords(x)}</Warned>}</span>
    </Row>
  );
}

/** "Vencimentos" in "Datas": everything that expires, in the order of the database. */
export function Expiries({ expiries }: { expiries: Expiry[] }) {
  const today = houseToday();
  const row = (x: Expiry) => <ExpiryRow key={x.entry_id} x={x} details={detailWords(x, today)} />;
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <Block
        title="Vencimentos"
        none={expiries.length === 0 ? "Nada com vencimento ainda. Guarde um documento, um seguro ou uma garantia em “Novo vencimento”." : undefined}
      >
        {expiries.length > 0 ? <Rows>{expiries.slice(0, SHOWN).map(row)}</Rows> : null}
        {expiries.length > SHOWN ? (
          <Fold list rest label={`Ver os ${expiries.length} vencimentos`}>
            <Rows>{expiries.slice(SHOWN).map(row)}</Rows>
          </Fold>
        ) : null}
      </Block>
      <p className="text-meta text-muted">O que venceu ou está no prazo de aviso também aparece em “Hoje”.</p>
    </div>
  );
}

/** "Vencimentos" on Hoje: the first of what has expired or is inside its warning, one line each. Nothing without one. */
export function ExpiriesToday({ expiries }: { expiries: Expiry[] }) {
  if (expiries.length === 0) return null;
  return (
    <Block
      title="Vencimentos"
      action={
        <Link href={DATES} aria-label="Ver todos os vencimentos" className={button.tonal}>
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
