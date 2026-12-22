"use client";

import { Notice } from "./notice";
import { Fragment, useActionState, useLayoutEffect, useRef } from "react";

/**
 * A form whose server action may answer with one line for the person ("já está na lista"), shown under its fields.
 * With `keep`, a line means that nothing was saved: what was typed stays (React empties a form after its action), and
 * after a save the fields are mounted again with the saved values.
 */
export function NoticeForm({
  action,
  className,
  keep = false,
  children,
}: {
  action: (previous: string | null, formData: FormData) => Promise<string | null>;
  className?: string;
  keep?: boolean;
  children: React.ReactNode;
}) {
  const [state, run] = useActionState(
    async (previous: { notice: string | null; typed: FormData | null; saves: number }, typed: FormData) => {
      const notice = await action(previous.notice, typed);
      return { notice, typed: notice ? typed : null, saves: notice ? previous.saves : previous.saves + 1 };
    },
    { notice: null, typed: null, saves: 0 },
  );
  const form = useRef<HTMLFormElement>(null);

  useLayoutEffect(() => {
    if (!keep || !state.typed || !form.current) return;
    const seen: Record<string, number> = {};
    for (const field of form.current.elements) {
      if (!(field instanceof HTMLInputElement || field instanceof HTMLSelectElement || field instanceof HTMLTextAreaElement)) continue;
      if (field.type === "checkbox") {
        (field as HTMLInputElement).checked = state.typed.getAll(field.name).includes(field.value);
        continue;
      }
      const value = state.typed.getAll(field.name)[(seen[field.name] = (seen[field.name] ?? -1) + 1)];
      if (typeof value === "string") field.value = value;
    }
  }, [keep, state]);

  return (
    <form ref={form} action={run} className={className}>
      <Fragment key={keep ? state.saves : 0}>{children}</Fragment>
      {state.notice ? (
        <Notice kind="danger" role="status">
          {state.notice}
        </Notice>
      ) : null}
    </form>
  );
}
