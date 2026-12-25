"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, useTransition } from "react";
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
import { Field, inputClass, pairClass } from "./fields";
import { IconButton } from "./icon-button";
import { Icon } from "./icons";
import { LinkPending } from "./link-pending";
import { Notice } from "./notice";
import { useProblems } from "./problems";
import { Surface } from "./surface";

/** Four to a row, fewer when the person's text is large. */
const grid = "grid grid-cols-[repeat(auto-fill,minmax(max(3.25rem,(100%-1.5rem)/4),1fr))] gap-2";
const cell = "justify-center px-1!";

/**
 * The period a page is about, between two arrows, and the panel that its name opens in place: any month in two presses,
 * a whole year, the last twelve months, or two dates. The address says the period; `keep` is what else it says. `only`:
 * the page is about a month, and no other period is offered. `beside`: the period is the first chip of a line, without
 * arrows, and the chips of the filters come after it. `twelve`: what is chosen is seen month by month, so a single month
 * is the twelve that end with it, and the address keeps the month, which the other views go back to.
 */
export function PeriodPicker({ path, period, today, months, keep = {}, only, twelve = false, beside, mark }: {
  path: string;
  period: Period;
  today: string;
  /** The months that have any row, ones still to come too. */
  months: string[];
  keep?: Record<string, string>;
  only?: "month";
  twelve?: boolean;
  beside?: React.ReactNode;
  /** What stands with the period while it holds, under it: a badge. */
  mark?: React.ReactNode;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [open, setOpen] = useState(false);
  const [year, setYear] = useState(Number(period.to.slice(0, 4)));
  const [refused, setRefused] = useState<string | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const id = useId();
  const problems = useProblems();

  const seen = (p: Period) => (twelve ? inView("meses", p) : p);
  const href = (p: Period) => `${path}?${new URLSearchParams({ ...keep, ...periodParams(p) })}`;
  const shown = `${period.from} ${period.to}`;
  const month = monthOf(period);
  const words = periodWords(period);
  const choose = only ? "Escolher o mês" : "Escolher o período";

  const close = () => {
    if (box.current?.contains(document.activeElement)) toggle.current?.focus();
    setOpen(false);
  };
  const toggleOpen = () => {
    if (open) return close();
    setYear(Number(period.to.slice(0, 4)));
    setRefused(null);
    setOpen(true);
  };
  // The panel has done its work when the period it asked for is on the page.
  const before = useRef(shown);
  useEffect(() => {
    if (before.current === shown) return;
    before.current = shown;
    close();
  }, [shown]);

  const current = Number(today.slice(0, 4));
  const withRows = months.map((m) => Number(m.slice(0, 4)));
  const [first, last] = [Math.min(...withRows, current), Math.max(...withRows, current)];
  const years = Array.from({ length: last - first + 1 }, (_, i) => first + i);
  if (year < first) years.unshift(year);
  if (year > last) years.push(year);
  const has = new Set(months);

  const [back, next] = [shiftPeriod(period, -1), shiftPeriod(period, 1)];
  const size = month ? ["Mês anterior", "Próximo mês"] : ["Ano anterior", "Próximo ano"];

  /** A link of the panel: to the period already shown, it only closes. */
  const to = (chosen: Period) => {
    const p = seen(chosen);
    return { href: href(chosen), scroll: false, onClick: () => `${p.from} ${p.to}` === shown && close() };
  };
  const shortcuts: [string, Period][] = [
    [`${year} inteiro`, yearRange(year)],
    ["Últimos 12 meses", lastTwelve(today)],
  ];

  const name = (look: string) => (
    <button
      ref={toggle}
      type="button"
      aria-expanded={open}
      aria-controls={open ? id : undefined}
      aria-label={`${choose}, ${words}`}
      onClick={toggleOpen}
      className={`inline-flex min-h-11 max-w-full items-center gap-2 ${look}`}
    >
      <span className={month ? "first-letter:uppercase" : ""}>{words}</span>
      <Icon name="down" size={16} className={open ? "rotate-180" : ""} />
    </button>
  );

  return (
    <div
      className="flex flex-col gap-3"
      onKeyDown={(e) => {
        if (e.key !== "Escape" || !open) return;
        e.stopPropagation();
        toggle.current?.focus();
        setOpen(false);
      }}
    >
      {beside === undefined ? (
        <div className="flex items-center justify-between gap-2 wide:justify-start">
          {back ? <Step href={href(back)} label={size[0]} icon="left" /> : null}
          {/* The longest month and its year stay in one line, whatever the size of the text. */}
          <h2 className="@container min-w-0 flex-1 text-center wide:w-60 wide:flex-none">{name(only ? "justify-center fit-month whitespace-nowrap" : "justify-center")}</h2>
          {next ? <Step href={href(next)} label={size[1]} icon="right" /> : null}
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          {name(`${pill(false)} border-ink!`)}
          {beside}
        </div>
      )}

      {mark ? <div className={`-my-2 flex ${beside === undefined ? "justify-center wide:justify-start" : ""}`}>{mark}</div> : null}

      {open ? (
        <Surface ref={box} on="well" id={id} role="group" aria-label={choose} className={`flex flex-col gap-5 ${only ? "wide:max-w-md" : "wide:grid wide:grid-cols-2 wide:gap-x-8"}`}>
          <div className="flex flex-col gap-5">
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
                  <Link
                    key={m}
                    {...to(monthRange(m))}
                    aria-label={monthLabel(m)}
                    aria-current={m === month ? "true" : undefined}
                    className={`${pill(m === month)} ${cell} ${m !== month && !has.has(m) ? "text-muted" : ""}`}
                  >
                    {monthShort(m)}
                    <LinkPending />
                  </Link>
                ))}
              </div>
            </div>
          </div>
          {only ? (
            <button type="button" onClick={close} className={`self-start ${button.tonal}`}>
              Fechar
            </button>
          ) : (
            <div className="flex flex-col gap-5">
              <div className="flex flex-wrap gap-2">
                {shortcuts.map(([label, p]) => (
                  <Link key={label} {...to(p)} aria-current={`${p.from} ${p.to}` === shown ? "true" : undefined} className={`${pill(`${p.from} ${p.to}` === shown)} max-w-full`}>
                    {label}
                    <LinkPending />
                  </Link>
                ))}
              </div>
              <form
                key={shown}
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
                  const p = seen(own);
                  if (`${p.from} ${p.to}` === shown) return close();
                  start(() => router.push(href(own), { scroll: false }));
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
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <button type="button" onClick={close} className={button.tonal}>
                    Fechar
                  </button>
                  <button type="submit" aria-disabled={pending} className={button.secondary}>
                    Aplicar
                  </button>
                </div>
              </form>
            </div>
          )}
        </Surface>
      ) : null}
    </div>
  );
}

function Step({ href, label, icon }: { href: string; label: string; icon: "left" | "right" }) {
  return <IconButton look="step" href={href} name={label} icon={icon} />;
}
