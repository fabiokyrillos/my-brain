"use client";

import { useEffect, useRef } from "react";
import { useFormStatus } from "react-dom";
import { Checked } from "./fields";
import { iconButton } from "./icon-button";
import { Icon, Spinner } from "./icons";
import { NoticeForm } from "./notice-form";

/** The last line of a list: a field and a round "+". After a save the field is empty and has the focus, for the next one. */
export function AddRow({ action, label, children }: { action: React.ComponentProps<typeof NoticeForm>["action"]; label: string; children: React.ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const added = useRef(false);
  useEffect(() => {
    if (added.current && !box.current?.querySelector("[role=alert]")) box.current?.querySelector<HTMLElement>("input:not([type=hidden])")?.focus({ preventScroll: true });
    added.current = false;
  });
  return (
    <div ref={box}>
      <NoticeForm
        action={async (previous, form) => {
          const answer = await action(previous, form);
          added.current = !answer;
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
