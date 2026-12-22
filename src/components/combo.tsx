"use client";

import { useId, useRef, useState } from "react";
import { fold } from "@/lib/text";
import { Field, inputClass } from "./fields";

export type ComboOption = { value: string; label: string; lead?: React.ReactNode };

/**
 * One choice out of a long list, typed to filter it: what begins with the letters comes first. The list opens under the
 * field and pushes what follows down, so that a dialog never cuts it. `picked`: told of each choice.
 */
export function Combo({ name, label, options, value = "", none, picked }: { name: string; label: string; options: ComboOption[]; value?: string; none: string; picked?: (value: string) => void }) {
  const first = options.find((o) => o.value === value);
  const [chosen, setChosen] = useState(first?.value ?? "");
  const [text, setText] = useState(first?.label ?? "");
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(0);
  const list = useRef<HTMLUListElement>(null);
  const id = useId();

  const asked = chosen ? "" : fold(text);
  const starts = (o: ComboOption) => Number(!fold(o.label).startsWith(asked));
  const found = options.filter((o) => fold(o.label).includes(asked)).sort((a, b) => starts(a) - starts(b));

  const pick = (o: ComboOption) => {
    setChosen(o.value);
    setText(o.label);
    setOpen(false);
    picked?.(o.value);
  };
  const go = (to: number) => {
    const next = Math.min(Math.max(to, 0), found.length - 1);
    setOpen(true);
    setAt(next);
    list.current?.children[next]?.scrollIntoView({ block: "nearest" });
  };

  return (
    <div className="flex flex-col gap-1.5">
      <input type="hidden" name={name} value={chosen} />
      <Field label={label}>
        <input
          data-focus
          role="combobox"
          aria-expanded={open}
          aria-controls={id}
          aria-autocomplete="list"
          aria-activedescendant={open && found[at] ? `${id}-${found[at].value}` : undefined}
          autoComplete="off"
          value={text}
          placeholder="Digite para procurar"
          onChange={(e) => {
            setText(e.target.value);
            setChosen("");
            setAt(0);
            setOpen(true);
          }}
          onClick={() => setOpen(true)}
          onBlur={() => {
            const typed = !chosen && options.find((o) => fold(o.label) === fold(text));
            if (typed) pick(typed);
            setOpen(false);
          }}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return;
            if (e.key === "ArrowDown" || e.key === "ArrowUp") {
              e.preventDefault();
              go(open ? at + (e.key === "ArrowDown" ? 1 : -1) : at);
            } else if (e.key === "Enter" && !chosen) {
              // The form is sent only once something is chosen.
              e.preventDefault();
              if (open && text && found[at]) pick(found[at]);
              else setOpen(true);
            } else if (e.key === "Escape" && open) {
              // Only the list closes, not the dialog it is in.
              e.preventDefault();
              e.stopPropagation();
              setOpen(false);
            }
          }}
          className={inputClass}
        />
      </Field>
      <ul ref={list} id={id} role="listbox" aria-label={label} hidden={!open} className="relative max-h-60 overflow-y-auto overscroll-contain rounded-field border border-line bg-white">
        {found.map((o, i) => (
          <li
            key={o.value}
            id={`${id}-${o.value}`}
            role="option"
            aria-selected={o.value === chosen}
            // The field keeps the focus.
            onPointerDown={(e) => e.pointerType === "mouse" && e.preventDefault()}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => pick(o)}
            className={`flex min-h-11 cursor-pointer items-center gap-3 px-3 py-1 ${i === at ? "bg-surface font-bold" : ""}`}
          >
            {o.lead}
            {o.label}
          </li>
        ))}
      </ul>
      {open && found.length === 0 ? (
        <p role="status" className="text-meta text-muted">
          {none}
        </p>
      ) : null}
    </div>
  );
}
