"use client";

import { useEffect, useRef } from "react";
import { pill } from "./button";
import { Field, inputClass } from "./fields";
import { Icon, Spinner } from "./icons";

/** Where the keyboard goes when the pill it was on leaves: to the one that takes its place, or to the field. */
type Next = { group: "chosen" | "offered"; at: number } | "field" | null;

/**
 * What is chosen among names that the person makes: the chosen ones in ink, each with its "x", the others to choose from,
 * and a field that finds one or creates it. It holds nothing: whoever draws it keeps what is chosen and what was typed.
 */
export function Chooser({
  legend,
  label,
  text,
  onText,
  chosen,
  offered,
  heading,
  listed,
  fresh,
  taken,
  full,
  found,
  longest,
  making,
  focus = false,
  onChoose,
  onDrop,
  children,
}: {
  legend: string;
  /** The name of the field. */
  label: string;
  text: string;
  onText: (text: string) => void;
  chosen: string[];
  /** What is shown to choose from: with a text, what it finds. */
  offered: string[];
  /** Over the ones offered before anything is typed, when they are not all of them. */
  heading?: string;
  /** What those are, for who does not see them. */
  listed: string;
  /** The name to create, offered after the ones found. */
  fresh: string | null;
  /** The one that was typed and is chosen already. */
  taken: string | null;
  /** Why no other can be chosen. */
  full?: string;
  /** How many the text finds, for who does not see them. */
  found: string;
  longest: number;
  /** The name being created: nothing else is chosen, and the form is not sent, before it is there. */
  making?: string | null;
  /** The field takes the keyboard when it appears. */
  focus?: boolean;
  onChoose: (name: string) => void;
  onDrop: (name: string) => void;
  /** What the form sends, and what went wrong. */
  children?: React.ReactNode;
}) {
  const box = useRef<HTMLFieldSetElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const next = useRef<Next>(null);
  const typed = text.trim() !== "";
  const names = full ? [] : typed && fresh ? [...offered, fresh] : offered;

  useEffect(() => {
    const to = next.current;
    next.current = null;
    if (!to) return;
    const pills = to === "field" ? [] : [...(box.current?.querySelectorAll<HTMLElement>(`[data-group=${to.group}] button`) ?? [])];
    (to === "field" ? field.current : (pills[Math.min(to.at, pills.length - 1)] ?? field.current))?.focus({ preventScroll: true });
  });

  // What is found grows above the field: it never pushes the field, where the person is typing, out of sight.
  useEffect(() => {
    if (text && document.activeElement === field.current) field.current?.scrollIntoView({ block: "nearest" });
  }, [text]);

  useEffect(() => {
    if (focus) field.current?.focus();
  }, [focus]);

  useEffect(() => {
    field.current?.setCustomValidity(making ? `Espere “${making}” ser criada.` : "");
  }, [making]);

  const button = (name: string, on: boolean, at: number) => (
    <li key={`${on}-${name}`} className="flex max-w-full">
      <button
        type="button"
        aria-pressed={on}
        aria-disabled={making ? true : undefined}
        // Under a finger or a mouse the focus stays where it was: in the field, with its keyboard.
        onMouseDown={(e) => e.preventDefault()}
        onClick={(e) => {
          if (making) return;
          if (document.activeElement === e.currentTarget) next.current = on ? { group: "chosen", at } : typed ? "field" : { group: "offered", at };
          if (on) onDrop(name);
          else onChoose(name);
        }}
        className={`${pill(on)} max-w-full cursor-pointer gap-2 rounded-[22px]! py-1.5 text-left wrap-anywhere ${on ? "pr-3" : ""}`}
      >
        <span className="min-w-0">{!on && name === fresh ? `Criar “${name}”` : name}</span>
        {on ? <Icon name="close" size={16} /> : name === making ? <Spinner size={16} /> : null}
      </button>
    </li>
  );
  const group = "flex min-w-0 flex-wrap gap-2";

  return (
    <fieldset ref={box} className="flex min-w-0 flex-col gap-3">
      <legend className="pb-1.5 text-label">{legend}</legend>
      {chosen.length > 0 ? (
        <ul data-group="chosen" aria-label={chosen.length > 1 ? "Escolhidas" : "Escolhida"} className={group}>
          {chosen.map((c, i) => button(c, true, i))}
        </ul>
      ) : null}
      {full ? <p className="text-meta text-muted">{full}</p> : null}
      {names.length > 0 ? (
        <div className="flex min-w-0 flex-col gap-1.5">
          {typed || !heading ? null : <p className="text-meta text-muted">{heading}</p>}
          <ul data-group="offered" aria-label={typed ? "Encontradas" : listed} className={group}>
            {names.map((c, i) => button(c, false, i))}
          </ul>
        </div>
      ) : null}
      {typed && taken && !full ? <p className="text-meta text-muted wrap-anywhere">“{taken}” já está escolhida.</p> : null}
      {full ? null : (
        <Field label={label}>
          <input
            ref={field}
            value={text}
            onChange={(e) => !making && onText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                // It never sends the form. On Android the whole word is "being composed", and Enter is the person's.
                e.preventDefault();
                if (making || (e.nativeEvent.isComposing && !/Android/.test(navigator.userAgent))) return;
                if (typed && names[0]) onChoose(names[0]);
                else if (taken) onText("");
              } else if (e.key === "Escape" && text) {
                // Only what was typed goes, not what the field is in.
                e.preventDefault();
                e.stopPropagation();
                if (!making) onText("");
              }
            }}
            maxLength={longest}
            autoComplete="off"
            enterKeyHint="done"
            className={`${inputClass} scroll-mt-8 scroll-mb-36`}
          />
        </Field>
      )}
      {children}
      <p role="status" className="sr-only">
        {typed && !full ? found : ""}
      </p>
    </fieldset>
  );
}
