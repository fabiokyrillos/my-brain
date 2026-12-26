import type { Act } from "./acts";
import { Bell } from "./bell";
import { IconButton } from "./icon-button";
import { TopBar } from "./top-bar";

/** Width (1040 px of content at most), gutters, gaps between sections, and the room for the top of a phone and for the bar. */
export const layout =
  "mx-auto flex min-h-dvh w-full max-w-2xl flex-col gap-6 px-(--gutter) pt-[calc(var(--safe-top)+0.5rem)] pb-[calc(var(--bar)+1.5rem)] outline-offset-[-2px] max-lg:has-[[data-strip],[data-pill]]:pb-(--bar) lg:max-w-[69rem] lg:pt-8";

/** The line of a head on a phone keeps clear of the controls of the top bar. */
const clears = (back: boolean, trailing: boolean) => `${back ? "max-lg:pl-[calc(var(--top)-0.5rem)]" : ""} ${trailing ? "max-lg:pr-[calc(var(--top)+0.25rem)]" : ""}`;

/**
 * The top of a page: its name, and beside it the page's own links. `name`: what the top bar of a phone calls it, when that
 * is not its title. `root`: one of the four pages of the bar, which on a phone has the round buttons of the app at the
 * right. `edit`: the control that edits what the page is named after; `trailing`: a phone has a control in its top bar
 * (`edit`, or `more`, what is in its "⋯"). `under`: a line right under the name.
 */
export function PageHead({ title, name = title, back, root = false, edit, more, trailing = Boolean(edit || more), under, children }: { title: React.ReactNode; name?: React.ReactNode; back?: React.ReactNode; root?: boolean; edit?: React.ReactNode; more?: Act[]; trailing?: boolean; under?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <>
      <TopBar name={name} back={back} root={root} more={more} />
      <header className="flex flex-col">
        {back}
        <div className={`flex min-h-(--top) flex-wrap justify-between gap-x-4 gap-y-2 lg:min-h-11 ${edit ? "items-start max-lg:items-center" : "items-center"} ${clears(Boolean(back), trailing)}`}>
          <h1 className={`min-w-0 ${edit ? "flex-1 wrap-anywhere lg:pt-1" : ""}`}>{title}</h1>
          {edit}
          {children}
          {root ? <RootButtons /> : null}
        </div>
        {under}
      </header>
    </>
  );
}

/** On a phone, at the right of the head of a root page: what is not in the bar. A computer has it in the rail. */
export function RootButtons() {
  return (
    <div className="flex shrink-0 gap-2 lg:hidden">
      <Bell />
      <IconButton look="raised" href="/mais" name="Conta e mais" icon="person" />
    </div>
  );
}
