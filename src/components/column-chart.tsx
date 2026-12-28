"use client";

import Link from "next/link";
import { createContext, useContext, useEffect, useId, useMemo, useRef, useState } from "react";
import { launched } from "@/lib/bulk";
import { columnPath, columnsOf, isNamed, levelEnd, monthAt, placeOf, runsOf, scaleOf, stackOf } from "@/lib/chart";
import { bareMoney, formatMoney, monthLabel, monthShort, shortAmount, signedMoney } from "@/lib/finance";
import { Badge } from "./badge";
import { button, pill } from "./button";
import { Late } from "./block";
import { fitted } from "./figure";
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
  /** The month that the page around the chart is of: a mark under its name. */
  here?: boolean;
  /** Under way, in a chart of a `line`: its column has stripes, as it is not over. */
  going?: boolean;
};

/** Null: there is no transaction, which is not the same as nothing spent. */
type Values = (number | null)[];
type TableMonth = { month: string; name: string; values: number[]; items?: number };

export type ChartView = {
  /** Its pill, when there is more than one. */
  label: string;
  /** Two columns a month; or only one, drawn in ink. */
  series: string[];
  /** The first series is what the second is read against: a line over its columns, which breaks where there is none. */
  line?: boolean;
  /** With a `line`: what is usual for a month, a dashed line across them all. */
  usual?: number | null;
  /** What it draws may be below zero: a baseline, and the sign in every figure. */
  signed?: boolean;
  /** One per month: its amounts, how many transactions they are (a column of the table, for a view that has them), what they make (what was left, the difference between the years), if anything yet, and what they are of ("em 4 parcelas"). */
  columns: { values: Values; items?: number; note?: string; result?: { label: string; text: string; missing?: boolean; /** Why there is none. */ none?: boolean }; stacked?: Stacked }[];
  /** One column a month, in three pieces from the line of zero, one for each of `series`: what is done, what is due and what is foreseen (`PIECES`). Each of `columns` is `stacked`. */
  stack?: { whole: string };
  /** The last rows of the table. */
  totals: { label: string; values: number[]; items?: number }[];
  /** Months that are only in the table, before and after the ones that are drawn. */
  before?: TableMonth[];
  more?: TableMonth[];
  /** What is said of the year under its table. */
  foot?: React.ReactNode;
};

/** What a column in pieces is as high as, what a screen reader is told of it, and the badge of its month when some of it is only foreseen. */
type Stacked = { whole: number; said: string; badge?: string };
/** A line across the columns, with its name at its end: what they are read against. `said`: the same, with its amount. */
export type Level = { value: number; name: string; said: string };

/** The month that is chosen, when more than one chart has it: each of them that has that month shows it. */
const Shared = createContext<{ month: string | null; choose: (month: string) => void } | null>(null);
/** Around charts of which one is seen at a time: from one to the other the month stays. */
export function SameMonth({ children }: { children: React.ReactNode }) {
  const [month, choose] = useState<string | null>(null);
  return <Shared.Provider value={useMemo(() => ({ month, choose }), [month])}>{children}</Shared.Provider>;
}

/** The width that is drawn until the browser has said the real one: until then the drawing is stretched to fit. */
const GUESS = 300;
/** How far a finger goes before it is reading the months, and not pressing one or moving the page. */
const SLOP = 6;

/** The colours of the first and of the second series. */
const FILLS = ["fill-compare", "fill-night"];
const STROKES = ["stroke-compare", "stroke-night"];
const SWATCHES = ["bg-compare", "bg-night"];
const DASHED = "edge border-dashed";
/** The pieces of a column: full; stripes with a whole edge; and, as everywhere, what is foreseen, whose stripes lean the other way and whose edge is dashed. */
const PIECES = ["bg-night", "-scale-x-100 hatched border-solid! [--hatch-ground:var(--color-card)] [--hatch:var(--color-night)]", "hatched"];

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
 * `level`: a line across the columns of a `stack`. In a chart of a `line` its table and the way to a month stand side by side.
 * `beside`: on a computer, one lower, with the month that is chosen, the way to it and the way to the table in a column at its
 * right, where there is room for both; the table opens under them. For a chart of one view, of pieces or of a single series.
 */
