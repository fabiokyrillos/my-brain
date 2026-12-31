"use client";

import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { fieldOf, fieldProblem, summaryOf } from "@/lib/field-problems";
import { Icon } from "./icons";

type Control = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;
/** `slot`: where it is said, under the field; without one the field is described by the notice of the form. */
type Mark = { field: Control | HTMLButtonElement; text: string; id: string; slot: Element | null };

const isControl = (e: Element): e is Control => e instanceof HTMLInputElement || e instanceof HTMLSelectElement || e instanceof HTMLTextAreaElement;
/** A question answered with buttons (`Choice`): its hidden field says with `data-missing` what is wrong while nothing is chosen. */
const choiceOf = (field: Element) => field.closest<HTMLElement>("[data-choice]");
/** What the person sees of a field: a hidden one stands for the first beside it, or for the buttons it is chosen with. */
const seen = (field: Control) =>
  field.type === "hidden"
    ? ([...((field.closest("fieldset") ?? field.parentElement)?.querySelectorAll("input, select, textarea") ?? [])].filter(isControl).find((f) => f.type !== "hidden") ?? choiceOf(field)?.querySelector("button") ?? undefined)
    : field;
const isWrong = (field: Control) => (field.type === "hidden" ? Boolean(field.dataset.missing) && !field.value : field.willValidate && !field.validity.valid);

/** The words that name a field, without what is in it: the first ones of its label. */
function nameOf(field: Control) {
  const own = field.getAttribute("aria-label");
  const label = field.labels?.[0];
  if (field.type === "hidden") return choiceOf(field)?.querySelector("[data-question]")?.textContent ?? "";
  if (own || !label) return own ?? "";
  const words = document.createTreeWalker(label, NodeFilter.SHOW_TEXT);
  while (words.nextNode()) if (words.currentNode.textContent?.trim()) return words.currentNode.textContent.trim();
  return "";
}

/**
 * What is wrong in a form, said at each field: marked for the eye and for a screen reader (`aria-invalid`), described by
 * the words under it (`Checked`, which every `Field` is), and let go as soon as the person changes it. The first one takes
 * the focus. `check`: the `onSubmit` of a form with `noValidate`; `answered`: told what an action answered, which may be
 * about a field; `put`: says one by hand. The form draws `said`, and a notice with the id `notice` and
 * the words of `saying`. `together`: one refusal of several fields, whose words are only in that notice.
 */
export function useProblems() {
  const id = useId();
  const [{ marks, summary, unsent }, set] = useState<{ marks: Mark[]; summary: string | null; unsent: boolean }>({ marks: [], summary: null, unsent: false });
  const first = useRef<Mark["field"] | null>(null);
  const notice = `${id}-notice`;

  const mark = (found: Pick<Mark, "field" | "text">[], summary: string | null, unsent = false) => {
    first.current = found[0]?.field ?? null;
    set({ marks: found.map((f, i) => ({ ...f, id: `${id}-${i}`, slot: f.field.closest("[data-field]")?.querySelector("[data-problem]") ?? null })), summary, unsent });
  };

  useEffect(() => {
    const undo = marks.map(({ field, id: own, slot }) => {
      const before = field.getAttribute("aria-describedby");
      field.setAttribute("aria-invalid", "true");
      field.setAttribute("aria-describedby", [slot ? own : notice, before].filter(Boolean).join(" "));
      const fixed = () => set((now) => {
        const left = now.marks.filter((m) => m.field !== field);
        return { ...now, marks: left, summary: left.length > 0 ? now.summary : null };
      });
      // Of a choice, any of its buttons settles it.
      const [from, on] = field instanceof HTMLButtonElement ? [choiceOf(field) ?? field, ["click"]] : [field, ["input", "change"]];
      // Heard at the window, after React has: a field that React fills would be drawn again as it was, and lose the first letter.
      const heard = (e: Event) => e.composedPath().includes(from) && fixed();
      on.forEach((event) => window.addEventListener(event, heard));
      return () => {
        on.forEach((event) => window.removeEventListener(event, heard));
        field.removeAttribute("aria-invalid");
        if (before) field.setAttribute("aria-describedby", before);
        else field.removeAttribute("aria-describedby");
      };
    });
    // Once it is marked, so that it is read as such.
    const to = first.current;
    first.current = null;
    to?.focus({ preventScroll: true });
    to?.scrollIntoView({ block: "center" });
    return () => undo.forEach((of) => of());
  }, [marks, notice]);

  return {
    notice,
    /** What stands above the button: what was found here, or what the last answer said, until the form is tried again. */
    saying: (answer: string | null) => (unsent ? summary : answer),
    check: (e: React.FormEvent<HTMLFormElement>) => {
      const wrong = [...e.currentTarget.elements].filter(isControl).filter(isWrong);
      if (wrong.length > 0) e.preventDefault();
      mark(wrong.map((field) => ({ field: seen(field) ?? field, text: field.dataset.missing ?? fieldProblem(field) })), wrong.length > 0 ? summaryOf(wrong.map(nameOf)) : null, true);
      return wrong.length === 0;
    },
    answered: (refusal: string | null, form: HTMLFormElement | null) => {
      const about = refusal && form ? fieldOf(refusal, [...form.elements].filter(isControl)) : undefined;
      const field = about && seen(about);
      mark(refusal && field ? [{ field, text: refusal }] : [], null);
    },
    put: (field: Control, text: string) => mark([{ field, text }], null),
    together: (fields: Control[]) => set({ marks: fields.map((field, i) => ({ field, text: "", id: `${id}-${i}`, slot: null })), summary: null, unsent: false }),
    clear: () => mark([], null),
    said: marks.map((m) =>
      m.slot
        ? createPortal(
            <p id={m.id} className="flex items-start gap-1.5 text-label text-danger wrap-anywhere">
              <Icon name="danger" size={16} className="mt-0.5 shrink-0" />
              <span className="min-w-0">{m.text}</span>
            </p>,
            m.slot,
            m.id,
          )
        : null,
    ),
  };
}
