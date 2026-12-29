"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useEffectEvent, useId, useRef, useState, useTransition } from "react";
import { useDocked } from "./acts";
import { Tally } from "./badge";
import { COMPUTER } from "@/lib/computer";
import { button } from "./button";
import { inputClass } from "./fields";
import { iconButton } from "./icon-button";
import { Icon, Spinner } from "./icons";
import { leavePane } from "./pane";
import { Sheet, sheetBody, useSheet } from "./sheet";

const PAUSE = 300;

type Search = { busy: string | null; go: (form: string, address: string, kept?: () => void) => void };
/** `go`: `kept` is what is done when the person stays, for something beside the list that was not saved (`pane.ts`). */
const Live = createContext<Search>({ busy: null, go: () => {} });
/** The form that a field belongs to. */
const Form = createContext("");

/** For what is no form and asks by itself, the head of a table: `go`, with a name of its own and the address, and `busy`, the name of who is waiting. */
export const useLive = () => useContext(Live);

/** What holds a search and its answer: one or more `LiveForm`, and the `Results` they change, where there may be another (the order of a list). */
export function LiveSearch({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [from, setFrom] = useState("");
  // The router drops an answer that a newer question has overtaken.
  const go = (form: string, address: string, kept?: () => void) =>
    leavePane(() => {
      setFrom(form);
      start(() => router.replace(address, { scroll: false }));
    }, kept);
  return <Live.Provider value={{ busy: pending ? from : null, go }}>{children}</Live.Provider>;
}

/** The answer of a search, `aria-busy` while a newer one is on its way. */
export function Results({ className = "flex flex-col gap-2", children }: { className?: string; children: React.ReactNode }) {
  return (
    <div aria-busy={useContext(Live).busy !== null} className={className}>
      {children}
    </div>
  );
}

const PARTS = ["input[name]:not([type=hidden])", "select[name]"].join(",");
/** The values of a form or of an address in one spelling, so that they can be compared. */
const written = (entries: Iterable<[string, FormDataEntryValue]>) => {
  const params = new URLSearchParams([...entries].flatMap(([k, v]) => (typeof v === "string" && v.trim() ? [[k, v.trim()]] : [])));
  params.sort();
  return params.toString();
};
/** A date still being typed goes through years such as 0002 and 0020. */
const halfTyped = (field: Element) => field instanceof HTMLInputElement && field.type === "date" && /^0/.test(field.value);

/**
 * A search that answers by itself: a moment after the last key, or after a choice, the address is replaced with the
 * form's values, so that "Voltar" leaves the page instead of undoing letters. What the form does not hold (the page of a
 * list) is dropped. The fields are never mounted again, so the focus and the caret stay; when the address changes by
 * another way ("Limpar", "Voltar") they take its values. Without JavaScript it is a plain form, with a button. `name`: for
 * what clears it from outside: a reset drops the choices not sent yet.
 */
export function LiveForm({ path, name, submit = "Buscar", className, children }: { path: string; name?: string; submit?: string; className?: string; children: React.ReactNode }) {
  const { busy, go } = useContext(Live);
  const id = useId();
  const form = useRef<HTMLFormElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  /** The addresses asked for and not shown yet. */
  const asked = useRef<string[]>([]);
  const shown = written(useSearchParams());

  const apply = () => {
    clearTimeout(timer.current);
    if (!form.current || [...form.current.elements].some(halfTyped)) return;
    const values = new FormData(form.current);
    for (const field of form.current.querySelectorAll<HTMLInputElement>("[data-from]")) {
      if ([...field.value.trim()].length < Number(field.dataset.from)) values.delete(field.name);
    }
    const next = written(values);
    if (next === (asked.current.at(-1) ?? shown)) return;
    asked.current.push(next);
    go(id, next ? `${path}?${next}` : path, () => {
      asked.current = [];
      fill(shown);
    });
  };
  /** The fields say what the address does. */
  const fill = (address: string) => {
    const params = new URLSearchParams(address);
    for (const field of form.current?.querySelectorAll<HTMLInputElement | HTMLSelectElement>(PARTS) ?? []) {
      const value = params.get(field.name) ?? "";
      if (field.type === "radio") (field as HTMLInputElement).checked = field.value === value;
      if (field.type === "radio" || field.value === value) continue;
      field.value = value;
      if (!(field instanceof HTMLSelectElement) || field.selectedIndex >= 0) continue;
      // No such choice: the empty one, or else what the page itself chose.
      field.selectedIndex = Math.max([...field.options].findIndex((o) => !o.value || o.defaultSelected), 0);
    }
  };
  const refill = useEffectEvent(fill);
  const wait = (pause: number) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(apply, pause);
  };

  useEffect(() => {
    const mine = asked.current.lastIndexOf(shown);
    asked.current = mine < 0 ? [] : asked.current.slice(mine + 1);
    if (mine >= 0) return;
    clearTimeout(timer.current);
    refill(shown);
  }, [shown]);
  useEffect(() => {
    if (busy === null) asked.current = [];
  }, [busy]);
  useEffect(() => () => clearTimeout(timer.current), []);

  return (
    <form
      ref={form}
      action={path}
      name={name}
      className={className}
      onSubmit={(e) => {
        e.preventDefault();
        apply();
      }}
      onReset={() => clearTimeout(timer.current)}
      onKeyDown={(e) => {
        // Without a button, a form with more than one field is not sent by Enter.
        if (e.key !== "Enter" || e.nativeEvent.isComposing || !(e.target instanceof HTMLInputElement)) return;
        e.preventDefault();
        apply();
      }}
      onInput={(e) => {
        const field = e.target as HTMLInputElement;
        // An accent waits for its letter. On Android the whole word is "being composed", so there it does not wait.
        if ((e.nativeEvent as InputEvent).isComposing && !/Android/.test(navigator.userAgent)) return clearTimeout(timer.current);
        wait(field.type === "search" && !field.value ? 0 : PAUSE);
      }}
      onCompositionEnd={() => wait(PAUSE)}
    >
      <Form.Provider value={id}>{children}</Form.Provider>
      <noscript>
        <button type="submit" className={button.secondary}>
          {submit}
        </button>
      </noscript>
    </form>
  );
}

