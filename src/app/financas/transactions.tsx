import { memo } from "react";
import { Badge } from "@/components/badge";
import { DayMonth, Row, Rows } from "@/components/block";
import { type Edit, EditDialog } from "@/components/edit-dialog";
import { type Sort, SortHead } from "@/components/sort-head";
import { TickButton } from "@/components/tick";
import { type DayTotals, type Transaction, formatMoney, methodLabel, signedMoney } from "@/lib/finance";
import { byDay, daySays, dayWords } from "@/lib/list-days";
import type { SortedBy } from "@/lib/money-views";
import { shortDay } from "@/lib/time";

/** The id of the control that enters and leaves the selection. */
export const SELECT = "selecionar";

/** `edit`: the dialog that the line opens; a line that is there to be chosen has none. */
export type Line = Transaction & { edit?: Edit & { name: string; look: "line" } };
/** For a list to choose from: which are chosen, and what a press does. */
export type Choice = { chosen: ReadonlySet<string>; toggle: (id: string) => void };

/** Who paid an income; an expense has nobody. */
const payerOf = (t: Transaction) => (t.kind === "income" ? t.counterparty?.trim() || null : null);
const amountOf = (t: Transaction) => (t.kind === "income" ? signedMoney(t.amount) : formatMoney(t.amount));
const tone = (t: Transaction) => (t.kind === "income" ? "text-positive" : "");

/** What is said of it under its name; an instalment has a mark of its own on a phone. */
const about = (t: Transaction) => [t.category, t.subcategory, payerOf(t) && `de ${payerOf(t)}`, t.payment_method && methodLabel(t.payment_method)];
const Amount = ({ t }: { t: Transaction }) => <span className={`fit-body/6 font-semibold whitespace-nowrap ${tone(t)}`}>{amountOf(t)}</span>;

const cell = "py-1 pr-4 first:pl-2 last:pr-2";
const HEADS: Record<string, string> = { Data: "w-[12%]", Descrição: "", Categoria: "w-[21%]", Forma: "w-[15%]", Parcela: "w-[11%]", Valor: "w-[16%] text-right" };

type LineProps = { t: Line; year?: string; later: boolean; on?: boolean; toggle?: (id: string) => void };

/** The ring of a line: the whole line answers to its press. */
const Ring = ({ t, on, toggle }: { t: Line; on: boolean; toggle: (id: string) => void }) => (
  <TickButton wide title={t.description} name={`Escolher: ${t.description}, ${amountOf(t)}`} checked={on} onPress={() => toggle(t.id)} />
);

// Where a page of a computer is narrow, and to choose from. Five hundred lines may be on the page: a press draws only its own again.
const PhoneLine = memo(function PhoneLine({ t, year, later, on = false, toggle }: LineProps) {
  return (
    <Row
      lead={toggle ? <Ring t={t} on={on} toggle={toggle} /> : <DayMonth date={t.occurred_on} />}
      title={t.description}
      meta={[toggle && shortDay(t.occurred_on, year), later && "por vir", ...about(t), t.installment].filter(Boolean).join(" · ")}
      trail={<Amount t={t} />}
      edit={t.edit}
    />
  );
});

/** A row of the list of a phone; `dated`: no heading says its day, which then comes first. */
function DayRow({ t, year, later, dated }: { t: Line; year?: string; later: boolean; dated: boolean }) {
  const said = [dated && shortDay(t.occurred_on, year), later && "por vir", ...about(t)].filter(Boolean).join(" · ");
  // With its date the line is longer than a phone: cut in one line, as the description is, and whole for a screen reader and for large text.
  const words = dated ? <span className="block min-w-0 @min-[18rem]/page:truncate">{said}</span> : said;
  return (
    <Row
      alike
      title={t.description}
      meta={
        t.installment ? (
          <span className={`flex items-center gap-x-2 ${dated ? "@max-[18rem]/page:flex-wrap" : "flex-wrap"}`}>
            {words}
            <span className="-my-0.75 inline-flex shrink-0">
              <Badge>{t.installment}</Badge>
            </span>
          </span>
        ) : (
          words
        )
      }
      trail={<Amount t={t} />}
      edit={t.edit}
    />
  );
}

/** The name of a day over its rows, which stays under the top bar while they pass, and all that was spent and received in it. */
function DayHead({ day, today, totals }: { day: string; today: string; totals?: DayTotals }) {
  const { spent, received } = totals ? daySays(totals) : { spent: null, received: null };
  return (
    <h3 data-day className="sticky top-[calc(var(--top)+var(--safe-top))] z-over -mx-(--gutter) flex min-h-9 flex-wrap items-center justify-between gap-x-3 border-b border-transparent bg-paper px-(--gutter) pt-1.5 pb-1 text-label text-muted data-stuck:border-line">
      <span>{dayWords(day, today)}</span>
      {spent || received ? (
        <span className="ml-auto text-right">
          {spent ? (
            <span className="whitespace-nowrap">
              <span className="sr-only">, gasto </span>
              {spent}
            </span>
          ) : null}
          {spent && received ? <span aria-hidden> · </span> : null}
          {received ? (
            <span className="whitespace-nowrap text-positive">
              <span className="sr-only">, recebido </span>
              {received}
            </span>
          ) : null}
        </span>
      ) : null}
    </h3>
  );
}

