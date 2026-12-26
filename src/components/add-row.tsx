"use client";

import { useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { Checked } from "./fields";
import { iconButton } from "./icon-button";
import { Icon, Spinner } from "./icons";
import { followSaved } from "./motion";
import { NoticeForm } from "./notice-form";
import { sheetBody } from "./sheet";

/** The last line of a list: a field and a round "+". After a save the field is empty and has the focus, for the next one. */
export function AddRow({ action, label, children }: { action: React.ComponentProps<typeof NoticeForm>["action"]; label: string; children: React.ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const first = () => box.current?.querySelector<HTMLElement>("input:not([type=hidden])") ?? null;
  /** The field of what was just added: another one takes its place, and the focus with it. */
  const added = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (!added.current || added.current === first()) return;
    added.current = null;
    first()?.focus({ preventScroll: true });
  });
  return (
    <div ref={box}>
      <NoticeForm
        action={async (previous, form) => {
          const answer = await action(previous, form);
          added.current = answer ? null : first();
          if (!answer) followSaved(null, { stay: true });
          return answer;
        }}
      >
        <Checked>
          <div className="flex items-end gap-2">
            <div className="flex min-w-0 flex-1 flex-wrap gap-2">{children}</div>
            <Add label={label} />
          </div>
        </Checked>
      </NoticeForm>
    </div>
  );
}

function Add({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      aria-label={label}
      aria-disabled={pending}
      aria-busy={pending}
      onClick={(e) => pending && e.preventDefault()}
      className={iconButton.main}
    >
      {pending ? <Spinner /> : <Icon name="plus" stroke={2.6} />}
    </button>
  );
}

/** The same in a sheet that stays open: one after the other, and under the field what went to the list last, by its field `of`. `added`: told of each. */
export function AddMany({ action, of, added, ...row }: React.ComponentProps<typeof AddRow> & { of: string; added?: (form: FormData) => void }) {
  const [last, setLast] = useState<string | null>(null);
  return (
    <div className={sheetBody}>
      <AddRow
        {...row}
        action={async (previous, form) => {
          const answer = await action(previous, form);
          setLast(answer ? null : String(form.get(of) ?? "").trim());
          if (!answer) added?.(form);
          return answer;
        }}
      />
      <p role="status" className="text-label wrap-anywhere text-muted">
        {last ? `Na lista: ${last}` : ""}
      </p>
    </div>
  );
}
