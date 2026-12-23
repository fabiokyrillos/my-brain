"use client";

import { useEffect, useRef, useState } from "react";
import { pill } from "@/components/button";
import { Field, inputClass } from "@/components/fields";
import { Icon } from "@/components/icons";
import { CATEGORIES_PER_TIP, CATEGORY_LENGTH, findCategories, foundWords, mostUsed } from "@/lib/tip-form";

/** Where the keyboard goes when the pill it was on leaves: to the one that takes its place, or to the field. */
type Next = { group: "chosen" | "offered"; at: number } | "field" | null;

/**
 * "Categorias" of a tip: the ones chosen, the most used of the others, and a field that finds one or creates it. `used`:
 * every category in use, those of the most tips first; `value`: those of the tip when it opens. The form sends the ones chosen.
 */
export function CategoryChoice({ used, value = [] }: { used: string[]; value?: string[] }) {
  const [chosen, setChosen] = useState(value);
  const [text, setText] = useState("");
  const box = useRef<HTMLFieldSetElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const next = useRef<Next>(null);

  const full = chosen.length >= CATEGORIES_PER_TIP;
  const typed = text.trim() !== "";
  const { found, count, taken, fresh } = findCategories(used, chosen, text);
  const offered = full ? [] : typed ? [...found, ...(fresh ? [fresh] : [])] : mostUsed(used, chosen);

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

  const choose = (name: string) => {
    if (!full) setChosen([...chosen, name]);
    setText("");
  };
  const button = (name: string, on: boolean, at: number, label: React.ReactNode = name) => (
    <li key={`${on}-${name}`} className="flex max-w-full">
      <button
        type="button"
        aria-pressed={on}
        // Under a finger or a mouse the focus stays where it was: in the field, with its keyboard.
        onMouseDown={(e) => e.preventDefault()}
        onClick={(e) => {
          if (document.activeElement === e.currentTarget) next.current = on ? { group: "chosen", at } : typed ? "field" : { group: "offered", at };
          if (on) setChosen(chosen.filter((c) => c !== name));
          else choose(name);
        }}
        className={`${pill(on)} max-w-full cursor-pointer gap-2 rounded-[22px]! py-1.5 text-left wrap-anywhere ${on ? "pr-3" : ""}`}
      >
        <span className="min-w-0">{label}</span>
        {on ? <Icon name="close" size={16} /> : null}
      </button>
    </li>
  );
  const group = "flex min-w-0 flex-wrap gap-2";

  return (
    <fieldset ref={box} className="flex min-w-0 flex-col gap-3">
      <legend className="pb-1.5 text-label">Categorias</legend>
      {chosen.map((c) => (
        <input key={c} type="hidden" name="categories" value={c} />
      ))}
      {chosen.length > 0 ? (
        <ul data-group="chosen" aria-label="Escolhidas" className={group}>
          {chosen.map((c, i) => button(c, true, i))}
        </ul>
      ) : null}
      {full ? <p className="text-meta text-muted">São no máximo {CATEGORIES_PER_TIP} categorias por dica. Tire uma para escolher outra.</p> : null}
      {offered.length > 0 ? (
        <div className="flex min-w-0 flex-col gap-1.5">
          {typed ? null : <p className="text-meta text-muted">Mais usadas</p>}
          <ul data-group="offered" aria-label={typed ? "Encontradas" : "Mais usadas"} className={group}>
            {offered.map((c, i) => button(c, false, i, typed && c === fresh ? `Criar “${c}”` : c))}
          </ul>
        </div>
      ) : null}
      {typed && taken && !full ? <p className="text-meta text-muted wrap-anywhere">“{taken}” já está escolhida.</p> : null}
      {full ? null : (
        <Field label="Buscar ou criar categoria">
          <input
            ref={field}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                // It never sends the form. On Android the whole word is "being composed", and Enter is the person's.
                e.preventDefault();
                if (e.nativeEvent.isComposing && !/Android/.test(navigator.userAgent)) return;
                if (typed && offered[0]) choose(offered[0]);
                else if (taken) setText("");
              } else if (e.key === "Escape" && text) {
                // Only what was typed goes, not what the field is in.
                e.preventDefault();
                e.stopPropagation();
                setText("");
              }
            }}
            maxLength={CATEGORY_LENGTH}
            autoComplete="off"
            enterKeyHint="done"
            className={`${inputClass} scroll-mt-8 scroll-mb-24`}
          />
        </Field>
      )}
      <p role="status" className="sr-only">
        {typed && !full ? foundWords(count) : ""}
      </p>
    </fieldset>
  );
}