export function ColumnChart({ months, views, start = months.length - 1, nothing, coming = false, level, beside = false }: { months: ChartMonth[]; views: ChartView[]; start?: number; nothing?: string | null; coming?: boolean; level?: Level | null; beside?: boolean }) {
  const HEIGHT = beside ? 150 : 160;
  const shared = useContext(Shared);
  const [own, setOwn] = useState(start);
  const other = shared?.month ? months.findIndex((m) => m.month === shared.month) : -1;
  const kept = other < 0 ? own : other;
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

  const { stack } = view;
  const wholes = view.columns.flatMap((c) => c.stacked?.whole ?? []);
  const usual = view.usual ?? null;
  const values = [...view.columns.flatMap((c) => c.values), usual].filter((v) => v !== null);
  const lines = scaleOf(stack ? [...wholes, level?.value ?? 0] : values);
  const y = (value: number) => placeOf(value, lines, HEIGHT);
  const zero = y(0);
  /** The series that are columns, by their place; with a line, only the second. */
  const drawn = stack ? [0] : view.series.map((_, k) => k).filter((k) => !(view.line && k === 0));
  const { slot, wide, left } = columnsOf(months.length, drawn.length, width);

  const single = view.series.length === 1;
  /** The series in the order they are said: beside a line, first what is read against it. */
  const series = view.series.map((_, k) => (view.line ? view.series.length - 1 - k : k));
  const money = view.signed ? signedMoney : formatMoney;
  const below = (stack ? wholes : values).some((v) => v < 0);
  const partial = months.some((m) => m.partial);
  const ahead = months.some((m) => m.ahead);
  const empty = months.some((m) => m.empty);
  const counts = view.columns.some((c) => c.items !== undefined);
  const long = months.length > 12;
  const years = long || single || Boolean(stack);
  const names = months.map((m) => m.month);
  const room = long ? "many" : months.length > 6 ? "some" : "few";
  const january = names.findIndex((m) => m.endsWith("-01"));
  const here = months.findIndex((m) => m.here);
  /** The figures of a row of the table: how many, when the view says it, and the amounts; or that there is nothing. */
  const cells = ({ values, items }: { values: Values; items?: number }) =>
    items === 0 ? (
      <td colSpan={values.length + 1} className={`${amount} text-muted`}>nada</td>
    ) : (
      <>
        {counts ? <td className={`${amount} ${roomy}`}>{items}</td> : null}
        {values.map((v, k) => (
          <td key={k} className={amount}>
            {v === null ? (
              <>
                <span aria-hidden>–</span>
                <span className="sr-only">sem lançamentos</span>
              </>
            ) : (
              <>{view.signed && v > 0 ? "+" : ""}{bareMoney(v)}</>
            )}
          </td>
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
    const to = Math.min(Math.max(i, 0), last);
    setOwn(to);
    shared?.choose(months[to].month);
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
    const { stacked } = view.columns[i];
    if (stacked) return stacked.said;
    const [m, { values, note, result }] = [months[i], view.columns[i]];
    const words = [
      ...(m.empty ? ["nada"] : series.map((k) => `${view.series[k].toLowerCase()} ${values[k] === null ? NONE : money(values[k])}`)),
      usual === null ? "" : `costume ${money(usual)}`,
      note ?? "",
      result ? `${result.label.toLowerCase()}${result.none ? ":" : ""} ${result.text.replace(/\.$/, "")}` : "",
      m.partial ? "registros incompletos" : "",
      m.ahead ? "já lançado, por vir" : "",
    ];
    return `${m.name[0].toUpperCase()}${m.name.slice(1)}: ${words.filter(Boolean).join(", ")}`;
  };
  const isComing = (m: ChartMonth) => coming || Boolean(m.ahead);
  /** What stands for a series in the month that is chosen, as it is drawn there. */
  const swatch = (k: number) =>
    isComing(month) ? `rounded-tag hatched ${k === 0 && !single ? "-scale-x-100" : ""}` : month.partial ? `rounded-tag ${DASHED} ${k === 0 ? "border-compare" : "border-night"}` : `rounded-tag ${SWATCHES[single ? 1 : k]}`;
  const name = `${stack ? view.label : view.line ? `${view.label}, ${series.map((k) => view.series[k]).join(" e ")},` : view.series.join(" e ")} por mês`;
  /** The months where the line has something, and its runs of them. */
  const there = view.line ? months.flatMap((_, i) => (view.columns[i].values[0] === null ? [] : [i])) : [];
  const runs = runsOf(there.map((i) => names[i])).map((run) => run.map((n) => there[n]));
  const end = level ? levelEnd(wholes, level.value) : null;
  /** The longest whole, by which all of them have one size. */
  const longest = (all: number[]) => formatMoney(all.reduce((a, b) => (formatMoney(b).length > formatMoney(a).length ? b : a), 0));
  const go = month.open ? (
    <Link href={month.open.href} className={`${button.tonal} relative ${view.line ? "px-3!" : ""}`}>
      {month.open.label ?? `Abrir ${monthLabel(month.open.month)}`}
      <LinkPending />
    </Link>
  ) : null;

  const plotted = (
    <div className={`flex gap-2 ${level || beside ? "pt-5" : "pt-2"}`}>
      <div aria-hidden className="relative shrink-0 fit-in-nav/5 leading-none font-normal text-muted tabular-nums">
        {lines.map((v) => (
          <span key={v} className="block h-0 overflow-hidden whitespace-nowrap">{shortAmount(v)}</span>
        ))}
        {lines.map((v) => (
          <span key={v} data-scale={v} className="absolute right-0 -translate-y-1/2 whitespace-nowrap" style={{ top: y(v) }}>{shortAmount(v)}</span>
        ))}
      </div>
      <div
        ref={plot}
        {...(last > 0
          ? { role: "slider", tabIndex: 0, "aria-valuemin": 1, "aria-valuemax": months.length, "aria-valuenow": at + 1, "aria-valuetext": said(at), "aria-label": level ? `${name}. ${level.said}` : name, onKeyDown }
          : { role: "img", "aria-label": `${name}. ${said(at)}` })}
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
        className={`relative min-w-0 flex-1 touch-pan-y rounded-field select-none ${last > 0 ? "cursor-pointer" : ""}`}
      >
        <svg aria-hidden viewBox={`0 0 ${width} ${HEIGHT}`} preserveAspectRatio="none" className="block w-full overflow-visible" style={{ height: HEIGHT }}>
          <defs>
            {[45, -45].map((turn, k) => (
              <pattern key={turn} id={`${hatch}${k}`} width="5" height="5" patternUnits="userSpaceOnUse" patternTransform={`rotate(${turn})`}>
                <rect width="5" height="5" className="fill-forecast-tint" />
                <rect width="1.5" height="5" className="fill-forecast" />
              </pattern>
            ))}
            <pattern id={`${hatch}due`} width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)">
              <rect width="5" height="5" className="fill-card" />
              <rect width="2" height="5" className="fill-night" />
            </pattern>
          </defs>
          {last > 0 ? <rect data-at x={slot * at} width={slot} y={0} height={HEIGHT} rx={Math.min(4, slot / 4)} className="fill-sunken" /> : null}
          {lines.map((v) => (
            <line key={v} x1={0} x2={width} y1={y(v)} y2={y(v)} className={v !== 0 ? "stroke-line" : below ? "stroke-night" : "stroke-control"} strokeWidth={v === 0 && below ? 1.5 : 1} />
          ))}
          {months.map((m, i) =>
            stack ? (
              <Stack key={m.month} at={i} whole={wholes[i]} values={view.columns[i].values.map((v) => v ?? 0)} left={left(i, 0)} wide={wide} y={y} hatch={hatch} />
            ) : (
              drawn.map((k, n) => {
                const value = view.columns[i].values[k];
                if (!value) return null;
                const [under, tone] = [value < 0, single ? 1 : k];
                const look = isComing(m)
                  ? { fill: `url(#${hatch}${single || k === 1 ? 0 : 1})`, className: "stroke-forecast", strokeWidth: 1, strokeDasharray: "3 2" }
                  : m.going
                    ? { fill: `url(#${hatch}due)`, className: under ? "stroke-danger" : "stroke-night", strokeWidth: 1 }
                  : m.partial
                    ? { className: `fill-card ${under ? "stroke-danger" : STROKES[tone]}`, strokeWidth: 1.5, strokeDasharray: "3 2" }
                    : { className: under ? "fill-danger" : FILLS[tone] };
                return <path key={`${m.month} ${k}`} data-column={`${i} ${k}`} d={columnPath(left(i, n), wide, zero, y(value))} {...look} />;
              })
            ),
          )}
          {months.map((m, i) => (m.empty ? <line key={m.month} x1={slot * (i + 0.5) - Math.min(10, slot * 0.35)} x2={slot * (i + 0.5) + Math.min(10, slot * 0.35)} y1={zero} y2={zero} strokeWidth="2" strokeDasharray="3 2" className="stroke-warning-mark" /> : null))}
          {view.line ? (
            <g data-against>
              {runs.map((run) => (
                <path key={run[0]} d={run.map((i, n) => `${n === 0 ? "M" : "L"}${(slot * (i + 0.5)).toFixed(2)} ${y(view.columns[i].values[0]!).toFixed(2)}`).join("")} fill="none" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" className="stroke-compare" />
              ))}
              {there.map((i) => (
                <circle key={i} data-point={i} cx={slot * (i + 0.5)} cy={y(view.columns[i].values[0]!)} r="4" strokeWidth="1.5" className="fill-compare stroke-card" />
              ))}
            </g>
          ) : null}
          {level ? (
            // On a ground of its own, so that it is seen over a column too.
            <g data-level>
              <line x1={0} x2={width} y1={y(level.value)} y2={y(level.value)} strokeWidth="4" className="stroke-card" />
              <line x1={0} x2={width} y1={y(level.value)} y2={y(level.value)} strokeWidth="2" strokeDasharray="6 4" className="stroke-positive" />
            </g>
          ) : null}
          {usual === null ? null : (
            <g data-usual>
              <line x1={0} x2={width} y1={y(usual)} y2={y(usual)} strokeWidth="4" className="stroke-card" />
              <line x1={0} x2={width} y1={y(usual)} y2={y(usual)} strokeWidth="2" strokeDasharray="6 4" className="stroke-positive" />
            </g>
          )}
          {last > 0 ? <rect x={slot * at + slot * 0.1} width={slot * 0.8} y={HEIGHT + 3} height={3} rx={1.5} className="fill-night" /> : null}
        </svg>
        {level ? (
          <span
            aria-hidden
            data-level-name={end}
            className={`pointer-events-none absolute flex items-center gap-1.5 rounded-tag bg-card px-1 fit-in-nav/5 leading-[1.2] font-semibold whitespace-nowrap text-positive ${end === "left" ? "left-0" : "right-0"}`}
            style={{ top: end === "over" ? 0 : y(level.value), translate: "0 calc(-100% - 3px)" }}
          >
            {end === "over" ? <span className="w-4 border-t-2 border-dashed border-positive" /> : null}
            {level.name}
          </span>
        ) : null}
        <div aria-hidden className="grid pt-2.5" style={{ gridTemplateColumns: `repeat(${months.length}, minmax(0, 1fr))` }}>
          {months.map((m, i) => (
            <span key={m.month} className={`flex flex-col items-center fit-in-nav/5 leading-[1.17] tracking-tight whitespace-nowrap ${i === at ? "font-extrabold" : "font-semibold"} ${m.empty ? "text-warning" : i === at ? "" : "text-muted"} ${NAMED[room].map((every, k) => (isNamed(names, i, every, here < 0 ? undefined : here) ? "" : HIDDEN[room][k])).join(" ")}`}>
              {monthShort(m.month)}
              {here >= 0 ? <span data-here={m.here} className={`my-0.5 h-[3px] w-4 max-w-full rounded-full ${m.here ? "bg-ink" : ""}`} /> : null}
              {years ? <span className={`h-[1lh] font-normal text-muted ${here < 0 ? "" : "visible"}`}>{i === january || m.month.endsWith("-01") || (i === 0 && (january < 0 || january > 2)) ? m.month.slice(0, 4) : ""}</span> : null}
            </span>
          ))}
        </div>
      </div>
    </div>
  );

  const table = (
    <>
      {stack ? <StackTable months={months} view={view} /> : (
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
                  {m.going ? <span className="block text-muted">até hoje</span> : null}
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
      )}
      {view.foot}
    </>
  );

  if (beside) {
    return (
      <Beside
        go={go}
        table={table}
        plot={plotted}
        read={
          stack ? (
            months.map((m, i) => <StackRead key={m.month} beside month={m} view={view} at={i} like={longest(wholes)} seen={i === at} />)
          ) : (
            <div data-chosen className="flex min-w-0 flex-col gap-1">
              <p className="min-h-6 font-semibold first-letter:uppercase">{month.name}</p>
              <dl>
                <dt className="sr-only">{view.series[0]}</dt>
                <dd style={fitted(longest(values), "var(--figure-m)")} className="font-display leading-[1.125] font-bold whitespace-nowrap">{money(column.values[0] ?? 0)}</dd>
              </dl>
              <p className="min-h-[1lh] text-meta text-muted">{column.note}</p>
            </div>
          )
        }
      />
    );
  }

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

      {stack ? (
        // Each month keeps the room of the one that says the most, so that the plot does not move under the finger.
        <div className="grid">
          {months.map((m, i) => (
            <StackRead key={m.month} month={m} view={view} at={i} like={longest(wholes)} seen={i === at} />
          ))}
        </div>
      ) : view.line ? (
        <div className="grid">
          {months.map((m, i) => (
            <LineRead key={m.month} month={m} view={view} series={series} at={i} seen={i === at} />
          ))}
        </div>
      ) : (
        <div data-chosen className="flex flex-col gap-1">
          <p className="font-semibold first-letter:uppercase">{month.name}</p>
          <dl className="flex max-w-md flex-col gap-1 fit-in-body/9 @min-[34rem]:max-w-none @min-[34rem]:flex-row @min-[34rem]:flex-wrap @min-[34rem]:gap-x-8">
            {view.series.map((name, i) => (
              <div key={name} className="flex flex-wrap items-center justify-between gap-x-3">
                <dt className={single ? "sr-only" : "flex items-center gap-2 text-muted"}>
                  <span aria-hidden className={`size-2.5 shrink-0 ${swatch(i)}`} />
                  {name}
                </dt>
                <dd className="font-semibold whitespace-nowrap">{month.empty ? `Nada ${name.toLowerCase()}` : money(column.values[i] ?? 0)}</dd>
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
      )}

      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-meta text-muted empty:hidden">
        {below ? <Key look="bg-danger">Abaixo de zero</Key> : null}
        {partial ? <Key look={`${DASHED} border-ink`}>Registros incompletos</Key> : null}
        {ahead && !stack ? <Key look="hatched">Já lançado, por vir</Key> : null}
        {empty && !nothing ? <Key look="h-0! rounded-none! border-t-2 border-dashed border-warning-mark">Mês sem nada</Key> : null}
      </ul>

      {plotted}

      {nothing ? (
        <p className="flex items-baseline gap-2 text-label text-warning">
          <span aria-hidden className="w-5 shrink-0 -translate-y-1 border-t-2 border-dashed border-warning-mark" />
          {nothing}
        </p>
      ) : null}

      <div className={view.line ? "flex flex-wrap items-start gap-2" : "contents"}>
      {!stack && months.some((m) => m.open) ? (
        <div className="flex min-h-control items-start">
          {go}
        </div>
      ) : null}

      <Fold {...(view.line ? { label: "Ver em tabela", less: "Esconder a tabela" } : { label: "Ver os números em tabela" })}>
        {table}
      </Fold>
      </div>
    </div>
  );
}

const NONE = "sem lançamentos";

/** The chosen month of a chart of a `line`: its name, the figure of each mark beside that mark, and the difference, or why there is none. One that is not `seen` only keeps its room, so that the plot does not move under the finger. */
function LineRead({ month, view, series, at, seen }: { month: ChartMonth; view: ChartView; series: number[]; at: number; seen: boolean }) {
  const { values, result } = view.columns[at];
  const money = view.signed ? signedMoney : formatMoney;
  const column = `rounded-[3px] ${month.partial ? `${DASHED} border-night` : month.going ? PIECES[1] : "bg-night"}`;
  const figures = [
    ...series.map((k) => ({ name: view.series[k], swatch: k === 0 ? "h-0.5! w-3.5! rounded-full bg-compare" : column, value: values[k] })),
    ...(view.usual == null ? [] : [{ name: "costume", swatch: "h-0! w-4! border-t-2 border-dashed border-positive", value: view.usual }]),
  ];
  return (
    <div {...(seen ? { "data-chosen": true } : { "aria-hidden": true })} className={`flex min-w-0 flex-col gap-0.5 [grid-area:1/1] ${seen ? "" : "invisible"}`}>
      <p className="font-semibold first-letter:uppercase">{month.name}</p>
      <dl className="flex flex-wrap gap-x-4 gap-y-0.5 text-meta">
        {figures.map(({ name, swatch, value }) => (
          <div key={name} className="flex min-w-0 flex-wrap items-center gap-x-1.5">
            <dt className="flex items-center gap-1.5 text-muted">
              <span aria-hidden className={`size-2.5 shrink-0 ${swatch}`} />
              {name}
            </dt>
            <dd style={value === null ? undefined : fitted(money(value), "var(--text-meta)")} className={value === null ? "text-muted" : "font-semibold whitespace-nowrap"}>{value === null ? NONE : money(value)}</dd>
          </div>
        ))}
        {result ? (
          <div className="flex w-full min-w-0 flex-wrap gap-x-1.5">
            <dt className="text-muted">{result.label}{result.none ? ":" : ""}</dt>
            <dd className={result.none ? "text-muted" : "font-semibold"}>{result.text}</dd>
          </div>
        ) : null}
      </dl>
      {month.partial ? <p className="text-meta text-muted">Registros incompletos neste mês.</p> : null}
    </div>
  );
}

/** The chosen month of a chart of pieces: its name, the way to it, what it is as high as, and each piece that is above zero. One that is not `seen` only keeps its room. `beside`: in the column at the right, where each piece has a line and the way to the month is under them. */
function StackRead({ month, view, at, like, seen, beside = false }: { month: ChartMonth; view: ChartView; at: number; like: string; seen: boolean; beside?: boolean }) {
  const { stacked } = view.columns[at];
  const values = view.columns[at].values.map((v) => v ?? 0);
  if (!stacked) return null;
  const go = month.open && !beside ? (month.open.label ?? `Abrir ${monthLabel(month.open.month)}`) : null;
  return (
    <div {...(seen ? { "data-chosen": true } : { "aria-hidden": true })} className={`flex min-w-0 flex-col gap-1 [grid-area:1/1] ${seen ? "" : "invisible"}`}>
      <div className="flex min-h-6 flex-wrap items-center gap-x-3 gap-y-1">
        <p className="font-semibold first-letter:uppercase">{month.name}</p>
        {stacked.badge ? <Badge look="forecast">{stacked.badge}</Badge> : null}
      </div>
      <div className={beside ? "" : "flex min-h-control flex-wrap items-center gap-x-3 gap-y-1"}>
        <p data-whole style={fitted(like, "var(--figure-m)")} className={`font-display leading-[1.125] font-bold whitespace-nowrap ${month.ahead ? "text-forecast" : ""}`}>
          {formatMoney(stacked.whole)}
        </p>
        {!go || !month.open ? null : seen ? (
          <Link href={month.open.href} className={`${button.tonal} relative ml-auto`}>
            {go}
            <LinkPending />
          </Link>
        ) : (
          <span className={`${button.tonal} ml-auto`}>{go}</span>
        )}
      </div>
      <dl className={`flex min-h-[1lh] gap-y-0.5 text-meta ${beside ? "flex-col pt-1" : "flex-wrap gap-x-4"}`}>
        {view.series.map((name, k) =>
          values[k] > 0 ? (
            <div key={name} className={`flex min-w-0 flex-wrap items-center gap-x-1.5 ${beside ? "justify-between" : ""}`}>
              <dt className="flex items-center gap-1.5 text-muted">
                <span aria-hidden data-swatch={k} className={`size-2.5 shrink-0 rounded-[3px] ${PIECES[k]}`} />
                {name}
              </dt>
              <dd style={fitted(formatMoney(values[k]), "var(--text-meta)")} className="font-semibold whitespace-nowrap">{formatMoney(values[k])}</dd>
            </div>
          ) : null,
        )}
      </dl>
    </div>
  );
}

/** A chart with what it says of the chosen month at its right, and its table, which a press opens under the two. */
function Beside({ plot, read, go, table }: { plot: React.ReactNode; read: React.ReactNode; go: React.ReactNode; table: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const way = useRef<HTMLButtonElement>(null);
  const id = useId();
  return (
    <div
      className="@container flex flex-col gap-3"
      onKeyDown={(e) => {
        if (e.key !== "Escape" || !open || !(e.target instanceof Element && (e.target === way.current || e.target.closest(`[id="${id}"]`)))) return;
        e.stopPropagation();
        setOpen(false);
        way.current?.focus();
      }}
    >
      <div className="grid gap-x-6 gap-y-3 @min-[33rem]:grid-cols-[minmax(0,1fr)_clamp(12.5rem,30%,18rem)]">
        <div className="@container min-w-0">{plot}</div>
        <div className="@container flex min-w-0 flex-col gap-3 border-line @min-[33rem]:border-l @min-[33rem]:pl-6">
          <div className="grid">{read}</div>
          <div className="flex flex-wrap gap-2">
            {go}
            <button ref={way} type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)} className={button.tonal}>
              {open ? "Esconder a tabela" : "Ver em tabela"}
            </button>
          </div>
        </div>
      </div>
      <div id={id} hidden={!open}>
        {table}
      </div>
    </div>
  );
}

/** A column in pieces. Only the last has round corners; one under it ends exactly where its part does. */
function Stack({ at, whole, values, left, wide, y, hatch }: { at: number; whole: number; values: number[]; left: number; wide: number; y: (value: number) => number; hatch: string }) {
  const pieces = stackOf(whole, values);
  const looks = [{ className: "fill-night" }, { fill: `url(#${hatch}due)`, className: "stroke-night", strokeWidth: 1 }, { fill: `url(#${hatch}0)`, className: "stroke-forecast", strokeWidth: 1, strokeDasharray: "3 2" }];
  return pieces.map(({ part, from, to }, i) => (
    <path key={part} data-piece={`${at} ${part}`} d={i === pieces.length - 1 ? columnPath(left, wide, y(from), y(to)) : `M${left} ${y(from)}V${y(to)}H${left + wide}V${y(from)}Z`} {...looks[part]} />
  ));
}

/** The table of a chart of pieces: each piece has a column where there is room for them, else its line under the month. No row adds the months up. */
function StackTable({ months, view }: { months: ChartMonth[]; view: ChartView }) {
  const wide = "@max-[30rem]:hidden";
  return (
    <table className="w-full text-right text-meta tabular-nums">
      <caption className="pb-1 text-left text-muted">Em reais</caption>
      <thead>
        <tr className="border-b border-line">
          <th scope="col" className="py-2 pr-2 text-left font-semibold">Mês</th>
          {view.series.map((name) => (
            <th key={name} scope="col" className={`py-2 pl-2 font-semibold ${wide}`}>{name}</th>
          ))}
          <th scope="col" className="py-2 pl-2 font-semibold wrap-anywhere">{view.stack?.whole}</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-line">
        {months.map((m, i) => {
          const { stacked } = view.columns[i];
          const values = view.columns[i].values.map((v) => v ?? 0);
          return (
            <tr key={m.month}>
              <th scope="row" className="py-2 pr-2 text-left font-normal">
                <span className="block first-letter:uppercase">{m.name}</span>
                {view.series.map((name, k) => (values[k] === 0 ? null : <span key={name} className="block text-muted @min-[30rem]:hidden">{name.toLowerCase()} {bareMoney(values[k])}</span>))}
              </th>
              {values.map((v, k) => (
                <td key={k} className={`${amount} ${wide}`}>{bareMoney(v)}</td>
              ))}
              <td className={`${amount} align-top font-semibold`}>{stacked ? bareMoney(stacked.whole) : null}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

const Key = ({ look, children }: { look: string; children: React.ReactNode }) => (
  <li className="flex items-center gap-1.5">
    <span aria-hidden className={`size-2.5 rounded-tag ${look}`} />
    {children}
  </li>
);
