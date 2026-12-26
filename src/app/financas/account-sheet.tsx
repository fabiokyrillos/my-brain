"use client";

import { Icon } from "@/components/icons";
import { LOOKS, Sheet, sheetBody, useSheet } from "@/components/sheet";
import { type Ground, Surface } from "@/components/surface";

/**
 * What says something of the account of a month (`about`), and at its foot the control that opens all of it (`children`) in
 * a sheet. The sheet is beside the ground, not in it: on night, its words would take the colours of night.
 */
export function AccountOpener({ on, label, title, about, children }: { on: Ground; label: string; title: React.ReactNode; about: React.ReactNode; children: React.ReactNode }) {
  const { open, opener, show, closed } = useSheet();
  return (
    <>
      <Surface as="section" on={on} className="flex min-w-0 flex-col gap-2">
        {about}
        <button ref={opener} type="button" aria-haspopup="dialog" onClick={(e) => show(e.currentTarget)} className={LOOKS.way}>
          {label}
          <Icon name="right" size={18} className="shrink-0" />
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
