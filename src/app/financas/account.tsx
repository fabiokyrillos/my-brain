import Link from "next/link";
import { amountSize } from "@/components/amount-row";
import { Badge } from "@/components/badge";
import { Block, Row, Rows } from "@/components/block";
import { button } from "@/components/button";
import { Figure, Figures, fitted } from "@/components/figure";
import { Icon } from "@/components/icons";
import { Notice } from "@/components/notice";
import { Surface } from "@/components/surface";
import { type Account, type AccountRow, FORECAST, NOT_READ, accountFoot, accountParts, accountTitle, accountWords, missingWords } from "@/lib/account";
import { formatMoney, monthRange, periodState, signedMoney } from "@/lib/finance";
import { houseToday } from "@/lib/house";
import { listHref } from "@/lib/money-views";

/** "Sai da conta em …": what is paid in a month (`YYYY-MM`), beside what was bought in it. `account`: null when it could not be read. */
export function AccountBlock({ account, month }: { account: Account | null; month: string }) {
  const period = monthRange(month);
  // Without an answer, the month that the database would call the current one.
  const today = account?.today ?? houseToday();
  const state = account?.state ?? periodState(period, today);
  const title = accountTitle(state, month, today);
  const mark = <Badge look="forecast">{FORECAST}</Badge>;
  if (!account) {
    return (
      <Block on="card" title={title}>
        <Notice kind="danger">{NOT_READ}</Notice>
      </Block>
    );
  }
  const total = formatMoney(account.total);
  const missing = missingWords(account.missing);
  const foot = accountFoot(account);
  return (
    <Block title={title} count={state === "ahead" ? mark : undefined} on={state === "ahead" ? "forecast" : "card"}>
      <div className="@container flex flex-col gap-1.5">
        <Figure as="words" value={total} tone={state === "ahead" ? "text-forecast" : ""} />
        <p style={sentenceSize(account)} className="text-meta text-muted">
          {accountWords(account)}
        </p>
      </div>
      {missing ? (
        <Notice
          kind="warning"
          action={
            <Link href="/financas/importar" className={`${button.text} py-3`}>
              Importar fatura
            </Link>
          }
        >
          {missing}
        </Notice>
      ) : null}
      {accountParts(account).map((part) => (
        <Surface key={part.title} {...(part.marked && state !== "ahead" ? ({ on: "forecast", room: "mt-2 px-3 pt-3 pb-1" } as const) : ({ on: "ground", room: "pt-2" } as const))}>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h3>{part.title}</h3>
            {part.marked ? mark : null}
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
              { label: foot.income.label, value: signedMoney(foot.income.value), tone: "text-positive" },
              { label: foot.left.label, value: formatMoney(foot.left.value) },
            ]}
          />
        </Surface>
      ) : null}
    </Block>
  );
}

/** The sentence of the current month has two amounts, each in one line: with large text it stops growing where the longer would pass the edge. */
function sentenceSize({ state, forecast, out_total }: Account) {
  if (state !== "current" || !forecast) return undefined;
  const [certain, foreseen] = [formatMoney(out_total), formatMoney(forecast.total)];
  return fitted(certain.length > foreseen.length ? certain : foreseen, 0.8125);
}

/** One line; `light`: what is only foreseen. One that has an `href` leads to "Lançamentos", and an arrow says so. */
function Line({ row: { name, under, total, words }, light, href }: { row: AccountRow; light: boolean; href?: string }) {
  const amount = total === null ? null : formatMoney(total);
  return (
    <Row
      title={name}
      meta={under}
      quiet={light}
      href={href}
      trail={
        <span className="flex items-center gap-1">
          {amount === null ? <span className="max-w-[50vw] text-meta text-muted">{words}</span> : <span className={`whitespace-nowrap ${amountSize(amount)} ${light ? "text-forecast" : "font-semibold"}`}>{amount}</span>}
          {href ? <Icon name="right" size={18} className="shrink-0 text-muted" /> : null}
        </span>
      }
    />
  );
}
