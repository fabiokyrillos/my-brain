"use client";

import { useRef } from "react";
import { ConfirmButton } from "./confirm-button";
import { useLeave } from "./leave";
import { NoticeForm } from "./notice-form";

/** Deletes one thing by its id, after a second tap; says why when it could not. */
export function DeleteForm({
  action,
  id,
  label,
  confirmLabel,
  said = "Excluído.",
}: {
  action: (previous: string | null, formData: FormData) => Promise<string | null>;
  id: string;
  label?: string;
  confirmLabel?: string;
  said?: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const remember = useLeave(box);
  return (
    <div ref={box}>
      <NoticeForm
        action={(previous, form) => {
          remember();
          return action(previous, form);
        }}
        said={said}
        className="flex flex-col items-start gap-3"
        submit={<ConfirmButton label={label} confirmLabel={confirmLabel} />}
      >
        <input type="hidden" name="id" value={id} />
      </NoticeForm>
    </div>
  );
}
