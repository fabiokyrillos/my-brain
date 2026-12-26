"use client";

import { useId, useState } from "react";
import { Icon } from "./icons";

/** Beside a figure that is compared with nothing: one muted chip, and under the figure, when it is pressed, why. In a line that wraps. */
export function Uncompared({ why }: { why: string }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <>
      <button type="button" aria-expanded={open} aria-controls={open ? id : undefined} onClick={() => setOpen(!open)} className="-my-1 inline-flex min-h-control items-center desk:my-0.5">
        <span className="my-1 inline-flex items-center gap-1 rounded-full border border-control px-2.5 py-1 text-meta text-muted">
          sem comparação
          <Icon name="down" size={14} className={open ? "rotate-180" : ""} />
        </span>
      </button>
      {open ? (
        <span id={id} className="block w-full pb-1 text-meta text-muted">
          {why}
        </span>
      ) : null}
    </>
  );
}