/** What the address says of other parts of the page, which the answer of a `LiveForm` keeps. */
export function KeptParams({ names }: { names: string[] }) {
  const params = useSearchParams();
  return names.map((name) => (params.get(name) ? <input key={name} type="hidden" name={name} value={params.get(name) ?? ""} /> : null));
}

/** The text of a `LiveForm`, with a spinner while the answer is on its way. `from`: how many letters it takes to search. `round`: a full pill with a magnifier (`SearchBar`). `typed`: for a list that the browser has whole, which it filters by itself, without a `LiveForm`, or that asks by itself. `clear`: the name of a "×" of its own, which a keyboard reaches, in the place of the browser's; Escape does the same. `bar`: the top bar of a phone has the way back to it once it has gone up, and a computer has "/", with `words` inside it, in the place of the placeholder. */
export function SearchField({ name, value, label, placeholder = label, from = 1, round = false, typed, clear, bar = false, docks = bar, words, className = "" }: { name: string; value: string; label: string; placeholder?: string; from?: number; round?: boolean; typed?: (text: string) => void; clear?: string; bar?: boolean; docks?: boolean; words?: string; className?: string }) {
  const { busy } = useContext(Live);
  const mine = useContext(Form) === busy;
  const field = useRef<HTMLInputElement>(null);
  const goTo = useCallback(() => field.current?.focus(), []);
  useDocked(docks ? "bar" : undefined, { label: "Buscar", icon: "search", goes: true }, goTo);
  useEffect(() => {
    if (!bar) return;
    const press = (e: KeyboardEvent) => {
      if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey || e.repeat || e.isComposing || e.defaultPrevented || !matchMedia(COMPUTER).matches) return;
      if ((e.target instanceof HTMLElement && (e.target.isContentEditable || e.target.matches("input, select, textarea"))) || document.querySelector("dialog:modal")) return;
      e.preventDefault();
      field.current?.focus();
      field.current?.select();
    };
    addEventListener("keydown", press);
    return () => removeEventListener("keydown", press);
  }, [bar]);
  const empty = () => {
    if (!field.current) return;
    field.current.value = "";
    field.current.focus();
    typed?.("");
  };
  return (
    <div
      className={`relative min-w-0 ${className}`}
      onKeyDown={(e) => {
        if (!clear || e.key !== "Escape" || !field.current?.value) return;
        // Only the search is given up, not what the field is in.
        e.preventDefault();
        e.stopPropagation();
        empty();
      }}
    >
      {round ? <Icon name="search" size={20} className="pointer-events-none absolute inset-y-0 left-[16px] desk:left-2.5 z-over my-auto text-muted" /> : null}
      <input
        ref={field}
        type="search"
        name={name}
        defaultValue={value}
        data-from={from}
        onChange={typed && ((e) => typed(e.target.value))}
        placeholder={placeholder}
        aria-label={label}
        aria-keyshortcuts={bar ? "/" : undefined}
        title={bar ? "Buscar (/)" : undefined}
        autoComplete="off"
        className={`${inputClass} pr-10 ${round ? "rounded-full! pl-[44px]! text-ellipsis desk:pl-9! placeholder-shown:pr-3! placeholder-shown:[&::-webkit-search-cancel-button]:hidden" : ""} ${bar ? "peer phone:placeholder:text-label phone:placeholder:font-normal desk:placeholder:text-transparent" : ""} ${clear ? "peer pr-[48px]! placeholder:fit-body/5.25 [&::-webkit-search-cancel-button]:hidden" : ""}`}
      />
      {bar ? (
        <span aria-hidden className="pointer-events-none absolute inset-y-0 right-2 left-9 hidden items-center gap-2 text-muted desk:peer-placeholder-shown:flex">
          <span className="min-w-0 flex-1 truncate">{words}</span>
          {mine ? null : <kbd className="shrink-0 rounded-tag border border-control px-1.5 font-sans text-meta in-[body:has([data-pane])]:hidden">/</kbd>}
        </span>
      ) : null}
      {clear ? (
        <button type="button" aria-label={clear} onClick={empty} className={`${iconButton.inField} absolute inset-y-0 right-0.5 my-auto peer-placeholder-shown:hidden`}>
          <Icon name="close" size={20} />
        </button>
      ) : null}
      {mine ? (
        <span className="absolute inset-y-0 right-3 grid place-items-center text-muted">
          <Spinner />
        </span>
      ) : null}
    </div>
  );
}

