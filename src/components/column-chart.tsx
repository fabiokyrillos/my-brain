"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { launched } from "@/lib/bulk";
import { columnPath, columnsOf, isNamed, monthAt, placeOf, runsOf, scaleOf } from "@/lib/chart";
import { bareMoney, formatMoney, monthLabel, monthShort, shortAmount, signedMoney } from "@/lib/finance";
import { button, pill } from "./button";
import { Late } from "./block";
import { Fold } from "./fold";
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
  /** Two columns a month; or only one, drawn in ink. */
  series: string[];
  /** The first series is what the second is read against: a line over its columns. */
  line?: boolean;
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

const HEIGHT = 160;
/** The width that is drawn until the browser has said the real one: until then the drawing is stretched to fit. */
const GUESS = 300;
/** How far a finger goes before it is reading the months, and not pressing one or moving the page. */
const SLOP = 6;

/** The colours of the first and of the second series. */
const FILLS = ["fill-compare", "fill-night"];
const STROKES = ["stroke-compare", "stroke-night"];
const SWATCHES = ["bg-compare", "bg-night"];
const DASHED = "edge border-dashed";

/** Of so many months, one name of each how many, by the room of the chart: with the least, with some, with more. */
const NAMED = { few: [1, 1, 1], some: [3, 2, 1], many: [6, 3, 2] };
const HIDDEN = {
  few: ["", "", ""],
  some: ["@max-[12rem]:invisible", "@min-[12rem]:@max-[20rem]:invisible", ""],
  many: ["@max-[12rem]:invisible", "@min-[12rem]:@max-[26rem]:invisible", "@min-[26rem]:@max-[44rem]:invisible"],
};
/** An amount of the table breaks only when the person's text is so large that two do not fit. */
const amount = "py-2 pl-2 whitespace-nowrap @max-[13rem]:whitespace-normal @max-[13rem]:wrap-anywhere";

/** "Quantos" has a column of its own but where the text is that large: there it stands under the month. */
const roomy = "@max-[13rem]:hidden";
const Items = ({ of }: { of?: number }) => (of ? <span className="block font-normal wrap-anywhere hyphens-auto text-muted @min-[13rem]:hidden">em {launched(of)}</span> : null);

/**
 * A month after the other, as one or two columns from zero, or as a column and a line (`line`), on one scale with its
 * figures at the left. One month is chosen: its figures stand over the plot. A finger that goes along the plot reads month
 * by month, as do the arrow keys; the mouse shows the month it is over, and a press keeps it. The same numbers are in the
 * table. All the figures come ready from the server. `nothing`: the months that have nothing, named in a line under the
 * plot, which says what the dashed mark is. `coming`: every month is still to come, as the words over the chart say.
 */
