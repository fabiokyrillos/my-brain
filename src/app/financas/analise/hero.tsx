"use client";

import { useId, useState } from "react";
import { Icon } from "@/components/icons";
import { LOOKS } from "@/components/sheet";
import { Surface } from "@/components/surface";

/** The panel of the year, and, at its foot, the control that says why only some months are compared (`why`). What it opens, and what is always `under` the panel, stands out of it: on night, its words would take the colours of night. */
export function YearPanel({ children, why, under }: { children: React.ReactNode; why: React.ReactNode; under: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <Surface as="section" on="panel" className="flex min-w-0 flex-col gap-3">
        {children}
        {why ? (
          <button type="button" aria-expanded={open} aria-controls={open ? id : undefined} onClick={() => setOpen(!open)} className={`${LOOKS.way} -mt-3`}>
            Por que só esses meses?
            <Icon name="down" size={18} className={`shrink-0 ${open ? "rotate-180" : ""}`} />
          </button>
        ) : null}
      </Surface>
      {under}
      {open ? (
        <div id={id} className="flex flex-col items-start text-meta text-muted">
          {why}
        </div>
      ) : null}
    </div>
  );
}
