import { Frame } from "./done-line";
import { RoundLink } from "./round-link";

/** Width (1040 px of content at most), gutters, gaps between sections, and the room for the bar. */
export const layout =
  "mx-auto flex min-h-dvh w-full max-w-2xl flex-col gap-6 px-(--gutter) pt-6 pb-[calc(var(--bar)+1.5rem)] outline-offset-[-2px] max-lg:has-[[data-strip]]:pb-(--bar) lg:max-w-[69rem] lg:pt-8";

/**
 * The wrapper of every page: width, gutters, the gaps between sections, the room for the bar, and the line that says
 * what was just done. `strip`: what goes in the action strip of a phone.
 */
export function Page({ children, strip }: { children: React.ReactNode; strip?: React.ReactNode }) {
  return (
    <Frame strip={strip} className={layout}>
      {children}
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

/** A control of a block that opens a form right under it. `wide`: on a computer the form is always open. */
export type Opens = { label: string; form: React.ReactNode; wide?: boolean };

/**
 * The top of a page: its name, and beside it the page's own links. `root`: one of the four pages of the bar, which on a
 * phone has the round buttons of the app at the right.
 */
export function PageHead({ title, back, root = false, children }: { title: string; back?: React.ReactNode; root?: boolean; children?: React.ReactNode }) {
  return (
    <header className="flex flex-col">
      {back}
      <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h1 className="min-w-0">{title}</h1>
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
      <RoundLink href="/mais" name="Conta e mais" icon="person" />
    </div>
  );
}

/**
 * The main action of a form page on a phone, in a white band right above the bar. It is sticky, not fixed: what comes
 * before it ends above it, whatever its height. On a computer it is just the end of the form.
 */
export function ActionStrip({ children }: { children: React.ReactNode }) {
  return (
    <div data-strip className="sticky bottom-(--bar) z-10 -mx-(--gutter) mt-auto flex flex-col gap-2.5 border-t border-line bg-white px-(--gutter) py-2.5 lg:static lg:mx-0 lg:mt-0 lg:items-end lg:border-0 lg:px-0">
      {children}
    </div>
  );
}