export function ColumnChart({ months, views, start = months.length - 1, nothing, coming = false }: { months: ChartMonth[]; views: ChartView[]; start?: number; nothing?: string | null; coming?: boolean }) {
  const [kept, setKept] = useState(start);
  /** The month under the mouse, until it leaves. */
  const [over, setOver] = useState<number | null>(null);
  const [which, setWhich] = useState(0);
  const [width, setWidth] = useState(GUESS);
  const plot = useRef<HTMLDivElement>(null);
  const down = useRef<number | null>(null);
  const hatch = useId();
  useEffect(() => {
    const size = new ResizeObserver(([{ contentRect }]) => {
      if (contentRect.width > 0) setWidth(contentRect.width);
    });
    if (plot.current) size.observe(plot.current);
    return () => size.disconnect();
  }, []);

  const at = over ?? kept;
  const view = views[which];
  const month = months[at];
  const column = view.columns[at];
  const last = months.length - 1;

  const lines = scaleOf(view.columns.flatMap((c) => c.values));
  const y = (value: number) => placeOf(value, lines, HEIGHT);
  const zero = y(0);
  /** The series that are columns, by their place; with a line, only the second. */
  const drawn = view.series.map((_, k) => k).filter((k) => !(view.line && k === 0));
  const { slot, wide, left } = columnsOf(months.length, drawn.length, width);

  const single = view.series.length === 1;
  const money = view.signed ? signedMoney : formatMoney;
  const below = view.columns.some((c) => c.values.some((v) => v < 0));
  const partial = months.some((m) => m.partial);
  const ahead = months.some((m) => m.ahead);
  const empty = months.some((m) => m.empty);
  const counts = view.columns.some((c) => c.items !== undefined);
  const long = months.length > 12;
  const years = long || view.series.length === 1;
  const names = months.map((m) => m.month);
  const room = long ? "many" : months.length > 6 ? "some" : "few";
  const january = names.findIndex((m) => m.endsWith("-01"));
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

  const monthUnder = (e: React.PointerEvent | React.MouseEvent) => {
    const box = plot.current!.getBoundingClientRect();
    return monthAt(e.clientX - box.left, box.width, months.length);
  };
  const keep = (i: number) => {
    setOver(null);
    setKept(Math.min(Math.max(i, 0), last));
  };
  const onKeyDown = (e: React.KeyboardEvent) => {
    const page = long ? 12 : 3;
    const to = { ArrowRight: at + 1, ArrowUp: at + 1, ArrowLeft: at - 1, ArrowDown: at - 1, PageUp: at + page, PageDown: at - page, Home: 0, End: last }[e.key];
    if (to === undefined || e.altKey || e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    keep(to);
  };
  /** A month as a screen reader is told it. */
  const said = (i: number) => {
    const [m, { values, note, result }] = [months[i], view.columns[i]];
    const words = [...(m.empty ? ["nada"] : view.series.map((s, k) => `${s.toLowerCase()} ${money(values[k])}`)), note ?? "", result ? `${result.label.toLowerCase()} ${result.text}` : "", m.partial ? "registros incompletos" : "", m.ahead ? "já lançado, por vir" : ""];
    return `${m.name[0].toUpperCase()}${m.name.slice(1)}: ${words.filter(Boolean).join(", ")}`;
  };
  const isComing = (m: ChartMonth) => coming || Boolean(m.ahead);
  /** What stands for a series in the month that is chosen, as it is drawn there. */
  const swatch = (k: number) =>
    view.line && k === 0 ? "h-0.5! w-3.5! rounded-full bg-compare" : isComing(month) ? `rounded-tag hatched ${k === 0 && !single ? "-scale-x-100" : ""}` : month.partial ? `rounded-tag ${DASHED} ${k === 0 ? "border-compare" : "border-night"}` : `rounded-tag ${SWATCHES[single ? 1 : k]}`;

  return (
    <div className="@container flex flex-col gap-3">
      {views.length > 1 ? (
        <div role="group" aria-label="O que mostrar" className="flex flex-wrap gap-2">
          {views.map((v, i) => (
            <button key={v.label} type="button" aria-pressed={i === which} onClick={() => setWhich(i)} className={`${pill(i === which)}`}>
              {v.label}
            </button>
          ))}
        </div>
      ) : null}

      <div data-chosen className="flex flex-col gap-1">
        <p className="font-semibold first-letter:uppercase">{month.name}</p>
        <dl className="flex max-w-md flex-col gap-1 fit-in-body/9 @min-[34rem]:max-w-none @min-[34rem]:flex-row @min-[34rem]:flex-wrap @min-[34rem]:gap-x-8">
          {view.series.map((name, i) => (
            <div key={name} className="flex flex-wrap items-center justify-between gap-x-3">
              <dt className={single ? "sr-only" : "flex items-center gap-2 text-muted"}>
                <span aria-hidden className={`size-2.5 shrink-0 ${swatch(i)}`} />
                {name}
              </dt>
              <dd className="font-semibold whitespace-nowrap">{month.empty ? `Nada ${name.toLowerCase()}` : money(column.values[i])}</dd>
            </div>
          ))}
          {column.result ? (
            <div className="flex flex-wrap items-center justify-between gap-x-3">
              <dt>{column.result.missing ? <Late>{column.result.label}</Late> : <span className="text-muted">{column.result.label}</span>}</dt>
              <dd className={`font-semibold ${column.result.missing ? "text-danger" : ""}`}>{column.result.text}</dd>
            </div>
          ) : view.columns.some((c) => c.result) ? (
            <div aria-hidden className="invisible @min-[34rem]:hidden">–</div>
          ) : null}
        </dl>
        {/* Their lines stay when the month has nothing to say in them, so that the plot does not move under the finger. */}
        {view.columns.some((c) => c.note) ? <p className="min-h-[1lh] text-meta text-muted">{column.note}</p> : null}
        {partial || ahead ? <p className="min-h-[1lh] text-meta text-muted">{month.partial ? "Registros incompletos neste mês." : month.ahead ? "Já lançado, por vir." : null}</p> : null}
      </div>

      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-meta text-muted empty:hidden">
        {below ? <Key look="bg-danger">Abaixo de zero</Key> : null}
        {partial ? <Key look={`${DASHED} border-ink`}>Registros incompletos</Key> : null}
        {ahead ? <Key look="hatched">Já lançado, por vir</Key> : null}
        {empty && !nothing ? <Key look="h-0! rounded-none! border-t-2 border-dashed border-warning-mark">Mês sem nada</Key> : null}
      </ul>

      <div className="flex gap-2 pt-2">
        <div aria-hidden className="relative shrink-0 fit-in-nav/5 leading-none font-normal text-muted tabular-nums">
          {lines.map((v) => (
            <span key={v} className="block h-0 overflow-hidden whitespace-nowrap">{shortAmount(v)}</span>
          ))}
          {lines.map((v) => (
            <span key={v} data-line={v} className="absolute right-0 -translate-y-1/2 whitespace-nowrap" style={{ top: y(v) }}>{shortAmount(v)}</span>
          ))}
        </div>
        <div
          ref={plot}
          {...(last > 0
            ? { role: "slider", tabIndex: 0, "aria-valuemin": 1, "aria-valuemax": months.length, "aria-valuenow": at + 1, "aria-valuetext": said(at), "aria-label": `${view.series.join(" e ")} por mês`, onKeyDown }
            : { role: "img", "aria-label": `${view.series.join(" e ")} por mês. ${said(at)}` })}
          onPointerDown={(e) => {
            down.current = e.clientX;
          }}
          onPointerMove={(e) => {
            if (e.pointerType !== "touch") setOver(monthUnder(e));
            else if (down.current !== null && Math.abs(e.clientX - down.current) > SLOP) {
              down.current = Infinity;
              keep(monthUnder(e));
            }
          }}
          onPointerUp={() => {
            down.current = null;
          }}
          onPointerCancel={() => {
            down.current = null;
          }}
          onPointerLeave={() => setOver(null)}
          onClick={(e) => keep(monthUnder(e))}
          className={`min-w-0 flex-1 touch-pan-y rounded-field select-none ${last > 0 ? "cursor-pointer" : ""}`}
        >
          <svg aria-hidden viewBox={`0 0 ${width} ${HEIGHT}`} preserveAspectRatio="none" className="block w-full overflow-visible" style={{ height: HEIGHT }}>
            <defs>
              {[45, -45].map((turn, k) => (
                <pattern key={turn} id={`${hatch}${k}`} width="5" height="5" patternUnits="userSpaceOnUse" patternTransform={`rotate(${turn})`}>
                  <rect width="5" height="5" className="fill-forecast-tint" />
                  <rect width="1.5" height="5" className="fill-forecast" />
                </pattern>
              ))}
            </defs>
            {last > 0 ? <rect data-at x={slot * at} width={slot} y={0} height={HEIGHT} rx={Math.min(4, slot / 4)} className="fill-sunken" /> : null}
            {lines.map((v) => (
              <line key={v} x1={0} x2={width} y1={y(v)} y2={y(v)} className={v !== 0 ? "stroke-line" : below ? "stroke-night" : "stroke-control"} strokeWidth={v === 0 && below ? 1.5 : 1} />
            ))}
            {months.map((m, i) =>
              drawn.map((k, n) => {
                const value = view.columns[i].values[k];
                if (value === 0) return null;
                const [under, tone] = [value < 0, single ? 1 : k];
                const look = isComing(m)
                  ? { fill: `url(#${hatch}${single || k === 1 ? 0 : 1})`, className: "stroke-forecast", strokeWidth: 1, strokeDasharray: "3 2" }
                  : m.partial
                    ? { className: `fill-card ${under ? "stroke-danger" : STROKES[tone]}`, strokeWidth: 1.5, strokeDasharray: "3 2" }
                    : { className: under ? "fill-danger" : FILLS[tone] };
                return <path key={`${m.month} ${k}`} data-column={`${i} ${k}`} d={columnPath(left(i, n), wide, zero, y(value))} {...look} />;
              }),
            )}
            {months.map((m, i) => (m.empty ? <line key={m.month} x1={slot * (i + 0.5) - Math.min(10, slot * 0.35)} x2={slot * (i + 0.5) + Math.min(10, slot * 0.35)} y1={zero} y2={zero} strokeWidth="2" strokeDasharray="3 2" className="stroke-warning-mark" /> : null))}
            {view.line ? (
              <g data-against>
                {runsOf(names).map((run) => (
                  <path key={run[0]} d={run.map((i, n) => `${n === 0 ? "M" : "L"}${(slot * (i + 0.5)).toFixed(2)} ${y(view.columns[i].values[0]).toFixed(2)}`).join("")} fill="none" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" className="stroke-compare" />
                ))}
                {months.map((m, i) => (
                  <circle key={m.month} data-point={i} cx={slot * (i + 0.5)} cy={y(view.columns[i].values[0])} r="4" strokeWidth="1.5" className="fill-compare stroke-card" />
                ))}
              </g>
            ) : null}
            {last > 0 ? <rect x={slot * at + slot * 0.1} width={slot * 0.8} y={HEIGHT + 3} height={3} rx={1.5} className="fill-night" /> : null}
          </svg>
          <div aria-hidden className="grid pt-2.5" style={{ gridTemplateColumns: `repeat(${months.length}, minmax(0, 1fr))` }}>
            {months.map((m, i) => (
              <span key={m.month} className={`flex flex-col items-center fit-in-nav/5 leading-[1.17] tracking-tight whitespace-nowrap ${i === at ? "font-extrabold" : "font-semibold"} ${m.empty ? "text-warning" : i === at ? "" : "text-muted"} ${NAMED[room].map((every, k) => (isNamed(names, i, every) ? "" : HIDDEN[room][k])).join(" ")}`}>
                {monthShort(m.month)}
                {years ? <span className="h-[1lh] font-normal text-muted">{i === january || m.month.endsWith("-01") || (i === 0 && (january < 0 || january > 2)) ? m.month.slice(0, 4) : ""}</span> : null}
              </span>
            ))}
          </div>
        </div>
      </div>

      {nothing ? (
        <p className="flex items-baseline gap-2 text-label text-warning">
          <span aria-hidden className="w-5 shrink-0 -translate-y-1 border-t-2 border-dashed border-warning-mark" />
          {nothing}
        </p>
      ) : null}

      {months.some((m) => m.open) ? (
        <div className="flex min-h-control items-start">
          {month.open ? (
            <Link href={month.open.href} className={`${button.tonal} relative`}>
              {month.open.label ?? `Abrir ${monthLabel(month.open.month)}`}
              <LinkPending />
            </Link>
          ) : null}
        </div>
      ) : null}

      <Fold label="Ver os números em tabela">
        <table className="w-full text-right text-meta tabular-nums">
          <caption className="pb-1 text-left text-muted">Em reais{views.length > 1 ? `, ${view.label.toLowerCase()}` : ""}</caption>
          <thead>
            <tr className="border-b border-line">
              <th scope="col" className="py-2 pr-2 text-left font-semibold">Mês</th>
              {counts ? <th scope="col" className={`py-2 pl-2 font-semibold ${roomy}`}>Quantos</th> : null}
              {view.series.map((name) => (
                <th key={name} scope="col" className="py-2 pl-2 font-semibold wrap-anywhere">{name}</th>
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
              <tr key={row.label} className={`${i === 0 ? "border-t-2 border-ink" : "border-t border-line"} font-semibold`}>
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
    <span aria-hidden className={`size-2.5 rounded-tag ${look}`} />
    {children}
  </li>
);
