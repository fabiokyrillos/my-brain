"use client";

import Link from "next/link";
import { useState } from "react";
import { launched } from "@/lib/bulk";
import { bareMoney, formatMoney, monthLabel, monthShort, roundAbove, shortAmount, signedMoney } from "@/lib/finance";
import { button, pill } from "./button";
import { Late } from "./block";
import { Fold } from "./disclosure";
import { LinkPending } from "./link-pending";

export type ChartMonth = {
  month: string;
  /** The month as this chart speaks of it: "março de 2031", or "março" when it stands for two years. */
  name: string;
  /** Where "Abrir" leads; `label`: when it says something else. None for a month that has nothing to open. */
  open?: { month: string; href: string; label?: string };
  /** Nothing in it, in a chart that is there to show it: a dashed mark on the baseline, and "nada" in the place of an amount. */
  empty?: boolean;
  /** After the day until when the records are complete. */
  partial?: boolean;
  /** After the current month: what is already launched for it. */
  ahead?: boolean;
};

type TableMonth = { month: string; name: string; values: number[]; items?: number };

export type ChartView = {
  /** Its pill, when there is more than one. */
  label: string;
  /** Two columns a month; or only one, drawn in ink, with no legend and no scale: the amount of the chosen month stands over it. */
  series: string[];
  /** What it draws may be below zero: a baseline, and the sign in every figure. */
  signed?: boolean;
  /** One per month: its amounts, how many transactions they are (a column of the table, for a view that has them), what they make (what was left, the difference between the years), if anything yet, and what they are of ("em 4 parcelas"). */
  columns: { values: number[]; items?: number; note?: string; result?: { label: string; text: string; missing?: boolean } }[];
  /** The last rows of the table. */
  totals: { label: string; values: number[]; items?: number }[];
  /** Months that are only in the table, before and after the ones that are drawn. */
  before?: TableMonth[];
  more?: TableMonth[];
};

const FILLS = ["bg-control", "bg-ink"];
const OUTLINES = ["border-control", "border-ink"];
const HEIGHT = "h-40";
/** The row of columns is a rem wider than its container. */
const OVER = "clamp(-1 * var(--in) * (100cqw + 1rem), -50%, (1 - var(--in)) * (100cqw + 1rem) - 100%)";
/** An amount of the table breaks only when the person's text is so large that two do not fit. */
const amount = "py-2 pl-2 whitespace-nowrap @max-[13rem]:whitespace-normal @max-[13rem]:wrap-anywhere";

/** "Quantos" has a column of its own but where the text is that large: there it stands under the month. */
const roomy = "@max-[13rem]:hidden";
const Items = ({ of }: { of?: number }) => (of ? <span className="block font-normal wrap-anywhere hyphens-auto text-muted @min-[13rem]:hidden">em {launched(of)}</span> : null);

/**
 * One or two columns a month, from zero, on one scale. Pressing them selects their month, whose figures stand in the card
 * under the plot; the same numbers are in the table. All the figures come ready from the server. `nothing`: the months
 * that have nothing, named in a line under the plot, which says what the dashed mark is.
 */
