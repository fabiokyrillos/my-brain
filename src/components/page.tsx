import { Suspense } from "react";
import { Bell } from "./bell";
import { Frame } from "./done-line";
import { PendingCount } from "./pending-count";
import { RoundLink } from "./round-link";

/** Width (1040 px of content at most), gutters, gaps between sections, and the room for the bar. */
export const layout =
  "mx-auto flex min-h-dvh w-full max-w-2xl flex-col gap-6 px-(--gutter) pt-6 pb-[calc(var(--bar)+1.5rem)] outline-offset-[-2px] max-lg:has-[[data-strip]]:pb-(--bar) lg:max-w-[69rem] lg:pt-8";

/**
 * The wrapper of every page: width, gutters, the gaps between sections, the room for the bar, and the line that says
 * what was just done. `strip`: what goes in the action strip of a phone. Every page counts what is behind the bell.
 */
export function Page({ children, strip }: { children: React.ReactNode; strip?: React.ReactNode }) {
  return (
    <Frame strip={strip} className={layout}>
      {children}
      <Suspense>
        <PendingCount />
      </Suspense>
    </Frame>
  );
}

/**
 * Two columns where the page has the room of a computer, else one after the other. `wide`: the one that needs more room.
 * `mixed`: in one column the parts of both stand in the order of their own `narrow:order-*`.
 */
export function Columns({ left, right, wide, mixed }: { left: React.ReactNode; right: React.ReactNode; wide?: "right"; mixed?: boolean }) {
  if (!right) return left;
  const column = `flex min-w-0 flex-col gap-6 ${mixed ? "narrow:contents" : ""}`;
  return (
    <div className={`flex flex-col gap-6 wide:grid wide:items-start ${mixed ? "narrow:[reading-flow:flex-visual]" : ""} ${wide ? "wide:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]" : "wide:grid-cols-2"}`}>
      <div className={column}>{left}</div>
      <div className={column}>{right}</div>
    </div>
  );
}

/** A control of a block that opens a form right under it. `wide`: on a computer the form is always open. `main`: the main action of the page. `open`: an address opened it. */
export type Opens = { label: string; form: React.ReactNode; wide?: boolean; main?: boolean; open?: boolean };

/**
 * The top of a page: its name, and beside it the page's own links. `root`: one of the four pages of the bar, which on a
 * phone has the round buttons of the app at the right. `edit`: the control that edits what the page is named after.
 */
export function PageHead({ title, back, root = false, edit, children }: { title: string; back?: React.ReactNode; root?: boolean; edit?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <header className="flex flex-col">
      {back}
      <div className={`flex min-h-11 flex-wrap justify-between gap-x-4 gap-y-2 ${edit ? "items-start" : "items-center"}`}>
        <h1 className={`min-w-0 ${edit ? "flex-1 pt-1 wrap-anywhere" : ""}`}>{title}</h1>
        {edit}
        {children}
        {root ? <RootButtons /> : null}
      </div>
    </header>
  );
}

/** On a phone, at the right of the head of a root page: what is not in the bar. A computer has it in the rail. */
export function RootButtons() {
  return (
    <div className="flex shrink-0 gap-2 lg:hidden">
      <Bell />
      <RoundLink href="/mais" name="Conta e mais" icon="person" />
    </div>
  );
}
