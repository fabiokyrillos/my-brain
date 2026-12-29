import { type FormField, written } from "@/lib/form-changes";

/** What each form of the page said when it was opened, or last saved. */
const settled = new WeakMap<HTMLFormElement, string>();

const now = (form: HTMLFormElement) => written(form.elements as unknown as Iterable<FormField>);

/** Notes that what the form says now is what is saved. */
export const settle = (form: HTMLFormElement) => void settled.set(form, now(form));

/** Whether this form was changed and not saved. */
export const isChanged = (form: HTMLFormElement) => settled.has(form) && settled.get(form) !== now(form);

/** Whether something in here was changed and not saved: a form of it, or what says so of itself with `data-unsaved`. */
export function hasUnsaved(box: HTMLElement | null) {
  if (!box) return false;
  if (box.querySelector("[data-unsaved]")) return true;
  return [...box.querySelectorAll("form")].some(isChanged);
}
