"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useEffectEvent, useId, useState, useTransition } from "react";
import {
  type Period,
  isDay,
  lastTwelve,
  monthLabel,
  monthOf,
  monthRange,
  monthShort,
  periodParams,
  periodWords,
  shiftPeriod,
  yearRange,
} from "@/lib/finance";
import { inView } from "@/lib/money-views";
import { button, pill } from "./button";
import { useCloseSheet } from "./dialog";
import { Field, inputClass, pairClass } from "./fields";
import { IconButton } from "./icon-button";
import { Icon } from "./icons";
import { LinkPending } from "./link-pending";
import { Notice } from "./notice";
import { leavePane } from "./pane";
import { useSay } from "./done-line";
import { useProblems } from "./problems";
import { Closing, Sheet, sheetBody, useSheet } from "./sheet";

/** Four to a row, fewer when the person's text is large. */
const grid = "grid grid-cols-[repeat(auto-fill,minmax(max(3.25rem,(100%-1.5rem)/4),1fr))] gap-2";
const cell = "justify-center px-1!";

/**
 * The period a page is about, between two arrows, and the sheet that its name opens: any month in two presses,
 * a whole year, the last twelve months, or two dates. The address says the period; `keep` is what else it says. `only`:
 * the page is about a month, and no other period is offered. `beside`: the period is the first chip of a line, without
 * arrows, and the chips of the filters come after it, under `note`, what it holds, at its right. `twelve`: what is chosen is seen month by month, so a single month
 * is the twelve that end with it, and the address keeps the month, which the other views go back to. `bar`: the one at the
 * top of a computer, which there is in the place of the one on the page.
 */
