import Link from "next/link";
import { AmountRow, amountSize } from "@/components/amount-row";
import { Badge } from "@/components/badge";
import { Row, Rows } from "@/components/block";
import { button } from "@/components/button";
import { Figure, cameIn, fitted } from "@/components/figure";
import { RowFold } from "@/components/fold";
import { Meter } from "@/components/meter";
import { Notice } from "@/components/notice";
import { Part } from "@/components/part";
import { Surface } from "@/components/surface";
import { Unread } from "@/components/unread";
import {
  type Account,
  type AccountRow,
  type Hero,
  type Verdict,
  FORECAST,
  IN_PARTS,
  NO_USUAL,
  PARTIAL,
  accountHero,
  accountLink,
  accountName,
  accountParts,
  accountWords,
  certainLeft,
  missingWords,
  usualWords,
  verdictHero,
} from "@/lib/account";
import { NO_PAYER, type TotalRow, formatMoney, monthRange, payersWords, signedMoney } from "@/lib/finance";
import { listHref } from "@/lib/money-views";
import { counted } from "@/lib/text";
import { AccountPanel } from "./account-sheet";
import { type Completeness, CompleteRow } from "./complete-until";

const Foreseen = () => <Badge look="forecast">{FORECAST}</Badge>;

/** What the sheet has beside the account: who paid (`paid`), what was received less what was bought (`made`), where there is one, with the `lines` that say more of what was bought, and until when the records are complete, null when that could not be read. */
type Beside = { paid: Promise<TotalRow[]>; made: number | null; lines: string[]; complete: Completeness | null };
/** `verdict`: null when it could not be read. */
type Of = { account: Account; verdict: Verdict | null; month: string };

/** The one answer that "Resumo" opens with: what is left in the account in a month (`YYYY-MM`), or what is foreseen to leave it, and what comes in beside what leaves, on one scale. All of it opens the sheet with the rest. */
export function AccountHero({ beside, ...of }: Of & { beside: Beside }) {
  const { account, verdict, month } = of;
  const hero = verdict ? verdictHero(account, verdict, month) : accountHero(account, month);
  const partial = account.missing.length > 0;
  const amount = formatMoney(hero.value);
  const longest = hero.bars.map((b) => formatMoney(b.value)).reduce((a, b) => (b.length > a.length ? b : a));
  return (
    <AccountPanel
      label={accountLink(month, account.today)}
      title={
        <>
          {accountName(month, account.today)} {account.state === "ahead" ? <Foreseen /> : hero.tag ? <Badge look={hero.tag.bad ? "alarm" : "strong"}>{hero.tag.text}</Badge> : null}
        </>
      }
      about={
        <>
          <h2 className="sr-only">{[`${hero.label}: ${amount}`, partial ? PARTIAL : null].filter(Boolean).join(", ")}</h2>
          <p aria-hidden className="flex flex-wrap items-center gap-x-2 gap-y-1 text-muted">
            {hero.what}
            {partial ? <Badge look="warning">{PARTIAL}</Badge> : null}
          </p>
          <p aria-hidden style={fitted(amount, "2.5rem")} className={`font-display leading-[1.2] font-extrabold whitespace-nowrap ${hero.good === null ? "" : hero.good ? "text-on-night-positive" : "text-on-night-danger"}`}>
            {amount}
          </p>
          {/* The bars are of one length: the names and the amounts have a column each. With large text the amount goes under. */}
          <ul className="mt-2 grid grid-cols-[auto_minmax(3rem,1fr)_auto] items-center gap-x-2.5 gap-y-1.5 text-label">
            {hero.bars.map((bar) => (
              <li key={bar.name} className="col-span-3 grid grid-cols-subgrid items-center">
                <span className="sr-only">{bar.said}</span>
                <span aria-hidden className="font-normal text-muted">
                  {bar.name}
                </span>
                <Meter hero pieces={bar.pieces} />
                <span aria-hidden style={{ fontSize: `min(var(--text-label), 52cqw / ${(longest.length * 0.6).toFixed(2)})` }} className="text-right font-bold whitespace-nowrap">
                  {formatMoney(bar.value)}
                </span>
              </li>
            ))}
          </ul>
        </>
      }
    >
      <ComesIn {...of} paid={beside.paid} usual={hero.usual} />
      <Leaves {...of} />
      {beside.made === null && beside.lines.length === 0 ? null : (
        <section className="flex flex-col gap-2 pt-3">
          <h3>Pelas compras do mês</h3>
          {beside.made === null ? null : (
            <>
              <dl>
                <Figure size="m" label="Diferença" value={formatMoney(beside.made)} />
              </dl>
              <p className="text-meta text-muted">Recebido menos gasto pelas compras do mês. Não é o que sobra na conta.</p>
            </>
          )}
          {beside.lines.map((line) => (
            <p key={line} className="text-meta text-muted">
              {line}
            </p>
          ))}
        </section>
      )}
      {beside.complete ? (
        <div className="pt-3">
          <Rows>
            <CompleteRow {...beside.complete} />
          </Rows>
        </div>
      ) : null}
    </AccountPanel>
  );
}

