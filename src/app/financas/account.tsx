import Link from "next/link";
import { amountSize } from "@/components/amount-row";
import { Badge } from "@/components/badge";
import { Empty, Row, Rows } from "@/components/block";
import { button } from "@/components/button";
import { Figure, Figures, cameIn, fitted } from "@/components/figure";
import { Notice } from "@/components/notice";
import { Surface } from "@/components/surface";
import {
  type Account,
  type AccountRow,
  FORECAST,
  NO_INVOICES,
  PARTIAL,
  SOME_WITHOUT_TOTAL,
  accountFoot,
  accountHero,
  accountLink,
  accountParts,
  accountTitle,
  accountWords,
  invoiceRows,
  missingWords,
} from "@/lib/account";
import { formatMoney, monthRange, signedMoney } from "@/lib/finance";
import { listHref } from "@/lib/money-views";
import { AccountOpener } from "./account-sheet";

const Foreseen = () => <Badge look="forecast">{FORECAST}</Badge>;

/** `made`: what was received less what was bought in the month, where there is one. */
type Of = { account: Account; month: string; made: number | null };

/** The panel that "Resumo" opens with: what is left in the account in a month (`YYYY-MM`), or what is foreseen to leave it; and, under it, the statement that is missing. */
export function AccountHero(of: Of) {
  const { account, month } = of;
  const ahead = account.state === "ahead";
  const { label, value, words } = accountHero(account, month);
  const state = ahead ? <Foreseen /> : account.missing.length > 0 ? <Badge look="warning">{PARTIAL}</Badge> : undefined;
  return (
    <div className="flex flex-col gap-3">
      <AccountOpener
        on={ahead ? "forecast" : "panel"}
        {...sheetOf(of)}
        about={
          <div className="@container flex flex-col gap-2">
            <Figure as="heading" size="xl" label={label} state={state} value={formatMoney(value)} tone={ahead ? "text-forecast" : ""} />
            <p style={uncutSize(account, ahead ? "var(--text-meta)" : "var(--text-body)")} className={ahead ? "text-meta text-muted" : "leading-normal"}>
              {words}
            </p>
          </div>
        }
      />
      <Missing account={account} />
    </div>
  );
}

/** "Faturas do mês", at the side of a computer: the statements that are paid in the month, and the total of them. */
export function InvoicesBlock(of: Of) {
  const { account } = of;
  const rows = invoiceRows(account);
  return (
    <AccountOpener
      on="side"
      {...sheetOf(of)}
      about={
        <>
          <div className="flex min-h-control flex-wrap items-center justify-between gap-x-3">
            <h2>Faturas do mês</h2>
            {rows.length > 0 ? <span className="text-label whitespace-nowrap text-muted">{formatMoney(account.invoices_total)}</span> : null}
          </div>
          {rows.length === 0 ? (
            <Empty>{NO_INVOICES}</Empty>
          ) : (
            <Rows>
              {rows.map(({ key, name, under, total, words, coming }) => (
                <Row
                  key={key}
                  title={name}
                  meta={coming ? <span className="font-semibold text-forecast">{under}</span> : under}
                  trail={total === null ? <span className="text-meta text-muted">{words}</span> : <span className={`font-semibold whitespace-nowrap ${amountSize(formatMoney(total))}`}>{formatMoney(total)}</span>}
                />
              ))}
            </Rows>
          )}
          {account.invoices_without_total > 0 ? <p className="text-meta text-muted">{SOME_WITHOUT_TOTAL}</p> : null}
        </>
      }
    />
  );
}

/** The control and the sheet of "Sai da conta em …": what is paid in the month, beside what was bought in it. */
function sheetOf({ account, month, made }: Of) {
  const { state, today } = account;
  const title = accountTitle(state, month, today);
  return {
    label: accountLink(month, today),
    title:
      state === "ahead" ? (
        <>
          {title} <Foreseen />
        </>
      ) : (
        title
      ),
    children: (
      <>
        <AccountParts account={account} month={month} />
        {made === null ? null : (
          <section className="flex flex-col gap-2 pt-3">
            <h3>Pelas compras do mês</h3>
            <dl>
              <Figure size="m" label="Diferença" value={formatMoney(made)} />
            </dl>
            <p className="text-meta text-muted">Recebido menos gasto pelas compras do mês. Não é o que sobra na conta.</p>
          </section>
        )}
      </>
    ),
  };
}

/** Everything that is known of the account of a month, part by part. */
function AccountParts({ account, month }: { account: Account; month: string }) {
  const period = monthRange(month);
  const ahead = account.state === "ahead";
  const foot = accountFoot(account);
  return (
    <>
      <div className="@container flex flex-col gap-1.5">
        <Figure as="words" value={formatMoney(account.total)} tone={ahead ? "text-forecast" : ""} />
        <p style={uncutSize(account, "var(--text-meta)")} className="text-meta text-muted">
          {accountWords(account)}
        </p>
      </div>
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
      {foot ? (
        <Surface on="well" className="mt-2">
          <Figures
            size="m"
            figures={[
              { label: foot.income.label, value: signedMoney(foot.income.value), tone: cameIn(foot.income.value) },
              { label: foot.left.label, value: formatMoney(foot.left.value) },
            ]}
          />
        </Surface>
      ) : null}
    </>
  );
}

/** The statements that a month lacks, and the way to import one. */
function Missing({ account }: { account: Account }) {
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

/** The sentences have amounts, each in one line: with large text they stop growing where the longest would pass the edge. */
function uncutSize({ income_total, out_total, forecast }: Account, most: string) {
  const amounts = [income_total, out_total, forecast?.total ?? 0].map((value) => `${formatMoney(value)}.`);
  return fitted(amounts.reduce((a, b) => (b.length > a.length ? b : a)), most);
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