export function PeriodPicker({ path, period, today, months, keep = {}, only, twelve = false, beside, note, mark, bar = false }: {
  path: string;
  period: Period;
  today: string;
  /** The months that have any row, ones still to come too. */
  months: string[];
  keep?: Record<string, string>;
  only?: "month";
  twelve?: boolean;
  beside?: React.ReactNode;
  note?: React.ReactNode;
  /** What stands with the period while it holds, a badge: under it, or, with `beside`, in the head of the sheet. */
  mark?: React.ReactNode;
  bar?: boolean;
}) {
  const { open, opener, show, closed } = useSheet();
  const say = useSay();
  const [year, setYear] = useState(Number(period.to.slice(0, 4)));
  const id = useId();

  const seen = (p: Period) => (twelve ? inView("meses", p) : p);
  const href = (p: Period) => `${path}?${new URLSearchParams({ ...keep, ...periodParams(p) })}`;
  const shown = `${period.from} ${period.to}`;
  const month = monthOf(period);
  const words = periodWords(period);
  const choose = only ? "Escolher o mês" : "Escolher o período";

  const choosePeriod = () => {
    setYear(Number(period.to.slice(0, 4)));
    show();
  };

  const current = Number(today.slice(0, 4));
  const withRows = months.map((m) => Number(m.slice(0, 4)));
  const [first, last] = [Math.min(...withRows, current), Math.max(...withRows, current)];
  const years = Array.from({ length: last - first + 1 }, (_, i) => first + i);
  if (year < first) years.unshift(year);
  if (year > last) years.push(year);
  const has = new Set(months);

  const [back, next] = [shiftPeriod(period, -1), shiftPeriod(period, 1)];
  const size = month ? ["Mês anterior", "Próximo mês"] : ["Ano anterior", "Próximo ano"];

  /** Whether a period is the one already shown: then choosing it only closes the sheet. */
  const isShown = (chosen: Period) => {
    const p = seen(chosen);
    return `${p.from} ${p.to}` === shown;
  };
  const shortcuts: [string, Period][] = [
    [`${year} inteiro`, yearRange(year)],
    ["Últimos 12 meses", lastTwelve(today)],
  ];

  const name = (look: string) => (
    <button ref={opener} data-period type="button" aria-haspopup="dialog" aria-label={`${choose}, ${words}`} onClick={choosePeriod} className={`inline-flex min-h-control max-w-full items-center gap-2 ${look}`}>
      <span className={month ? "first-letter:uppercase" : ""}>{words}</span>
      <Icon name="down" size={16} />
    </button>
  );

  const sheet = open ? (
    <Sheet title={choose} aside={beside !== undefined && mark ? <Closing said={say}><div className="@container/mark -mr-[40px] grow basis-full"><div className="@max-[16rem]/mark:-mt-3 @max-[16rem]/mark:-mb-2">{mark}</div></div></Closing> : undefined} size="medium" closed={closed} opener={opener}>
      <div className={`${sheetBody} gap-5!`}>
        <Arrived at={shown} />
        <div role="group" aria-labelledby={`${id}-year`} className="flex flex-col gap-2">
          <p id={`${id}-year`} className="text-label">Ano</p>
          <div className={grid}>
            {years.map((y) => (
              <button
                key={y}
                type="button"
                aria-pressed={y === year}
                onClick={() => setYear(y)}
                className={`${pill(y === year)} ${cell} ${y !== year && !months.some((m) => m.startsWith(`${y}`)) ? "text-muted" : ""}`}
              >
                {y}
              </button>
            ))}
          </div>
        </div>
        <div role="group" aria-labelledby={`${id}-month`} className="flex flex-col gap-2">
          <p id={`${id}-month`} className="text-label">Mês de {year}</p>
          <div className={grid}>
            {Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, "0")}`).map((m) => (
              <PeriodLink
                key={m}
                href={href(monthRange(m))}
                shown={isShown(monthRange(m))}
                aria-label={monthLabel(m)}
                aria-current={m === month ? "true" : undefined}
                className={`${pill(m === month)} ${cell} ${m !== month && !has.has(m) ? "text-muted" : ""}`}
              >
                {monthShort(m)}
              </PeriodLink>
            ))}
          </div>
        </div>
        {only ? null : (
          <>
            <div className="flex flex-wrap gap-2">
              {shortcuts.map(([label, p]) => (
                <PeriodLink key={label} href={href(p)} shown={isShown(p)} aria-current={`${p.from} ${p.to}` === shown ? "true" : undefined} className={`${pill(`${p.from} ${p.to}` === shown)} max-w-full`}>
                  {label}
                </PeriodLink>
              ))}
            </div>
            <OwnDates period={period} isShown={isShown} href={href} />
          </>
        )}
      </div>
    </Sheet>
  ) : null;

  if (bar) {
    return (
      <>
        <div className="flex shrink-0 items-center rounded-full border border-control bg-card px-0.5">
          {back ? <IconButton href={href(back)} name={size[0]} title={size[0]} icon="left" size={18} /> : null}
          <h2 className="text-body font-semibold whitespace-nowrap">{name("press rounded-full px-2")}</h2>
          {next ? <IconButton href={href(next)} name={size[1]} title={size[1]} icon="right" size={18} /> : null}
        </div>
        {mark}
        {sheet}
      </>
    );
  }

  return (
    <div className={`flex flex-col gap-3 ${beside === undefined ? "desk:hidden" : "phone:-mt-3 desk:not-has-[li:not([data-phone])]:hidden"}`}>
      {beside === undefined ? (
        <div className="flex items-center justify-between gap-2">
          {back ? <Step href={href(back)} label={size[0]} icon="left" /> : null}
          {/* The longest month and its year stay in one line, whatever the size of the text. */}
          <h2 className="@container min-w-0 flex-1 text-center">{name(only ? "justify-center fit-month" : "justify-center")}</h2>
          {next ? <Step href={href(next)} label={size[1]} icon="right" /> : null}
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          {name(`${pill(false)} border-ink! desk:hidden`)}
          {note ? <p className="min-w-0 flex-1 basis-20 text-right text-meta text-muted desk:hidden">{note}</p> : null}
          {beside}
        </div>
      )}

      {mark && beside === undefined ? <div className="-my-2 flex justify-center desk:hidden">{mark}</div> : null}

      {sheet}
    </div>
  );
}

/** The sheet has done its work when the period that was asked for is on the page. */
function Arrived({ at }: { at: string }) {
  const close = useCloseSheet();
  const shut = useEffectEvent(close);
  const [first] = useState(at);
  useEffect(() => {
    if (at !== first) shut();
  }, [at, first]);
  return null;
}

function PeriodLink({ shown, children, ...link }: { href: string; shown: boolean; children: React.ReactNode; className: string; "aria-label"?: string; "aria-current"?: "true" }) {
  const close = useCloseSheet();
  return (
    <Link
      {...link}
      scroll={false}
      onClick={(e) => {
        if (!shown) return;
        e.preventDefault();
        close();
      }}
    >
      {children}
      <LinkPending />
    </Link>
  );
}

/** "Período personalizado": any two dates. */
function OwnDates({ period, isShown, href }: { period: Period; isShown: (p: Period) => boolean; href: (p: Period) => string }) {
  const router = useRouter();
  const close = useCloseSheet();
  const problems = useProblems();
  const [pending, start] = useTransition();
  const [refused, setRefused] = useState<string | null>(null);
  return (
    <form
      noValidate
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        const own = { from: String(data.get("inicio")), to: String(data.get("fim")) };
        const wrong = !isDay(own.from) || !isDay(own.to) ? "Preencha as duas datas." : own.to < own.from ? "“Até” não pode ser antes de “De”." : null;
        setRefused(wrong);
        const [from, to] = ["inicio", "fim"].map((name) => e.currentTarget.elements.namedItem(name) as HTMLInputElement);
        if (wrong) return problems.put(isDay(own.from) ? to : from, wrong);
        problems.clear();
        if (isShown(own)) return close();
        leavePane(() => start(() => router.push(href(own), { scroll: false })));
      }}
    >
      <p className="text-label">Período personalizado</p>
      <div className={pairClass}>
        <Field label="De">
          <input type="date" name="inicio" defaultValue={period.from} className={inputClass} />
        </Field>
        <Field label="Até">
          <input type="date" name="fim" defaultValue={period.to} className={inputClass} />
        </Field>
      </div>
      {refused ? <Notice id={problems.notice} kind="danger" role="alert">{refused}</Notice> : null}
      {problems.said}
      <button type="submit" aria-disabled={pending} className={`self-end ${button.secondary}`}>
        Aplicar
      </button>
    </form>
  );
}

function Step({ href, label, icon }: { href: string; label: string; icon: "left" | "right" }) {
  return <IconButton look="step" href={href} name={label} icon={icon} />;
}
