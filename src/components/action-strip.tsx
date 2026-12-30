"use client";

import { sheetFoot, useWholeSheet } from "./sheet";

const base = "sticky bottom-(--bar) z-strip -mx-(--gutter) mt-auto flex flex-col gap-2.5 border-t border-line bg-card px-(--gutter) py-2.5 desk:items-end";
const FEET = {
  page: "desk:static desk:mx-0 desk:mt-0 desk:border-0 desk:bg-transparent desk:px-0",
  beside: "broad:hidden",
  pane: "wide:-bottom-5 wide:-mx-5 wide:mt-0 wide:-mb-5 wide:px-5 wide:py-3",
};

/**
 * The main action of a form page on a phone, in a white band right above the bar. It is sticky, not fixed: what comes
 * before it ends above it, whatever its height. On a computer it is just the end of the form (`page`); of a form in the
 * pane beside a list, which scrolls by itself, it is the foot, always in sight (`pane`). Of a page whose action stands at
 * its side where there is room to spare, it is there only without it (`beside`).
 */
export function ActionStrip({ of = "page", children }: { of?: keyof typeof FEET; children: React.ReactNode }) {
  // The same form opened in a sheet has the foot of that.
  if (useWholeSheet()) return <div className={sheetFoot}>{children}</div>;
  return (
    <div data-strip data-still className={`${base} ${FEET[of]}`}>
      {children}
    </div>
  );
}