export function ColumnChart({ months, views, start = months.length - 1, nothing }: { months: ChartMonth[]; views: ChartView[]; start?: number; nothing?: string | null }) {
  const [at, setAt] = useState(start);
  const [which, setWhich] = useState(0);
  const view = views[which];
  const month = months[at];
  const column = view.columns[at];

  const all = view.columns.flatMap((c) => c.values);
  const [up, down] = [Math.max(0, ...all), Math.max(0, ...all.map((v) => -v))];
  // The line stands on the side that goes further, at a round value that no column passes.
  const line = up >= down ? roundAbove(up) : -roundAbove(down);
  const [top, bottom] = [line > 0 ? line : up, line < 0 ? -line : down];
  const height = top + bottom || 1;
  const zero = (bottom / height) * 100;

  const single = view.series.length === 1;
  const money = view.signed ? signedMoney : formatMoney;
  const partial = months.some((m) => m.partial);
  const ahead = months.some((m) => m.ahead);
  const empty = months.some((m) => m.empty);
  const counts = view.columns.some((c) => c.items !== undefined);
  const long = months.length > 12;
  const years = long || view.series.length === 1;
  // Six, twelve or all the months to a row, by the room there is for their names.
  const [few, some] = [Math.min(months.length, 6), Math.min(months.length, 12)];
  /** The figures of a row of the table: how many, when the view says it, and the amounts; or that there is nothing. */
  const cells = ({ values, items }: { values: number[]; items?: number }) =>
    items === 0 ? (
      <td colSpan={values.length + 1} className={`${amount} text-muted`}>nada</td>
    ) : (
      <>
        {counts ? <td className={`${amount} ${roomy}`}>{items}</td> : null}
        {values.map((v, k) => (
          <td key={k} className={amount}>{view.signed && v > 0 ? "+" : ""}{bareMoney(v)}</td>
        ))}
      </>
    );
  const row = (m: TableMonth) => (
    <tr key={m.month}>
      <th scope="row" className="py-2 pr-2 text-left font-normal">
        <span className="block first-letter:uppercase">{m.name}</span>
        <Items of={m.items} />
      </th>
      {cells(m)}
    </tr>
  );
  const rows = { "--few": few, "--some": some, "--all": months.length } as React.CSSProperties;

  return (
    <div className="@container flex flex-col gap-3">
      {views.length > 1 ? (
        <div role="group" aria-label="O que mostrar" className="flex flex-wrap gap-2">
          {views.map((v, i) => (
            <button key={v.label} type="button" aria-pressed={i === which} onClick={() => setWhich(i)} className={`${pill(i === which)} cursor-pointer`}>
              {v.label}
            </button>
          ))}
        </div>
      ) : null}

      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-meta text-muted empty:hidden">
        {single ? null : view.series.map((name, i) => (
          <Key key={name} look={FILLS[i]}>{name}</Key>
        ))}
        {down > 0 ? <Key look="bg-danger">Abaixo de zero</Key> : null}
        {partial ? <Key look="border-[1.5px] border-dashed border-ink">Registros incompletos</Key> : null}
        {ahead ? <Key look="border-[1.5px] border-ink">Já lançado, por vir</Key> : null}
        {empty && !nothing ? <Key look="h-0! rounded-none! border-t-2 border-dashed border-warning">Mês sem nada</Key> : null}
      </ul>

      <div className="relative -mx-2">
        {line !== 0 && !single ? (
          <span aria-hidden className={`pointer-events-none absolute left-2 z-1 text-nav leading-4 text-muted ${line > 0 ? "top-0" : "top-40"}`}>
            {shortAmount(line)}
          </span>
        ) : null}
        <div
          role="group"
          aria-label={`${view.series.join(" e ")} por mês`}
          style={rows}
          className="grid grid-cols-[repeat(var(--few),minmax(0,1fr))] gap-y-3 @min-[16rem]:grid-cols-[repeat(var(--some),minmax(0,1fr))] @min-[34rem]:grid-cols-[repeat(var(--all),minmax(0,1fr))]"
        >
          {months.map((m, i) => {
            const { values, note, result } = view.columns[i];
            const name = [...(m.empty ? ["nada"] : view.series.map((s, k) => `${s.toLowerCase()} ${money(values[k])}`)), note ?? "", result ? `${result.label.toLowerCase()} ${result.text}` : "", m.partial ? "registros incompletos" : "", m.ahead ? "já lançado, por vir" : ""];
            return (
              <button
                key={m.month}
                type="button"
                aria-pressed={i === at}
                aria-label={`${m.name[0].toUpperCase()}${m.name.slice(1)}: ${name.filter(Boolean).join(", ")}`}
                onClick={() => setAt(i)}
                onFocus={single ? () => setAt(i) : undefined}
                className={`relative flex min-w-0 cursor-pointer flex-col rounded-field pb-1 aria-pressed:bg-white ${single ? "pt-7" : line < 0 ? "" : "pt-4"}`}
              >
                {single && i === at ? (
                  // Centred on its column, and against the edge of the row when it would pass it: `--in` is how far along the row the column is.
                  <span
                    aria-hidden
                    style={{ "--in-few": ((i % few) + 0.5) / few, "--in-some": ((i % some) + 0.5) / some, "--in-all": (i + 0.5) / months.length, translate: OVER } as React.CSSProperties}
                    className="absolute top-1 left-1/2 z-1 text-[min(0.875rem,8cqw)] leading-5 font-bold whitespace-nowrap [--in:var(--in-few)] @min-[16rem]:[--in:var(--in-some)] @min-[34rem]:[--in:var(--in-all)]"
                  >
                    {m.empty ? "nada" : money(values[0])}
                  </span>
                ) : null}
                <span className={`relative block w-full ${HEIGHT}`}>
                  {line !== 0 && !single ? <span className={`absolute inset-x-0 border-t border-dashed border-line ${line > 0 ? "top-0" : "bottom-0"}`} /> : null}
                  <span className="absolute inset-0 flex justify-center gap-0.5 px-0.5">
                    {values.map((v, k) => (
                      <span key={k} className={`relative h-full min-w-0 flex-1 ${single ? "max-w-7" : long ? "max-w-[9px]" : months.length > 6 ? "max-w-[9px] @min-[27rem]:max-w-[14px]" : "max-w-[14px]"}`}>
                        <Bar value={v} of={height} zero={zero} index={single ? 1 : k} outline={m.ahead ? "solid" : m.partial ? "dashed" : null} />
                      </span>
                    ))}
                  </span>
                  {m.empty ? <span className="absolute left-1/2 w-[min(1.25rem,70%)] -translate-x-1/2 translate-y-1/2 border-t-2 border-dashed border-warning" style={{ bottom: `${zero}%` }} /> : null}
                  {view.signed || down > 0 ? <span className="absolute inset-x-0 h-[1.5px] translate-y-1/2 bg-ink" style={{ bottom: `${zero}%` }} /> : null}
                </span>
                <span className={`mt-1 self-center text-[min(0.75rem,9cqw)] leading-[1.17] tracking-tight whitespace-nowrap ${line < 0 ? "pt-3" : ""} ${i === at ? "font-extrabold" : ""} ${m.empty ? "text-warning" : i === at ? "" : "text-muted"}`}>{monthShort(m.month)}</span>
                {years ? (
                  <span className="h-[1lh] self-center text-[min(0.75rem,9cqw)] leading-[1.17] tracking-tight whitespace-nowrap text-muted">{i === 0 || m.month.endsWith("-01") ? m.month.slice(0, 4) : ""}</span>
                ) : null}
              </button>
            );
          })}
        </div>
      </div>

      {nothing ? (
        <p className="flex items-baseline gap-2 text-label text-warning">
          <span aria-hidden className="w-5 shrink-0 -translate-y-1 border-t-2 border-dashed border-warning" />
          {nothing}
        </p>
      ) : null}

      <div className="flex max-w-md flex-col gap-1 rounded-card bg-white p-3">
        <p className="font-bold first-letter:uppercase">{month.name}</p>
        <dl className="flex flex-col gap-1 text-[min(1rem,9cqw)]">
          {view.series.map((name, i) => (
            <div key={name} className="flex flex-wrap items-center justify-between gap-x-3">
              <dt className={single ? "sr-only" : "flex items-center gap-2 text-muted"}>
                <span aria-hidden className={`size-2.5 rounded-[3px] ${FILLS[i]}`} />
                {name}
              </dt>
              <dd className="font-bold whitespace-nowrap">{month.empty ? `Nada ${name.toLowerCase()}` : money(column.values[i])}</dd>
            </div>
          ))}
          {column.result ? (
            <div className="flex flex-wrap items-center justify-between gap-x-3">
              <dt>{column.result.missing ? <Late>{column.result.label}</Late> : <span className="text-muted">{column.result.label}</span>}</dt>
              <dd className={`font-bold ${column.result.missing ? "text-danger" : ""}`}>{column.result.text}</dd>
            </div>
          ) : null}
        </dl>
        {column.note ? <p className="text-meta text-muted">{column.note}</p> : null}
        {month.partial ? <p className="text-meta text-muted">Registros incompletos neste mês.</p> : null}
        {month.ahead ? <p className="text-meta text-muted">Já lançado, por vir.</p> : null}
        {month.open ? (
          <Link href={month.open.href} className={`${button.text} relative self-start`}>
            {month.open.label ?? `Abrir ${monthLabel(month.open.month)}`}
            <LinkPending />
          </Link>
        ) : null}
      </div>

      <Fold label="Ver os números em tabela">
        <table className="w-full text-right text-meta tabular-nums">
          <caption className="pb-1 text-left text-muted">Em reais{views.length > 1 ? `, ${view.label.toLowerCase()}` : ""}</caption>
          <thead>
            <tr className="border-b border-line">
              <th scope="col" className="py-2 pr-2 text-left font-bold">Mês</th>
              {counts ? <th scope="col" className={`py-2 pl-2 font-bold ${roomy}`}>Quantos</th> : null}
              {view.series.map((name) => (
                <th key={name} scope="col" className="py-2 pl-2 font-bold wrap-anywhere">{name}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {view.before?.map(row)}
            {months.map((m, i) => (
              <tr key={m.month}>
                <th scope="row" className="py-2 pr-2 text-left font-normal">
                  <span className="block first-letter:uppercase">{m.name}</span>
                  <Items of={view.columns[i].items} />
                  {m.partial ? <span className="block text-muted">incompleto</span> : null}
                  {m.ahead ? <span className="block text-muted">por vir</span> : null}
                </th>
                {cells(view.columns[i])}
              </tr>
            ))}
            {view.more?.map(row)}
          </tbody>
          <tfoot>
            {view.totals.map((row, i) => (
              <tr key={row.label} className={`${i === 0 ? "border-t-2 border-ink" : "border-t border-line"} font-bold`}>
                <th scope="row" className="py-2 pr-2 text-left">
                  {row.label}
                  <Items of={row.items} />
                </th>
                {cells(row)}
              </tr>
            ))}
          </tfoot>
        </table>
      </Fold>
    </div>
  );
}

const Key = ({ look, children }: { look: string; children: React.ReactNode }) => (
  <li className="flex items-center gap-1.5">
    <span aria-hidden className={`size-2.5 rounded-[3px] ${look}`} />
    {children}
  </li>
);

/** One column, from the zero of the scale up, or down in `danger`. An incomplete month is a dashed outline, one still to come a whole one. */
function Bar({ value, of, zero, index, outline }: { value: number; of: number; zero: number; index: number; outline: "solid" | "dashed" | null }) {
  if (value === 0) return null;
  const below = value < 0;
  const look = outline ? `border-[1.5px] ${outline === "dashed" ? "border-dashed" : ""} ${below ? "border-danger" : OUTLINES[index]}` : below ? "bg-danger" : FILLS[index];
  return (
    <span
      className={`absolute inset-x-0 min-h-0.5 ${below ? "rounded-b-[4px]" : "rounded-t-[4px]"} ${look}`}
      style={{ height: `${(Math.abs(value) / of) * 100}%`, ...(below ? { top: `${100 - zero}%` } : { bottom: `${zero}%` }) }}
    />
  );
}
