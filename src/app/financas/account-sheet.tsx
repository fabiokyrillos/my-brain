"use client";

import { Sheet, sheetBody, useSheet } from "@/components/sheet";
import { Surface } from "@/components/surface";

/**
 * The panel that says how a month is (`about`), pressed as a whole for all that is known of it (`children`), in a sheet. The
 * sheet is beside the ground, not in it: on night, its words would take the colours of night. On a phone the choice of the
 * month lies over the top of the panel, which leaves it the room.
 */
export function AccountPanel({ label, title, about, children }: { label: string; title: React.ReactNode; about: React.ReactNode; children: React.ReactNode }) {
  const { open, opener, show, closed } = useSheet();
  return (
    <>
      <Surface as="section" on="panel" pressable room="px-5 pt-5 pb-5 phone:pt-14" className="@container min-w-0">
        {about}
        <button ref={opener} type="button" aria-haspopup="dialog" onClick={() => show()} className="stretch absolute inset-0 rounded-panel -outline-offset-6!">
          <span className="sr-only">{label}</span>
        </button>
      </Surface>
      {open ? (
        <Sheet title={title} field={false} closed={closed} opener={opener}>
          <div className={sheetBody}>{children}</div>
        </Sheet>
      ) : null}
    </>
  );
}
