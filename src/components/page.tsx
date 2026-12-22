import { Disclosure } from "./disclosure";
import { Frame } from "./done-line";

/** Width (1040 px of content at most), gutters, gaps between sections, and the room for the bar. */
export const layout =
  "mx-auto flex min-h-dvh w-full max-w-2xl flex-col gap-6 px-(--gutter) pt-6 pb-[calc(var(--bar)+1.5rem)] outline-offset-[-2px] max-lg:has-[[data-strip]]:pb-(--bar) lg:max-w-[69rem] lg:pt-8";

/**
 * The wrapper of every page: width, gutters, the gaps between sections, the room for the bar, and the line that says
 * what was just done. `strip`: what goes in the action strip of a phone. `beside`: a section that a computer shows as a
 * second column with the strip at its foot, and a phone after the rest.
 */
export function Page({ children, strip, beside }: { children: React.ReactNode; strip?: React.ReactNode; beside?: React.ReactNode }) {
  return (
    <Frame strip={strip} beside={beside} className={layout}>
      {children}
    </Frame>
  );
}

/**
 * Two columns on a computer, one after the other on a phone. `wide`: the one that needs more room. `mixed`: on a phone the
 * parts of both stand in one column, in the order of their own `max-lg:order-*`.
 */
export function Columns({ left, right, wide, mixed }: { left: React.ReactNode; right: React.ReactNode; wide?: "right"; mixed?: boolean }) {
  if (!right) return left;
  const column = `flex min-w-0 flex-col gap-6 ${mixed ? "max-lg:contents" : ""}`;
  return (
    <div className={`flex flex-col gap-6 lg:grid lg:items-start ${mixed ? "max-lg:[reading-flow:flex-visual]" : ""} ${wide ? "lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]" : "lg:grid-cols-2"}`}>
      <div className={column}>{left}</div>
      <div className={column}>{right}</div>
    </div>
  );
}

/** A control of a head that opens a form right under it. `wide`: on a computer the form is always open. */
export type Opens = { label: string; form: React.ReactNode; wide?: boolean };

/** The top of a page: its name, and beside it either what `opens` a form or a small group of links. */
export function PageHead({ title, back, opens, children }: { title: string; back?: React.ReactNode; opens?: Opens; children?: React.ReactNode }) {
  return (
    <header className="flex flex-col">
      {back}
      {opens ? (
        <Disclosure key={opens.label} head={<h1>{title}</h1>} label={opens.label}>
          <div className="rounded-block bg-surface p-4">{opens.form}</div>
        </Disclosure>
      ) : (
        <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <h1>{title}</h1>
          {children}
        </div>
      )}
    </header>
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
