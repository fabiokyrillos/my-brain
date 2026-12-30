"use client";

import { useEffect, useEffectEvent, useId, useRef, useState } from "react";
import { Field, inputClass } from "@/components/fields";
import { type Suggestion, brings, cutAt, enough, oneName } from "@/lib/launch";
import { counted } from "@/lib/text";
import type { MoneyKind } from "@/lib/vocab";

/** A moment after the last letter. */
const PAUSE = 180;

/** The names of the household that have these letters; none when there was no answer, and the form is then as it is without them. */
async function ask(kind: MoneyKind, text: string, signal: AbortSignal): Promise<Suggestion[]> {
  try {
    const answer = await fetch("/api/lancar", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ kind, text }), signal });
    const { names } = (await answer.json()) as { names?: Suggestion[] };
    return Array.isArray(names) ? names : [];
  } catch {
    return [];
  }
}

/**
 * "O que foi?": a text, with the names already launched that have what is typed under it. One that is chosen, or typed whole
 * and left, is `known`; what was typed stays as it is when none is. `categoryOf`: the name of a category that the form has.
 */
export function NameField({ kind, value, type, known, categoryOf }: { kind: MoneyKind; value: string; type: (text: string) => void; known: (name: Suggestion) => void; categoryOf: (id: string | null) => string | undefined }) {
  const id = useId();
  const box = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const [names, setNames] = useState<Suggestion[]>([]);
  const [open, setOpen] = useState(false);
  /** The one that the arrows are on; -1, none. */
  const [at, setAt] = useState(-1);
  /** The question under way: one that is dropped changes nothing any more. */
  const asking = useRef<{ stop: () => void } | null>(null);
  /** The name that was last looked up whole, or that the form began with. */
  const settled = useRef(value);
  /** A button of the mouse is down: what is under it must not move before it is let go. */
  const held = useRef(false);

  // What is shown is always of the letters that are there, also while the names of the last ones are on their way.
  const shown = open && enough(value) ? names.filter((n) => cutAt(n.name, value)[1]) : [];
  const listed = shown.length > 0;

  const look = (text: string, of: MoneyKind, wait: number, then: (names: Suggestion[]) => void) => {
    asking.current?.stop();
    const control = new AbortController();
    const timer = setTimeout(async () => {
      const found = await ask(of, text, control.signal);
      if (!control.signal.aborted) then(found);
    }, wait);
    asking.current = {
      stop: () => {
        clearTimeout(timer);
        control.abort();
      },
    };
  };
  useEffect(() => () => asking.current?.stop(), []);
  useEffect(() => {
    const down = () => void (held.current = true);
    const up = () => void (held.current = false);
    window.addEventListener("pointerdown", down, true);
    window.addEventListener("pointerup", up, true);
    window.addEventListener("pointercancel", up, true);
    return () => {
      window.removeEventListener("pointerdown", down, true);
      window.removeEventListener("pointerup", up, true);
      window.removeEventListener("pointercancel", up, true);
    };
  }, []);

  /** Typed whole: what is usual for it, if it is known. */
  const whole = (text: string, of: MoneyKind) => {
    settled.current = text;
    if (!enough(text)) return asking.current?.stop();
    look(text, of, 0, (found) => {
      const same = found.find((n) => oneName(n.name, text));
      if (same) known(same);
    });
  };
  const turned = useEffectEvent((to: MoneyKind) => {
    setNames([]);
    setOpen(false);
    whole(value, to);
  });
  const first = useRef(kind);
  useEffect(() => {
    if (first.current === kind) return;
    first.current = kind;
    turned(kind);
  }, [kind]);

  // On a phone the keyboard leaves little room: the names are brought into it.
  useEffect(() => {
    if (listed) box.current?.scrollIntoView({ block: "nearest" });
  }, [listed, shown.length]);

  const choose = (name: Suggestion) => {
    asking.current?.stop();
    settled.current = name.name;
    type(name.name);
    known(name);
    setOpen(false);
    setAt(-1);
  };
  const close = () => {
    setOpen(false);
    setAt(-1);
  };

  return (
    <div ref={box} className="flex min-w-0 scroll-mt-(--top) scroll-mb-24 flex-col gap-1.5 in-[dialog]:scroll-my-2">
      <Field label="O que foi?">
        <input
          ref={field}
          name="description"
          role="combobox"
          aria-expanded={listed}
          aria-controls={id}
          aria-autocomplete="list"
          aria-activedescendant={listed && shown[at] ? `${id}-${at}` : undefined}
          autoComplete="off"
          value={value}
          required
          maxLength={300}
          placeholder="Padaria, farmácia, presente…"
          onChange={(e) => {
            const text = e.target.value;
            type(text);
            setAt(-1);
            if (!enough(text)) {
              asking.current?.stop();
              setNames([]);
              return close();
            }
            look(text, kind, PAUSE, (found) => {
              setNames(found);
              setOpen(document.activeElement === field.current);
            });
          }}
          onBlur={() => {
            const same = value !== settled.current && names.find((n) => oneName(n.name, value));
            if (same) {
              asking.current?.stop();
              settled.current = value;
              known(same);
            } else if (value !== settled.current) whole(value, kind);
            if (held.current) window.addEventListener("pointerup", () => setTimeout(close), { once: true });
            else close();
          }}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return;
            if (e.key === "ArrowDown" || e.key === "ArrowUp") {
              if (!enough(value) || names.length === 0) return;
              e.preventDefault();
              const last = (listed ? shown : names).length - 1;
              setOpen(true);
              setAt(e.key === "ArrowDown" ? (at >= last ? 0 : at + 1) : at <= 0 ? last : at - 1);
            } else if (e.key === "Enter" && listed && shown[at]) {
              e.preventDefault();
              choose(shown[at]);
            } else if (e.key === "Escape" && listed) {
              // Only the names go, not the dialog that this is in.
              e.preventDefault();
              e.stopPropagation();
              close();
            }
          }}
          className={inputClass}
        />
      </Field>
      <ul id={id} role="listbox" aria-label="Nomes que vocês já lançaram" hidden={!listed} className="divide-y divide-line">
        {shown.map((n, i) => {
          const [before, it, after] = cutAt(n.name, value);
          const what = brings(n, kind, categoryOf(n.category_id));
          return (
            <li
              key={n.name}
              id={`${id}-${i}`}
              role="option"
              aria-selected={i === at}
              aria-label={what ? `${n.name}, ${what}` : n.name}
              // The field keeps the focus, but under a finger: there the keyboard goes, and what was filled in is seen.
              onMouseDown={(e) => e.preventDefault()}
              onClick={(e) => {
                choose(n);
                if ((e.nativeEvent as PointerEvent).pointerType === "touch") field.current?.blur();
              }}
              className={`press flex min-h-row cursor-pointer flex-col justify-center rounded-field px-2 py-1.5 ${i === at ? "bg-sunken" : ""}`}
            >
              <span className="line-clamp-2 text-label wrap-anywhere">
                {before}
                <mark className="bg-sun-tint text-inherit">{it}</mark>
                {after}
              </span>
              {what ? <span className="line-clamp-2 text-meta wrap-anywhere text-muted">{what}</span> : null}
            </li>
          );
        })}
      </ul>
      <p role="status" className="sr-only">
        {listed ? counted(shown.length, "sugestão", "sugestões") : ""}
      </p>
    </div>
  );
}