/** What came in, with who paid it, and what is still to: of a month to come, what is launched for it and what a usual income would leave (`usual`). */
function ComesIn({ account, verdict, month, paid, usual }: Of & { paid: Promise<TotalRow[]>; usual: Hero["usual"] }) {
  const { state } = account;
  const about = verdict && state !== "past" ? (usualWords(verdict) ?? NO_USUAL) : null;
  const came = signedMoney(account.income_total);
  const name = state === "current" ? IN_PARTS[0] : "Entrou no mês";
  const plain = <Amount title={name} amount={came} tone={cameIn(account.income_total)} />;
  const [coming, launched] = [verdict?.income_to_come ?? 0, verdict?.income_later ?? 0];
  if (state === "ahead" && launched === 0 && !usual && !about) return null;
  return (
    <section>
      <h3>O que entra</h3>
      {state === "ahead" ? (
        launched > 0 ? <Rows><Amount title="Já lançado" amount={signedMoney(launched)} tone="text-forecast" /></Rows> : null
      ) : (
        <Part
          what="Não consegui somar quem pagou agora."
          failed={
            <>
              <Rows>{plain}</Rows>
              <Unread quiet>Não consegui somar quem pagou agora.</Unread>
            </>
          }
          waiting={<Rows>{plain}</Rows>}
          read={paid}
        >
          {(rows) => (rows.length === 0 ? <Rows>{plain}</Rows> : <Payers name={name} rows={rows} month={month} received={account.income_total} />)}
        </Part>
      )}
      {state === "current" && coming > 0 ? (
        <Rows>
          <Amount title={IN_PARTS[1]} amount={formatMoney(coming)} tone="text-forecast" />
        </Rows>
      ) : null}
      {usual ? <p className="pt-1 text-meta font-semibold text-forecast">{usual}</p> : null}
      {about ? <p className="pt-1 text-meta text-muted">{about}</p> : null}
    </section>
  );
}

const Amount = ({ title, amount, tone }: { title: string; amount: string; tone: string }) => <Row title={title} trail={<span className={`font-semibold whitespace-nowrap ${amountSize(amount)} ${tone}`}>{amount}</span>} />;

/** All that came in, in one line, which opens in place who paid it. */
const Payers = ({ name, rows, month, received }: { name: string; rows: TotalRow[]; month: string; received: number }) => (
  <RowFold title={name} of={payersWords(rows)} amount={signedMoney(received)} tone={cameIn(received)}>
    <ul>
      {rows.map((p) => (
        <AmountRow
          key={p.label}
          name={p.label || NO_PAYER}
          href={listHref(monthRange(month), { kind: "income", payer: p.label })}
          amount={signedMoney(p.total)}
          tone={cameIn(p.total)}
          value={p.total}
          whole={received}
          under={counted(p.items, "recebimento", "recebimentos")}
        />
      ))}
    </ul>
  </RowFold>
);

/** Everything that is known of what leaves the account in a month, part by part, and what is left with what is certain. */
function Leaves({ account, verdict, month }: Of) {
  const period = monthRange(month);
  const ahead = account.state === "ahead";
  const left = certainLeft(account, verdict);
  return (
    <>
      <section className="@container flex flex-col gap-1.5 pt-3">
        <h3>O que sai</h3>
        <Figure as="words" value={formatMoney(account.total)} tone={ahead ? "text-forecast" : ""} />
        <p style={fitted([account.income_total, account.out_total, account.forecast?.total ?? 0].map((v) => `${formatMoney(v)}.`).reduce((a, b) => (b.length > a.length ? b : a)), "var(--text-meta)")} className="text-meta text-muted">
          {accountWords(account)}
        </p>
      </section>
      <Missing account={account} />
      {accountParts(account).map((part) => (
        <Surface key={part.title} {...(part.marked && !ahead ? ({ on: "forecast", room: "mt-2 px-3 pt-3 pb-1" } as const) : ({ on: "ground", room: "pt-2" } as const))}>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h3>{part.title}</h3>
            {part.marked ? <Foreseen /> : null}
          </div>
          <Rows>
            {part.rows.map((r) => (
              <Line key={r.key} row={r} light={part.forecast} href={r.method && listHref(period, { kind: "expense", method: r.method })} />
            ))}
          </Rows>
          {part.note ? <p className="pt-1 text-meta text-muted">{part.note}</p> : null}
        </Surface>
      ))}
      {left ? (
        <Surface on="well" as="dl" className="mt-2">
          <Figure size="m" label={left.label} value={formatMoney(left.value)} />
        </Surface>
      ) : null}
    </>
  );
}

/** The statements that a month lacks, and the way to import one. */
export function Missing({ account }: { account: Account }) {
  const missing = missingWords(account.missing);
  return missing ? (
    <Notice
      kind="warning"
      action={
        <Link href="/financas/importar" className={`${button.tonal} py-3`}>
          Importar fatura
        </Link>
      }
    >
      {missing}
    </Notice>
  ) : null;
}

/** One line; `light`: what is only foreseen. One that has an `href` leads to "Lançamentos". */
function Line({ row: { name, under, total, words }, light, href }: { row: AccountRow; light: boolean; href?: string }) {
  const amount = total === null ? null : formatMoney(total);
  return (
    <Row
      title={name}
      meta={under}
      quiet={light}
      href={href}
      trail={
        amount === null ? <span className="block max-w-[50vw] text-meta text-muted">{words}</span> : <span className={`whitespace-nowrap ${amountSize(amount)} ${light ? "text-forecast" : "font-semibold"}`}>{amount}</span>
      }
    />
  );
}
