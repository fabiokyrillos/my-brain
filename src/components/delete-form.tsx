"use client";

import { startTransition, useRef, useState } from "react";
import { ConfirmButton } from "./confirm-button";
import { useLeave } from "./leave";
import { Notice } from "./notice";
import { type NoticeAction, useNoticeAction } from "./notice-form";

export type Removal = {
  action: NoticeAction;
  id: string;
  label?: string;
  confirmLabel?: string;
  /** What else goes with it, said while the second press is awaited. */
  also?: string;
  said?: string;
  /** At the end of a row: only a bin with this name, until the first press. */
  bin?: string;
};

/** Deletes one thing by its id, after a second press; says why when it could not. */
export function DeleteForm({ action, id, label, confirmLabel, also, said = "Excluído.", bin }: Removal) {
  const box = useRef<HTMLDivElement>(null);
  const remember = useLeave(box);
  const [armed, setArmed] = useState(false);
  const [state, run, pending] = useNoticeAction(action, said, { removed: true });
  return (
    <div ref={box} className={`flex flex-col gap-1 ${bin ? "items-end text-right" : "items-start"}`}>
      <ConfirmButton
        bin={bin}
        label={label}
        confirmLabel={confirmLabel}
        pending={pending}
        onArm={setArmed}
        onConfirm={() => {
          remember();
          startTransition(() => run(idForm(id)));
        }}
      />
      {also ? (
        <p role="status" className="text-meta text-muted empty:hidden">
          {armed ? also : null}
        </p>
      ) : null}
      {state.notice ? (
        <Notice kind="danger" role="alert">
          {state.notice}
        </Notice>
      ) : null}
    </div>
  );
}

/** What an action is told when no form sends it. */
export function formOf(values: Record<string, string>) {
  const form = new FormData();
  for (const [name, value] of Object.entries(values)) form.set(name, value);
  return form;
}
export const idForm = (id: string) => formOf({ id });

/** A form that makes something: what is saved can be taken back, which deletes it. `make` answers with the id of what it made, and what was saved (`now`) when it is taken back only while the thing still says so, or with a line about why it did not. */
export const making =
  (make: (previous: null, typed: FormData) => Promise<string | { id: string; now?: object }>, remove: NoticeAction): NoticeAction =>
  async (_, typed) => {
    const made = await make(null, typed);
    return typeof made === "string" ? made : { done: { text: "Salvo.", undo: sending(remove, { id: made.id }, made.now) } };
  };

/** The way back of what an action did: it, or the one that does the opposite, told these `values`; `now`: what was saved, for an action that does nothing when the thing says something else since. It answers with a line when it failed. */
export const sending = (action: NoticeAction, values: Record<string, string>, now?: object) => async () => {
  const answer = await action(null, formOf(now ? { ...values, now: JSON.stringify(now) } : values));
  return typeof answer === "string" ? answer : null;
};