/**
 * The search of a list: its field, and at the right a round button that opens the filters (`children`) in a sheet, over the
 * list that they change. `active`: how many are in use. Closed, they are still part of the form. With no `placeholder`, the
 * label is written above the field: for words that a phone has no room for inside it. `inside`: a phone has none above, and
 * these, shorter, in it; and both controls are in its top bar too, once they have gone up. A computer then has `words` in
 * the field, and "Filtrar" with its word, which opens the filters under it.
 */
export function SearchBar({ value, label, placeholder, inside, words, docks = true, active, children }: { value: string; label: string; placeholder?: string; inside?: string; words?: string; /** Something is open over it on a phone, and the top bar is of that. */ docks?: boolean; active: number; children: React.ReactNode }) {
  const bar = inside !== undefined;
  return (
    <div className="flex flex-wrap items-center gap-2">
      {placeholder || bar ? null : (
        <span aria-hidden className="-mb-1 basis-full text-label">
          {label}
        </span>
      )}
      <SearchField round bar={bar} docks={bar && docks} words={words} name="q" value={value} label={label} placeholder={placeholder ?? inside ?? ""} className="flex-1" />
      <Filters round bar={bar} docks={bar && docks} active={active}>
        {children}
      </Filters>
    </div>
  );
}

/** "Filtrar": the control and the sheet with the filters of a `LiveForm`, which are fields of it also while that is closed. `round`: only the icon. `bar`: on a phone it has the count over it, and is in the top bar too; on a computer it has its word, and they open under it. */
export function Filters({ active, round = false, bar = false, docks = bar, children }: { active: number; round?: boolean; bar?: boolean; docks?: boolean; children: React.ReactNode }) {
  const { open, opener, show, closed } = useSheet();
  const label = active > 0 ? `Filtrar (${active})` : "Filtrar";
  const own = useRef<HTMLButtonElement>(null);
  /** Where they open on a computer: under the control, on the page. */
  const [under, setUnder] = useState<{ x: number; y: number } | null>(null);
  const showUnder = (from: HTMLElement) => {
    if (bar) {
      const at = from.getBoundingClientRect();
      setUnder({ x: at.left + scrollX, y: at.bottom + scrollY });
    }
    show(from);
  };
  useDocked(docks ? "bar" : undefined, { label, icon: "filter", count: active }, show);
  /** Fewer transactions make a shorter page, and the one of the top bar, pressed before, may be there no more. */
  const shut = () => {
    closed();
    if (document.activeElement === document.body) own.current?.focus({ preventScroll: true });
  };
  return (
    <>
      {bar ? (
        <button ref={own} type="button" aria-haspopup="dialog" aria-label={label} onClick={(e) => show(e.currentTarget)} className={`relative ${iconButton.field} desk:hidden`}>
          <Icon name="filter" />
          <Tally n={active} className="absolute -top-1 -right-1 leading-none ring-2 ring-paper" />
        </button>
      ) : null}
      <button ref={opener} type="button" aria-haspopup="dialog" aria-label={label} onClick={(e) => showUnder(e.currentTarget)} className={bar ? `${button.secondary} min-h-field! phone:hidden ${active > 0 ? "bg-night! text-on-night!" : ""}` : round ? (active > 0 ? iconButton.fieldOn : iconButton.field) : button.tonal}>
        {bar ? <Icon name="filter" size={18} /> : null}
        {round && !bar ? <Icon name="filter" /> : label}
      </button>
      <Sheet stays title="Filtros" size="medium" under={under} open={open} closed={shut} opener={opener}>
        <div className={sheetBody}>{children}</div>
      </Sheet>
    </>
  );
}