/** What a list by day needs beside its rows. `totals`: what `finance_days` said; null when it could not be read, and then a day has only its name. */
export type Days = { today: string; totals: DayTotals[] | null };

/** The list of a phone: by day, or, in an order that is not of dates, one list with the date in each row. */
function PhoneList({ rows, year, later, days }: { rows: Line[]; year?: string; later: boolean; days: Days | null }) {
  const lines = (some: Line[]) => <Rows>{some.map((t) => <DayRow key={t.id} t={t} year={year} later={later} dated={!days} />)}</Rows>;
  if (!days) return lines(rows);
  return byDay(rows).map(({ day, rows: some }) => (
    <div key={day}>
      <DayHead day={day} today={days.today} totals={days.totals?.find((d) => d.day === day)} />
      {lines(some)}
    </div>
  ));
}

const TableLine = memo(function TableLine({ t, year, later, on = false, toggle }: LineProps) {
  const payer = payerOf(t);
  const title = <span className="block truncate font-semibold">{t.description}</span>;
  return (
    <tr className="answers relative h-9 focus-within:bg-sunken hover:bg-sunken">
      {toggle ? (
        <td className="w-13 pl-1">
          <Ring t={t} on={on} toggle={toggle} />
        </td>
      ) : null}
      <td className={`${cell} whitespace-nowrap text-muted`}>{shortDay(t.occurred_on, year)}</td>
      <td className={cell}>
        <span className="flex items-baseline gap-2 *:first:min-w-0">
          {t.edit ? <EditDialog {...t.edit}>{title}</EditDialog> : title}
          {later ? <span className="shrink-0 text-meta text-muted">por vir</span> : null}
        </span>
        {payer ? <span className="block truncate text-meta text-muted">de {payer}</span> : null}
      </td>
      <td className={cell}>
        {/* Side by side where both fit. */}
        <span className="flex flex-wrap items-baseline gap-x-2">
          <span className="max-w-full truncate">{t.category}</span>
          {t.subcategory ? <span className="text-meta wrap-anywhere text-muted">{t.subcategory}</span> : null}
        </span>
      </td>
      <td className={`${cell} truncate`}>{methodLabel(t.payment_method)}</td>
      <td className={`${cell} truncate text-muted`}>{t.installment}</td>
      <td className={`${cell} text-right font-semibold whitespace-nowrap tabular-nums ${tone(t)}`}>{amountOf(t)}</td>
    </tr>
  );
});

/**
 * Transactions: rows on a phone, a table on a computer. A line opens its dialog, or, with `choice`, is chosen or let go.
 * `later`: they are still to come, and say so. `year`: the one that a date need not name, when the period has more than one.
 * `sorts`: the heads that put the table in another order; without it they are only words. `days`: a phone has them by day.
 */
export function Transactions({ rows, year, later = false, choice, sorts, days = null }: { rows: Line[]; year?: string; later?: boolean; choice?: Choice; days?: Days | null; sorts?: Record<SortedBy, Sort> }) {
  const lines = (Look: typeof PhoneLine) => rows.map((t) => <Look key={t.id} t={t} year={year} later={later} on={choice?.chosen.has(t.id)} toggle={choice?.toggle} />);
  return (
    <>
      <div className={`wide:hidden ${choice ? "" : "phone:hidden"}`}>
        <Rows>{lines(PhoneLine)}</Rows>
      </div>
      {choice ? null : (
        <div className="desk:hidden">
          <PhoneList rows={rows} year={year} later={later} days={days} />
        </div>
      )}
      <table className="w-full table-fixed text-left narrow:hidden">
        <thead>
          <tr className="border-b border-line">
            {choice ? (
              <th scope="col" className="w-13">
                <span className="sr-only">Escolher</span>
              </th>
            ) : null}
            {Object.entries(HEADS).map(([name, look]) => {
              const head = `${cell} text-label text-muted ${look}`;
              const sort = sorts?.[name as SortedBy];
              return sort ? (
                <SortHead key={name} label={name} {...sort} end={name === "Valor"} className={head} />
              ) : (
                <th key={name} scope="col" className={head}>
                  {name}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">{lines(TableLine)}</tbody>
      </table>
    </>
  );
}
